// This file was generated with the assistance of an AI coding tool.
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

// The record builders of StreamedRecords.h for an IfcGeom triangulation
// element.  Kept apart from StreamedRecords.cpp so that file has no IfcGeom
// dependency and the web viewer can compile it.

#include "StreamedRecords.h"

#include "../ifcgeom/element.h"
#include "../ifcgeom/taxonomy.h"

#include <cmath>
#include <vector>

namespace {

// The triangulation of an element as plain arrays, with the colour of each
// material resolved.  Borrows the element's vectors: keep the element alive.
struct ElementTriangulation {
    std::vector<float> material_rgba;
    TriangulationArrays arrays;

    explicit ElementTriangulation(const ifcopenshell::geom::triangulation_element& elem) {
        const auto& geom = elem.geometry();
        const auto& materials = geom.materials();
        material_rgba.reserve(materials.size() * 4);
        for (const auto& style : materials) {
            float rgba[4] = { 0.75f, 0.75f, 0.78f, 1.0f };
            if (style) {
                const auto& color = style->get_color();
                if (color) {
                    rgba[0] = static_cast<float>(color.r());
                    rgba[1] = static_cast<float>(color.g());
                    rgba[2] = static_cast<float>(color.b());
                }
                if (!std::isnan(style->transparency)) {
                    rgba[3] = 1.0f - static_cast<float>(style->transparency);
                }
            }
            material_rgba.insert(material_rgba.end(), rgba, rgba + 4);
        }
        arrays.verts = geom.verts().data();
        arrays.vert_count = geom.verts().size() / 3;
        arrays.faces = geom.faces().data();
        arrays.triangle_count = geom.faces().size() / 3;
        arrays.material_ids = geom.material_ids().data();
        arrays.material_id_count = geom.material_ids().size();
        arrays.material_rgba = material_rgba.data();
        arrays.material_count = materials.size();
    }
};

} // namespace

StreamedMesh buildStreamedMesh(uint32_t session_model_id,
                               uint32_t mesh_id,
                               const ifcopenshell::geom::triangulation_element* elem,
                               const Eigen::Vector3d& rebase_offset) {
    const ElementTriangulation triangulation(*elem);
    return buildStreamedMesh(session_model_id, mesh_id, triangulation.arrays, rebase_offset);
}

StreamedInstance makeStreamedInstance(uint32_t session_model_id,
                                      uint32_t object_id,
                                      const ifcopenshell::geom::triangulation_element& elem,
                                      const UniqueMesh& unique_mesh,
                                      const MeshAabb& mesh_aabb) {
    const Eigen::Matrix4d placement = elem.transformation().data()->ccomponents();
    return makeStreamedInstance(session_model_id, object_id, placement, unique_mesh, mesh_aabb);
}

UniqueMesh MeshRegistry::resolve(uint32_t session_model_id,
                                 const ifcopenshell::geom::triangulation_element& elem,
                                 const Eigen::Vector3d& rebase_offset,
                                 std::optional<StreamedMesh>& new_mesh) {
    const std::string& geom_id = elem.geometry().id();
    if (const UniqueMesh* known = find(geom_id)) {
        new_mesh.reset();
        return *known;
    }
    const ElementTriangulation triangulation(elem);
    return resolve(session_model_id, geom_id, triangulation.arrays, rebase_offset, new_mesh);
}
