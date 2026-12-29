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

#ifndef INSTANCE_SOURCE_H
#define INSTANCE_SOURCE_H

#include "../plugin/plugin.h"
#include "ifc_parse_api.h"

#include <cstdint>
#include <functional>
#include <map>
#include <memory>
#include <mutex>
#include <string>
#include <string_view>
#include <vector>

namespace ifcopenshell {

/// A file in a format other than IFC-SPF that a plug-in reads for a file. Each
/// instance has a row, from 0 on, and a reference to it is its row. All that
/// is asked for comes for a range of rows, so a call costs little for each
/// instance. What does not work throws. One thread at a time calls a source,
/// and again() gives each thread its own.
class IFC_PARSE_API instance_source {
  public:
    struct instance {
        uint32_t row;
        uint32_t name;
        /// The number of its entity type, for type_name().
        uint32_t type;
    };

    /// A value of an attribute. What is in a list, or in a value with a type,
    /// comes directly after it.
    struct value {
        enum class kind : uint8_t {
            null,
            derived,
            /// 0 false, 1 true, 2 unknown in `integer`.
            logical,
            integer,
            real,
            /// `count` bytes from `text` on, for these three. A binary has its digits as in IFC-SPF.
            string,
            enumeration,
            binary,
            /// To the row `count`.
            reference,
            /// `count` values follow.
            list,
            /// A list of `count` numbers, one at least, from `integers` or `reals` on. Nothing follows.
            integers,
            reals,
            /// Of the type with the number `count`. One value follows.
            typed
        };
        kind what;
        uint32_t count;
        union {
            int64_t integer;
            double real;
            const char* text;
            const int32_t* integers;
            const double* reals;
        };
    };

    /// The rows from one until another.
    struct range {
        uint32_t block;
        uint32_t from;
        uint32_t until;
    };

    virtual ~instance_source() = default;

    /// Another source for the same file, for another thread that reads all
    /// ranges of some blocks.
    virtual std::unique_ptr<instance_source> again() const = 0;
    /// The bytes that the file has.
    virtual uint64_t size() const = 0;
    /// IFC-SPF text from its start to the DATA section, which has the schema.
    virtual std::string header() = 0;
    /// The number of rows. Some can have no instance.
    virtual uint32_t rows() = 0;
    /// Ranges that have each instance once, in the order that is the least
    /// work for values(). Those of a block follow each other. It is best if
    /// one thread reads all of a block, one range after the other.
    virtual std::vector<range> ranges() = 0;
    virtual std::string type_name(uint32_t type) = 0;
    /// The instances in the rows from one until another, in this order.
    virtual const std::vector<instance>& instances(uint32_t from, uint32_t until) = 0;
    /// For each of these instances a `reference` to itself, and a `list` of its
    /// attributes. It is valid until the next call of instances() or values().
    virtual const std::vector<value>& values(uint32_t from, uint32_t until) = 0;
};

/// The formats that plug-ins read, by name: "ifcdata".
class IFC_PARSE_API instance_source_registry {
  public:
    typedef std::function<std::unique_ptr<instance_source>(const std::string& path)> open_fn;
    typedef void register_instance_source_plugin_fn(instance_source_registry&, const plugin::module&);

    void bind(const std::string& format, open_fn open, const plugin::module& module = plugin::module());
    /// Whether there is a plug-in for the format, which is loaded if it was not yet.
    bool load(const std::string& format);
    std::unique_ptr<instance_source> open(const std::string& format, const std::string& path);

  private:
    struct entry {
        // Before open_, so that its code is still there when open_ goes.
        plugin::module module_;
        open_fn open_;
    };
    std::map<std::string, entry> entries_;
    std::recursive_mutex mutex_;
};

IFC_PARSE_API instance_source_registry& instance_source_registry_instance();
IFC_PARSE_API const char* instance_source_plugin_registration_symbol();
IFC_PARSE_API plugin::metadata instance_source_plugin_metadata(const std::string& format);

} // namespace ifcopenshell

#endif
