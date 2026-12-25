################################################################################
#                                                                              #
# This file is part of IfcOpenShell.                                           #
#                                                                              #
# IfcOpenShell is free software: you can redistribute it and/or modify         #
# it under the terms of the Lesser GNU General Public License as published by  #
# the Free Software Foundation, either version 3.0 of the License, or          #
# (at your option) any later version.                                          #
#                                                                              #
# IfcOpenShell is distributed in the hope that it will be useful,              #
# but WITHOUT ANY WARRANTY; without even the implied warranty of               #
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the                 #
# Lesser GNU General Public License for more details.                          #
#                                                                              #
# You should have received a copy of the Lesser GNU General Public License     #
# along with this program. If not, see <http://www.gnu.org/licenses/>.         #
#                                                                              #
################################################################################

# This file was generated with the assistance of an AI coding tool.

# pathtracer.wasm: a module of its own, with no JavaScript runtime, that the worker of
# web/pathtracer.js starts. The flags of the viewer are not for it.
set_property(DIRECTORY PROPERTY COMPILE_OPTIONS "")
set_property(DIRECTORY PROPERTY LINK_OPTIONS "")

add_executable(IfcViewerPathTracer pathtracer.cpp)
set_target_properties(IfcViewerPathTracer PROPERTIES OUTPUT_NAME pathtracer SUFFIX ".wasm")
target_compile_features(IfcViewerPathTracer PRIVATE cxx_std_17)
target_compile_options(IfcViewerPathTracer PRIVATE -O3 -msimd128 -fno-exceptions -fvisibility=hidden)
target_link_options(IfcViewerPathTracer PRIVATE
    -O3 -fno-exceptions -sSTANDALONE_WASM --no-entry -sFILESYSTEM=0
    -sALLOW_MEMORY_GROWTH=1 -sMAXIMUM_MEMORY=4294967296)
