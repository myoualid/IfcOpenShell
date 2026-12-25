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

// What the path tracer of the web viewer (ifcviewer-web/web/pathtracer.js) needs to
// know of the scene: the instances that are drawn, where their meshes are on the GPU,
// and the camera. The tracer copies the meshes from there, so nothing is kept twice in
// the heap. Its picture comes back through ViewportHost::encodeSceneImage.

#include "ViewportCore.h"

#include <algorithm>
#include <unordered_map>

#if defined(__EMSCRIPTEN__)

const ViewportCore::TraceScene& ViewportCore::traceScene() {
    trace_scene_.meshes.clear();
    trace_scene_.instances.clear();
    for (const auto& [session_model_id, m] : models_gpu_) {
        if (!m.drawable()) continue;
        std::unordered_map<std::uint32_t, std::uint32_t> mesh_at;   // mesh id -> its place in the list
        for (std::size_t i = 0; i < m.instances.size(); ++i) {
            const InstanceInfo& inst = m.instances[i];
            if (inst.mesh_id >= m.meshes.size() || visibility_.isHidden(inst.object_id)) continue;
            const MeshInfo& mesh = m.meshes[inst.mesh_id];
            if (mesh.index_count < 3) continue;

            const auto [at, added] = mesh_at.emplace(inst.mesh_id, std::uint32_t(trace_scene_.meshes.size()));
            if (added) {
                TraceMesh t = {};
                t.session_model_id = session_model_id;
                t.mesh_id          = inst.mesh_id;
                t.vertex_count     = mesh.vertex_count;
                t.index_count      = mesh.index_count;
                std::copy_n(mesh.local_aabb_min, 3, t.aabb_min);
                std::copy_n(mesh.local_aabb_max, 3, t.aabb_max);
                trace_scene_.meshes.push_back(t);
            }

            // An instance's chunk may be out of memory while that of another is not.
            TraceMesh& t = trace_scene_.meshes[at->second];
            if (!t.vertex_buffer && i < m.instance_chunk_idx.size() && m.instance_chunk_idx[i] < m.chunks.size()) {
                const ModelGpuData::Chunk& c = m.chunks[m.instance_chunk_idx[i]];
                if (c.is_resident && c.vertex_slice.valid() && c.index_slice.valid()) {
                    t.vertex_buffer = c.vertex_slice.buffer;
                    t.vertex_offset = std::uint32_t(c.vertex_slice.offset
                        + std::uint64_t(m.instance_base_vertex[i]) * INSTANCED_VERTEX_STRIDE_BYTES);
                    t.index_buffer  = c.index_slice.buffer;
                    t.index_offset  = std::uint32_t(c.index_slice.offset
                        + std::uint64_t(m.instance_ebo_first_u32[i]) * 4);
                }
            }

            Eigen::Matrix4f transform = Eigen::Map<const Eigen::Matrix4f>(inst.transform);
            if (inst.object_id < object_state_.size()) {   // as animatedWorld in the shader
                const ObjectStateGpu& s = object_state_[inst.object_id];
                const Eigen::Vector3f pivot(s.pivot), axis(s.axis), offset(s.offset);
                Eigen::Affine3f moved(Eigen::Translation3f(offset + pivot));
                if (s.pivot[3] != 0.0f) moved.rotate(Eigen::AngleAxisf(s.pivot[3], axis));
                transform = moved.translate(-pivot).matrix() * transform;
            }
            TraceInstance t_inst = {};
            t_inst.mesh      = at->second;
            t_inst.object_id = inst.object_id;
            t_inst.color     = inst.color_override_rgba8;
            t_inst.material  = inst.material;
            Eigen::Map<Eigen::Matrix<float, 3, 4, Eigen::RowMajor>>(t_inst.transform) = transform.topRows<3>();
            trace_scene_.instances.push_back(t_inst);
        }
    }
    return trace_scene_;
}

ViewportCore::TraceView ViewportCore::traceView() const {
    TraceView t = {};
    Eigen::Matrix4f view, proj;
    buildViewProj(view, proj);
    const Eigen::Matrix3f turn = view.topLeftCorner<3, 3>();   // world to camera
    const Eigen::Vector3f eye = -turn.transpose() * view.topRightCorner<3, 1>();
    // A ray goes from the eye through (right * x + up * y + forward) with x and y in
    // -1..1; an orthographic one starts at that x and y instead.
    const Eigen::Vector3f right = turn.row(0) / proj(0, 0), up = turn.row(1) / proj(1, 1), forward = -turn.row(2);
    const Eigen::Matrix4f view_proj = proj * view;
    std::copy_n(eye.data(), 3, t.eye);
    std::copy_n(right.data(), 3, t.right);
    std::copy_n(up.data(), 3, t.up);
    std::copy_n(forward.data(), 3, t.forward);
    std::copy_n(view_proj.data(), 16, t.view_proj);
    t.ortho      = projection_ortho_ ? 1.0f : 0.0f;
    t.width      = float(configured_w_);
    t.height     = float(configured_h_);
    t.clip_count = float(std::min<std::size_t>(section_planes_.size(), kMaxSectionPlanes));
    for (int i = 0; i < int(t.clip_count); ++i) {
        std::copy_n(section_planes_[i].n.data(), 3, t.clip_planes[i]);
        t.clip_planes[i][3] = section_planes_[i].d;
    }
    return t;
}

#endif // __EMSCRIPTEN__
