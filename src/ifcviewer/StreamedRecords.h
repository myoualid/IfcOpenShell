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

#ifndef STREAMEDRECORDS_H
#define STREAMEDRECORDS_H

#include "InstancedGeometry.h"
#include "MeshDedup.h"

#include <Eigen/Dense>

#include <cstddef>
#include <optional>
#include <string>
#include <unordered_map>
#include <vector>

namespace ifcopenshell::geom { class triangulation_element; }

// Per-unique-mesh local box, for the instance world box.
struct MeshAabb {
    float lmin[3];
    float lmax[3];
};

// How a geometry is placed onto the mesh it is drawn with.  `rebase_offset`
// is the vertex rebase applied when the geometry's mesh was built (zero when
// its first vertex was near the origin and rebasing wasn't worth it), and
// `canonical_to_instance_matrix` is non-identity when MeshDedup folded the
// geometry onto an earlier, congruent mesh.
struct UniqueMesh {
    uint32_t        mesh_id = 0;
    Eigen::Vector3d rebase_offset = Eigen::Vector3d::Zero();
    Eigen::Matrix4d canonical_to_instance_matrix = Eigen::Matrix4d::Identity();
};

// A triangulation as plain arrays: what the record builders read.  The element
// overloads below fill it from an IfcGeom triangulation; the web viewer fills
// it from the arrays its page sends, because the geometry iterator runs in
// another wasm module there.  `material_rgba` holds 4 floats per material.
struct TriangulationArrays {
    const double* verts = nullptr;         // xyz per vertex
    std::size_t   vert_count = 0;
    const int*    faces = nullptr;         // 3 vertex indices per triangle
    std::size_t   triangle_count = 0;
    const int*    material_ids = nullptr;  // one per triangle, or none
    std::size_t   material_id_count = 0;
    const float*  material_rgba = nullptr;
    std::size_t   material_count = 0;
    const float*  normals = nullptr;       // xyz per vertex, or none
};

// Record builders shared by the live streamer (GeometryStreamer::run), the
// ifcconvert bake (src/serializers/ifcview_serializer) and the web viewer
// (src/ifcviewer-web), so all produce the same vertex and placement encoding.
// Pure conversions: no Qt, no I/O.  The overloads that take a triangulation
// element are defined in StreamedRecordsIfcGeom.cpp; the rest has no IfcGeom
// dependency.

// Vertex rebasing: the offset to subtract from a mesh's vertices when its
// first vertex is far from the origin (>1 km, matching bonsai's
// distance_limit default; the iterator outputs metres).  Zero otherwise.
Eigen::Vector3d rebaseOffsetFor(const double* verts, std::size_t vert_count);

// One interleaved transfer mesh (7 floats/vertex), in mesh-local coords.
// When `rebase_offset` is non-zero every vertex position is emitted relative
// to it; the caller compensates by post-multiplying each instance's placement
// by T(+rebase_offset).
StreamedMesh buildStreamedMesh(uint32_t session_model_id,
                               uint32_t mesh_id,
                               const TriangulationArrays& triangulation,
                               const Eigen::Vector3d& rebase_offset);
StreamedMesh buildStreamedMesh(uint32_t session_model_id,
                               uint32_t mesh_id,
                               const ifcopenshell::geom::triangulation_element* elem,
                               const Eigen::Vector3d& rebase_offset);

// One instance record.  The placement is kept in double, post-multiplied by
// T(+rebase_offset) and by the dedup transform so world position is preserved.
StreamedInstance makeStreamedInstance(uint32_t session_model_id,
                                      uint32_t object_id,
                                      const Eigen::Matrix4d& placement,
                                      const UniqueMesh& unique_mesh,
                                      const MeshAabb& mesh_aabb);
StreamedInstance makeStreamedInstance(uint32_t session_model_id,
                                      uint32_t object_id,
                                      const ifcopenshell::geom::triangulation_element& elem,
                                      const UniqueMesh& unique_mesh,
                                      const MeshAabb& mesh_aabb);

// Resolves every geometry to the mesh it is drawn with.  Geometries with the
// same id (mapped items) share a mesh, and MeshDedup folds a mesh that is a
// rigid-motion copy of an earlier one onto it.
class MeshRegistry {
public:
    // The placement of a geometry.  When the geometry needs a mesh of its own
    // it is returned in `new_mesh` for the caller to emit, built with
    // `rebase_offset` subtracted from its vertices.
    UniqueMesh resolve(uint32_t session_model_id,
                       const std::string& geom_id,
                       const TriangulationArrays& triangulation,
                       const Eigen::Vector3d& rebase_offset,
                       std::optional<StreamedMesh>& new_mesh);
    UniqueMesh resolve(uint32_t session_model_id,
                       const ifcopenshell::geom::triangulation_element& elem,
                       const Eigen::Vector3d& rebase_offset,
                       std::optional<StreamedMesh>& new_mesh);

    // The placement of a geometry id that was resolved before, or null.
    const UniqueMesh* find(const std::string& geom_id) const;

    const MeshAabb& aabb(uint32_t mesh_id) const { return mesh_aabbs_[mesh_id]; }
    uint32_t meshCount() const { return static_cast<uint32_t>(mesh_aabbs_.size()); }
    uint32_t congruentMeshCount() const { return congruent_mesh_count_; }

private:
    std::unordered_map<std::string, UniqueMesh> geom_id_to_unique_mesh_;
    MeshDedup mesh_dedup_;
    std::vector<MeshAabb> mesh_aabbs_;
    uint32_t congruent_mesh_count_ = 0;
};

#endif // STREAMEDRECORDS_H
