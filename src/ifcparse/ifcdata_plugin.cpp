/********************************************************************************
 *                                                                              *
 * This file is part of IfcOpenShell.                                           *
 *                                                                              *
 * IfcOpenShell is free software: you can redistribute it and/or modify         *
 * it under the terms of the Lesser GNU General Public License as published by  *
 * the Free Software Foundation, either version 3.0 of the License, or          *
 * (at your option) any later version.                                          *
 *                                                                              *
 * IfcOpenShell is distributed in the hope that it will be useful,              *
 * but WITHOUT ANY WARRANTY; without even the implied warranty of               *
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the                 *
 * Lesser GNU General Public License for more details.                          *
 *                                                                              *
 * You should have received a copy of the Lesser GNU General Public License     *
 * along with this program. If not, see <http://www.gnu.org/licenses/>.         *
 *                                                                              *
 ********************************************************************************/

// This file was generated with the assistance of an AI coding tool.

// Reads .ifcdata files with the library of Bloody IFC, https://github.com/myoualid/bloody-ifc

#include "exception.h"
#include "instance_source.h"

#include <boost/dll/alias.hpp>
#include <cstring>
#include <fstream>
#include <ifcdata.h>
#include <utility>

namespace {

#ifdef __EMSCRIPTEN__
// In WebAssembly the library has no files, and calls ifcdata_host_read(). This
// is the content of the file of the source that calls it on this thread. It is
// in memory as a whole, because only the main thread reads files there, and the
// other threads would wait for it.
thread_local const std::string* content_to_read = nullptr;
#endif

// The most bytes of unpacked blocks that stay in memory. A block that left is
// unpacked again when it is needed again. Only what the file has is used, less
// than 64 MB for an .ifc of 164 MB.
//
// Lazy loading reads in any order: with 8 MB an .ifc of 36 MB took 50 times as long.
constexpr uint64_t room_in_any_order = 256 << 20;
// Who reads the ranges() in their order needs one block at a time.
constexpr uint64_t room_in_order = 1 << 20;

class ifcdata_source : public ifcopenshell::instance_source {
  public:
    explicit ifcdata_source(const std::string& path)
        : ifcdata_source(path, read_content(path), room_in_any_order) {}
    ifcdata_source(const ifcdata_source&) = delete;
    ifcdata_source& operator=(const ifcdata_source&) = delete;
    ~ifcdata_source() override { ifcdata_free(session_); }

    std::unique_ptr<instance_source> again() const override {
        return std::unique_ptr<instance_source>(new ifcdata_source(path_, content_, room_in_order));
    }

    uint64_t size() const override {
#ifdef __EMSCRIPTEN__
        return content_->size();
#else
        std::ifstream file(path_, std::ios::binary | std::ios::ate);
        return file ? (uint64_t)file.tellg() : 0;
#endif
    }

    std::string header() override {
        // An .ifc with only the project, which has the header of the whole.
        ask(IFCDATA_PART, 0, 0, 0, "[]");
        const auto text = text_at(0);
        // At the start of a line, which it cannot be in a text of the header.
        const std::string_view data = "\nDATA;\n";
        return std::string(text.substr(0, text.find(data) + data.size()));
    }

    uint32_t rows() override {
        ask(IFCDATA_ROWS);
        return (uint32_t)integer_at(1);
    }

    std::vector<range> ranges() override {
        const size_t count = ask(IFCDATA_PARTS);
        std::vector<range> ranges;
        for (size_t at = 1; at < count;) {
            uint32_t numbers[3];
            for (auto& number : numbers) {
                number = (uint32_t)integer_at(at);
                at = behind_integer(at);
            }
            ranges.push_back({numbers[0], numbers[1], numbers[2]});
        }
        return ranges;
    }

    std::string type_name(uint32_t type) override {
        // Not into words_, where the texts of values() are.
        std::vector<uint32_t> words(1024);
        struct swapped {
            std::vector<uint32_t>& a;
            std::vector<uint32_t>& b;
            swapped(std::vector<uint32_t>& a, std::vector<uint32_t>& b) : a(a), b(b) { a.swap(b); }
            ~swapped() { a.swap(b); }
        } other(words, words_);
        ask(IFCDATA_CLASS, type);
        return std::string(text_at(1));
    }

    const std::vector<instance>& instances(uint32_t from, uint32_t until) override {
        const size_t count = ask(IFCDATA_ROWS, from, until);
        instances_.clear();
        // An entity is two words, its row and the number of its type. Its name follows.
        for (size_t at = behind_integer(1); at < count; at = behind_integer(at + 2)) {
            instances_.push_back({words_[at] >> 4, (uint32_t)integer_at(at + 2), words_[at + 1]});
        }
        return instances_;
    }

    const std::vector<value>& values(uint32_t from, uint32_t until) override {
        const size_t count = ask(IFCDATA_ROWS, from, until, 1);
        values_.clear();
        // The words are in the order of the values. This many are left of the
        // attributes of an instance, with what is in them.
        size_t left = 0;
        for (size_t at = behind_integer(1); at < count;) {
            const uint32_t word = words_[at];
            const uint32_t number = word >> 4;
            value next;
            if (left == 0) {
                next.what = value::kind::reference;
                next.count = number;
                next.integer = 0;
                values_.push_back(next);
                next.what = value::kind::list;
                next.count = words_[at + 2] >> 4;
                values_.push_back(next);
                left = next.count;
                at += 3;
                continue;
            }
            --left;
            next.count = number;
            next.integer = 0;
            switch (word & 15) {
            case IFCDATA_NULL:
                next.what = value::kind::null;
                ++at;
                break;
            case IFCDATA_DERIVED:
                next.what = value::kind::derived;
                ++at;
                break;
            case IFCDATA_ROW:
                next.what = value::kind::reference;
                at += 2;
                break;
            case IFCDATA_STRING:
            case IFCDATA_ENUM:
            case IFCDATA_BINARY:
                next.what = (word & 15) == IFCDATA_STRING ? value::kind::string : (word & 15) == IFCDATA_ENUM ? value::kind::enumeration
                                                                                                              : value::kind::binary;
                next.text = reinterpret_cast<const char*>(words_.data() + at + 1);
                at += 1 + ((size_t)number + 3) / 4;
                break;
            case IFCDATA_REAL:
                next.what = value::kind::real;
                next.real = real_at(at);
                at += 3;
                break;
            case IFCDATA_INTEGER:
            case IFCDATA_LARGE:
                next.what = value::kind::integer;
                next.integer = integer_at(at);
                at = behind_integer(at);
                break;
            case IFCDATA_LOGICAL:
                next.what = value::kind::logical;
                next.integer = number;
                ++at;
                break;
            case IFCDATA_TYPED:
                next.what = value::kind::typed;
                ++left;
                ++at;
                break;
            case IFCDATA_LIST: {
                next.what = value::kind::list;
                ++at;
                // Numbers go one after the other where they are, in the words of the list.
                if (are_all(at, number, IFCDATA_REAL, 3)) {
                    // Three words for each become two, from the first place that is right for them.
                    auto* const numbers = reinterpret_cast<unsigned char*>(words_.data() + at + (reinterpret_cast<uintptr_t>(words_.data() + at) % alignof(double) != 0));
                    for (size_t i = 0; i < number; ++i) {
                        const double real = real_at(at + 3 * i);
                        std::memcpy(numbers + i * sizeof(real), &real, sizeof(real));
                    }
                    next.what = value::kind::reals;
                    next.reals = reinterpret_cast<const double*>(numbers);
                    at += 3 * (size_t)number;
                } else if (are_all(at, number, IFCDATA_INTEGER, 1)) {
                    for (size_t i = at; i < at + number; ++i) {
                        words_[i] = (uint32_t)((int32_t)words_[i] >> 4);
                    }
                    next.what = value::kind::integers;
                    next.integers = reinterpret_cast<const int32_t*>(words_.data() + at);
                    at += number;
                } else {
                    left += number;
                }
                break;
            }
            default:
                throw ifcopenshell::exception("The library that reads .ifcdata files gave a value that this version does not know");
            }
            values_.push_back(next);
        }
        return values_;
    }

  private:
    const std::string path_;
    /// In WebAssembly what is in the file.
    const std::shared_ptr<const std::string> content_;
    uint64_t session_;
    uint32_t number_ = 1;
    /// The last answer.
    std::vector<uint32_t> words_;
    std::vector<instance> instances_;
    std::vector<value> values_;

    ifcdata_source(const std::string& path, std::shared_ptr<const std::string> content, uint64_t room)
        : path_(path), content_(std::move(content)), session_(ifcdata_new(room)), words_(1024) {
        try {
#ifdef __EMSCRIPTEN__
            content_to_read = content_.get();
            check(ifcdata_open(session_, number_, content_->size()));
#else
            number_ = (uint32_t)check(ifcdata_open(session_, reinterpret_cast<const uint8_t*>(path_.data()), path_.size()));
#endif
        } catch (...) {
            ifcdata_free(session_);
            throw;
        }
    }

    static std::shared_ptr<const std::string> read_content([[maybe_unused]] const std::string& path) {
#ifdef __EMSCRIPTEN__
        auto content = std::make_shared<std::string>();
        std::ifstream file(path, std::ios::binary | std::ios::ate);
        content->resize(file ? (size_t)file.tellg() : 0);
        if (!file.seekg(0).read(content->data(), (std::streamsize)content->size())) {
            throw ifcopenshell::exception("Unable to read " + path);
        }
        return content;
#else
        return nullptr;
#endif
    }

    /// Gives what a function gave, or throws the reason.
    int32_t check(int32_t given) {
        if (given > 0) {
            return given;
        }
        words_.assign((size_t)-given + 1, 0);
        ifcdata_answer(session_, words_.data(), words_.size());
        throw ifcopenshell::exception(given == 0 ? std::string("The library that reads .ifcdata files has a fault") : std::string(text_at(0)));
    }

    /// Gives how many words the answer has.
    size_t ask(uint32_t question, uint32_t a = 0, uint32_t b = 0, uint32_t c = 0, std::string_view text = {}) {
#ifdef __EMSCRIPTEN__
        content_to_read = content_.get();
#endif
        const int32_t given = ifcdata_ask(session_, number_, question, a, b, c, reinterpret_cast<const uint8_t*>(text.data()), text.size(), words_.data(), words_.size());
        if (given < 0 && question == IFCDATA_PARTS) {
            // Another program in this process can have loaded another version of it.
            throw ifcopenshell::exception("The library that reads .ifcdata files is older than this version of IfcOpenShell needs");
        }
        const auto count = (size_t)check(given);
        if (count > words_.size()) {
            words_.resize(count + count / 4);
            ifcdata_answer(session_, words_.data(), count);
        }
        return count;
    }

    /// Whether so many values are all of a kind that has so many words. No value is not.
    bool are_all(size_t at, uint32_t count, uint32_t kind, size_t words) const {
        for (size_t i = 0; i < count; ++i) {
            if ((words_[at + words * i] & 15) != kind) {
                return false;
            }
        }
        return count > 0;
    }

    std::string_view text_at(size_t at) const {
        return {reinterpret_cast<const char*>(words_.data() + at + 1), words_[at] >> 4};
    }

    double real_at(size_t at) const {
        double value;
        std::memcpy(&value, words_.data() + at + 1, sizeof(value));
        return value;
    }

    int64_t integer_at(size_t at) const {
        // More than 28 bits come as a double.
        return (words_[at] & 15) == IFCDATA_INTEGER ? (int32_t)words_[at] >> 4 : (int64_t)real_at(at);
    }

    size_t behind_integer(size_t at) const {
        return at + ((words_[at] & 15) == IFCDATA_INTEGER ? 1 : 3);
    }
};

} // namespace

#ifdef __EMSCRIPTEN__
int32_t ifcdata_host_read(uint32_t, uint64_t from, uint8_t* into, size_t size) {
    if (from > content_to_read->size() || size > content_to_read->size() - from) {
        return 0;
    }
    std::memcpy(into, content_to_read->data() + from, size);
    return 1;
}

// Only for what changes a file.
void ifcdata_host_write(const uint8_t*, size_t) {}
#endif

namespace ifcopenshell {
namespace ifcdata_plugin {

plugin::abi_info plugin_abi() {
    return plugin::host_abi();
}

plugin::metadata plugin_metadata() {
    return instance_source_plugin_metadata("ifcdata");
}

void register_plugin(instance_source_registry& registry, const plugin::module& module) {
    registry.bind("ifcdata", [](const std::string& path) { return std::make_unique<ifcdata_source>(path); }, module);
}

} // namespace ifcdata_plugin
} // namespace ifcopenshell

BOOST_DLL_ALIAS(ifcopenshell::ifcdata_plugin::plugin_abi, ifcopenshell_plugin_abi_v2)
BOOST_DLL_ALIAS(ifcopenshell::ifcdata_plugin::plugin_metadata, ifcopenshell_plugin_metadata_v1)
BOOST_DLL_ALIAS(ifcopenshell::ifcdata_plugin::register_plugin, ifcopenshell_register_format_plugin_v1)

#ifdef __EMSCRIPTEN__
extern "C" void ifcopenshell_emscripten_register_format_ifcdata() {
    ifcopenshell::ifcdata_plugin::register_plugin(
        ifcopenshell::instance_source_registry_instance(),
        ifcopenshell::plugin::module::builtin(ifcopenshell::ifcdata_plugin::plugin_metadata()));
}
#endif
