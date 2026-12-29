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

#include "instance_source.h"

#include "exception.h"
#include "schema.h"

#ifdef __EMSCRIPTEN__
#include <dlfcn.h>
#endif

namespace {
constexpr const char* format_plugin_prefix = "parse_format_";
}

void ifcopenshell::instance_source_registry::bind(const std::string& format, open_fn open, const plugin::module& module) {
    std::lock_guard<std::recursive_mutex> lock(mutex_);
    entries_[format] = entry{module, std::move(open)};
}

bool ifcopenshell::instance_source_registry::load(const std::string& format) {
    std::lock_guard<std::recursive_mutex> lock(mutex_);
    if (entries_.count(format) != 0) {
        return true;
    }
#ifdef __EMSCRIPTEN__
    // The page loads the side module. Then its registration function is there.
    if (void* symbol = dlsym(RTLD_DEFAULT, ("ifcopenshell_emscripten_register_format_" + format).c_str())) {
        reinterpret_cast<void (*)()>(symbol)();
    }
#else
    plugin::manager manager;
    plugin::add_search_paths_or_default(manager, &schema_plugin_directory);
    for (const auto& path : manager.discover_exact(format_plugin_prefix + format)) {
        auto module = manager.load(path);
        if (module.meta().kind_ == plugin::kind::parse_format && module.meta().format == format) {
            module.get_alias<register_instance_source_plugin_fn>(instance_source_plugin_registration_symbol())(*this, module);
            break;
        }
    }
#endif
    return entries_.count(format) != 0;
}

std::unique_ptr<ifcopenshell::instance_source> ifcopenshell::instance_source_registry::open(const std::string& format, const std::string& path) {
    open_fn open;
    {
        std::lock_guard<std::recursive_mutex> lock(mutex_);
        if (!load(format)) {
            throw exception("The plug-in that reads ." + format + " files is not loaded or not in this build");
        }
        open = entries_[format].open_;
    }
    return open(path);
}

ifcopenshell::instance_source_registry& ifcopenshell::instance_source_registry_instance() {
    static instance_source_registry registry;
    return registry;
}

const char* ifcopenshell::instance_source_plugin_registration_symbol() {
    return "ifcopenshell_register_format_plugin_v1";
}

ifcopenshell::plugin::metadata ifcopenshell::instance_source_plugin_metadata(const std::string& format) {
    plugin::metadata metadata;
    metadata.kind_ = plugin::kind::parse_format;
    metadata.id = format_plugin_prefix + format;
    metadata.format = format;
    return metadata;
}
