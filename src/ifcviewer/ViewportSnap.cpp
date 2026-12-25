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

// ViewportCore::snapAtAsync: the surface, and the corner, midpoint or edge that is
// nearest to the mouse. A click on the web is the same with no reach. Of what the last frame drew, only the objects near the mouse
// are drawn again, into pick targets of a few dozen pixels. So what is culled,
// hidden, cut or covered needs no rules here, and the cost does not depend on the
// size of the model or the window. The edges come from the vertices that the GPU
// draws, read back once for each mesh.

#include "ViewportCore.h"

#include "CameraMath.h"
#include "GpuKit.h"

#include <algorithm>
#include <cmath>
#include <cstring>

#if defined(__EMSCRIPTEN__)

namespace {

namespace gpu = ifcviewer::gpu;

constexpr std::uint64_t kRowAlign = 256;
constexpr int           kSnapSide = 64;   // the targets grow in steps of this
// The edges that are kept, and the triangles of a mesh that is worth its time.
constexpr std::size_t   kSnapMeshBytes = 8u << 20;
constexpr std::uint32_t kSnapIndices   = 3u * 1000 * 1000;

std::uint64_t alignRow(std::uint64_t bytes) { return (bytes + kRowAlign - 1) / kRowAlign * kRowAlign; }

// Maps `buffer` and hands its bytes to `read`, null if that failed.
void readBuffer(WGPUBuffer buffer, std::uint64_t size, std::function<void(const std::uint8_t*)> read) {
    struct Request { WGPUBuffer buffer; std::uint64_t size; std::function<void(const std::uint8_t*)> read; };
    WGPUBufferMapCallbackInfo cb = {};
    cb.mode = WGPUCallbackMode_AllowSpontaneous;
    cb.callback = [](WGPUMapAsyncStatus status, WGPUStringView, void* data, void*) {
        std::unique_ptr<Request> request(static_cast<Request*>(data));
        const bool ok = status == WGPUMapAsyncStatus_Success;
        const void* bytes = ok ? wgpuBufferGetConstMappedRange(request->buffer, 0, request->size) : nullptr;
        request->read(static_cast<const std::uint8_t*>(bytes));
        wgpuBufferRelease(request->buffer);
    };
    wgpuBufferAddRef(buffer);
    cb.userdata1 = new Request{ buffer, size, std::move(read) };
    wgpuBufferMapAsync(buffer, WGPUMapMode_Read, 0, size, cb);
}

void submit(WGPUQueue queue, WGPUCommandEncoder enc) {
    WGPUCommandBuffer cmd = wgpuCommandEncoderFinish(enc, nullptr);
    wgpuQueueSubmit(queue, 1, &cmd);
    wgpuCommandBufferRelease(cmd);
    wgpuCommandEncoderRelease(enc);
}

// A component of the normal target: 0 to 1, 16 bits.
float halfToFloat(std::uint16_t half) {
    const int exponent = half >> 10 & 31, mantissa = half & 1023;
    return exponent ? std::ldexp(float(1024 + mantissa), exponent - 25) : std::ldexp(float(mantissa), -24);
}

} // namespace

void ViewportCore::SnapTarget::release() {
    gpu::drop(id_view, normal_view, position_view, depth_view, id, normal, position, depth, uniforms, staging);
    side = 0;
    staging_bytes = 0;
}

void ViewportCore::ensureSnapTarget(int side, std::uint64_t staging_bytes) {
    SnapTarget& t = snap_target_;
    if (side <= t.side && staging_bytes <= t.staging_bytes) return;
    side = std::max(side, t.side);
    staging_bytes = std::max(staging_bytes, t.staging_bytes);
    t.release();
    auto make = [&](WGPUTextureFormat format, WGPUTextureUsage usage, WGPUTexture& texture, WGPUTextureView& view) {
        gpu::makeTexture(device_, std::uint32_t(side), std::uint32_t(side), format,
                         WGPUTextureUsage_RenderAttachment | usage, 1, "ifcviewer-wgpu.snap_target", texture, view);
    };
    allocateRequired("snap target", std::uint64_t(side) * side * 32 + staging_bytes, [&]() {
        make(WGPUTextureFormat_R32Uint,      WGPUTextureUsage_CopySrc, t.id,       t.id_view);
        make(WGPUTextureFormat_RGBA16Float,  WGPUTextureUsage_CopySrc, t.normal,   t.normal_view);
        make(WGPUTextureFormat_RGBA32Float,  WGPUTextureUsage_CopySrc, t.position, t.position_view);
        make(WGPUTextureFormat_Depth32Float, WGPUTextureUsage_None,    t.depth,    t.depth_view);
        t.uniforms = gpu::buffer(device_, sizeof(FrameUniforms), WGPUBufferUsage_Uniform | WGPUBufferUsage_CopyDst,
                                 "ifcviewer-wgpu.snap_uniforms");
        t.staging = gpu::buffer(device_, staging_bytes, WGPUBufferUsage_CopyDst | WGPUBufferUsage_MapRead,
                                "ifcviewer-wgpu.snap_staging");
        t.side = side;
        t.staging_bytes = staging_bytes;
    }, [&]() { t.release(); }, [this]() { snap_target_.release(); });
}

// The last cull left what it draws in `visible_draws_scratch`, each with its range of
// vertices, so one that is near the mouse can be drawn by itself.
std::vector<ViewportCore::NearDraw> ViewportCore::drawsNear(const Eigen::Matrix4f& near_mouse) const {
    float planes[6][4];
    extractFrustumPlanes(near_mouse.data(), planes);
    // An object that is moved or turned for now is not where its box says.
    const bool moved = rotated_count_ != 0 || offset_count_ != 0;
    auto isNear = [&](const ModelGpuData::CullInstance& inst) {
        if (!moved || inst.object_id >= object_state_.size())
            return aabbInFrustum(inst.aabb_min, inst.aabb_max, planes);
        const ObjectStateGpu& s = object_state_[inst.object_id];
        if (s.pivot[3] != 0.0f) return true;
        const Eigen::Vector3f offset(s.offset);
        const Eigen::Vector3f lo = Eigen::Vector3f(inst.aabb_min) + offset, hi = Eigen::Vector3f(inst.aabb_max) + offset;
        return aabbInFrustum(lo.data(), hi.data(), planes);
    };
    std::vector<NearDraw> draws;
    for (const auto& [session_model_id, m] : models_gpu_) {
        if (!m.drawable()) continue;
        for (const auto& c : m.chunks) {
            if (!c.bind_group || c.total_visible_vertices == 0) continue;
            if (!moved && !aabbInFrustum(c.aabb_min, c.aabb_max, planes)) continue;
            bool goes_on = false;   // from the draw before
            for (std::size_t i = 0; i < c.visible_draws_scratch.size(); ++i) {
                const std::size_t instance = c.visible_draws_scratch[i].instance_idx;
                if (instance >= m.cull_instances.size()) break;
                const bool is_near = isNear(m.cull_instances[instance]);
                const std::uint32_t first = c.prefix_sums_scratch[i], count = c.prefix_sums_scratch[i + 1] - first;
                if (is_near && goes_on) draws.back().count += count;
                else if (is_near)       draws.push_back({ c.bind_group, first, count });
                goes_on = is_near;
            }
        }
    }
    return draws;
}

void ViewportCore::pickSurfaceAtAsync(int x_pixels, int y_pixels, std::function<void(SurfaceHit)> cb) {
    snapAtAsync(float(x_pixels), float(y_pixels), 0.0f, [cb = std::move(cb)](SnapHit hit) { cb(hit.surface); });
}

void ViewportCore::pickObjectAtAsync(int x_pixels, int y_pixels, std::function<void(std::uint32_t)> cb) {
    pickSurfaceAtAsync(x_pixels, y_pixels, [cb = std::move(cb)](SurfaceHit hit) { cb(hit.object_id); });
}

void ViewportCore::snapAtAsync(float x, float y, float reach, std::function<void(SnapHit)> cb) {
    const int cx = int(x), cy = int(y);
    if (!pick_pipeline_ || !frame_bind_group_ || x < 0 || y < 0 || cx >= configured_w_ || cy >= configured_h_) {
        cb({}); return;
    }

    // The camera of the frame that is on the screen.
    const FrameUniforms& frame = last_frame_uniforms_;
    auto view = std::make_shared<SnapView>();
    view->view_proj = Eigen::Map<const Eigen::Matrix4f>(frame.view_proj);
    view->width = float(configured_w_);
    view->height = float(configured_h_);
    view->x = x; view->y = y; view->reach = reach;
    const int around = reach > 0 ? int(std::ceil(reach)) + 2 : 0;
    view->x0 = std::max(cx - around, 0);
    view->y0 = std::max(cy - around, 0);
    view->columns = std::min(cx + around + 1, configured_w_) - view->x0;
    view->rows    = std::min(cy + around + 1, configured_h_) - view->y0;
    const float window = float(2 * around + 1);
    view->near_mouse = cropped(view->view_proj, view->width, view->height, float(view->x0), float(view->y0), window);
    const std::vector<NearDraw> draws = drawsNear(view->near_mouse);
    if (draws.empty()) { cb({}); return; }

    const Eigen::Vector4f w = view->view_proj.row(3), z = view->view_proj.row(2);
    const bool perspective = w.head<3>().squaredNorm() > 1e-12f;
    view->ahead = perspective ? w : Eigen::Vector4f(z / -z.head<3>().norm());   // depth is reversed: 1 is near
    for (int i = 0; i < frame.clip_count; ++i)
        view->cuts.push_back(Eigen::Map<const Eigen::Vector4f>(frame.clip_planes[i]));
    // Where the mouse can be on the cap of a cut. The hit flags tell whose it is.
    SurfaceHit cap;
    const bool on_cut = cap_pick_pipeline_ && hit_flags_buffer_
                     && sectionCapRayEntry(cx, cy, cap.world_pos, cap.world_normal);

    const std::uint64_t id_row = alignRow(std::uint64_t(view->columns) * 4);
    const std::uint64_t position_row = alignRow(std::uint64_t(view->columns) * 16);
    const std::uint64_t positions_at = id_row * view->rows;
    const std::uint64_t normal_at = positions_at + position_row * view->rows;
    const std::uint64_t flags_at = normal_at + kRowAlign;
    const std::uint64_t flag_words = on_cut ? hit_flags_words_ : 0;
    const std::uint64_t size = flags_at + flag_words * 4;
    ensureSnapTarget((int(window) + kSnapSide - 1) / kSnapSide * kSnapSide, size);
    const SnapTarget& target = snap_target_;

    FrameUniforms uniforms = frame;
    const Eigen::Matrix4f drawn = cropped(view->view_proj, view->width, view->height,
                                          float(view->x0), float(view->y0), float(target.side));
    std::memcpy(uniforms.view_proj, drawn.data(), sizeof(uniforms.view_proj));
    wgpuQueueWriteBuffer(queue_, target.uniforms, 0, &uniforms, sizeof(uniforms));
    WGPUBindGroup group = frameGroupWith(target.uniforms);
    WGPUCommandEncoder enc = wgpuDeviceCreateCommandEncoder(device_, nullptr);
    auto draw = [&](WGPURenderPassEncoder pass, WGPURenderPipeline pipeline, int left, int top, int columns, int rows) {
        wgpuRenderPassEncoderSetPipeline(pass, pipeline);
        wgpuRenderPassEncoderSetScissorRect(pass, std::uint32_t(left), std::uint32_t(top),
                                            std::uint32_t(columns), std::uint32_t(rows));
        wgpuRenderPassEncoderSetBindGroup(pass, 0, group, 0, nullptr);
        WGPUBindGroup chunk = nullptr;
        for (const NearDraw& d : draws) {
            if (d.chunk != chunk) wgpuRenderPassEncoderSetBindGroup(pass, 1, chunk = d.chunk, 0, nullptr);
            wgpuRenderPassEncoderDraw(pass, d.count, 1, d.first, 0);
        }
        wgpuRenderPassEncoderEnd(pass);
        wgpuRenderPassEncoderRelease(pass);
    };
    draw(beginPickPass(enc, target.id_view, target.normal_view, target.position_view, target.depth_view,
                       "ifcviewer-wgpu.snap_pass"), pick_pipeline_, 0, 0, view->columns, view->rows);
    if (on_cut) {
        wgpuCommandEncoderClearBuffer(enc, hit_flags_buffer_, 0, flag_words * 4);
        WGPURenderPassDepthStencilAttachment depth = {};   // the pipeline does not look at it
        depth.view            = target.depth_view;
        depth.depthReadOnly   = true;
        depth.stencilReadOnly = true;
        WGPURenderPassDescriptor desc = {};
        desc.depthStencilAttachment = &depth;
        desc.label                  = gpu::label("ifcviewer-wgpu.snap_cap_pass");
        draw(wgpuCommandEncoderBeginRenderPass(enc, &desc), cap_pick_pipeline_, cx - view->x0, cy - view->y0, 1, 1);
        wgpuCommandEncoderCopyBufferToBuffer(enc, hit_flags_buffer_, 0, target.staging, flags_at, flag_words * 4);
    }
    wgpuBindGroupRelease(group);

    auto copy = [&](WGPUTexture texture, int left, int top, int columns, int rows, std::uint64_t at, std::uint64_t row) {
        WGPUTexelCopyTextureInfo src = {};
        src.texture = texture;
        src.aspect  = WGPUTextureAspect_All;
        src.origin  = { std::uint32_t(left), std::uint32_t(top), 0 };
        WGPUTexelCopyBufferInfo dst = {};
        dst.buffer = target.staging;
        dst.layout = { at, std::uint32_t(row), std::uint32_t(rows) };
        const WGPUExtent3D extent = { std::uint32_t(columns), std::uint32_t(rows), 1 };
        wgpuCommandEncoderCopyTextureToBuffer(enc, &src, &dst, &extent);
    };
    copy(target.id, 0, 0, view->columns, view->rows, 0, id_row);
    copy(target.position, 0, 0, view->columns, view->rows, positions_at, position_row);
    copy(target.normal, cx - view->x0, cy - view->y0, 1, 1, normal_at, kRowAlign);
    submit(queue_, enc);

    const Eigen::Vector3f eye(frame.eye[0], frame.eye[1], frame.eye[2]);
    readBuffer(target.staging, size, [this, staging = target.staging, view, cap, eye, cx, cy, id_row, position_row, positions_at, normal_at,
                                      flags_at, flag_words, cb = std::move(cb)](const std::uint8_t* bytes) mutable {
        SnapHit hit;
        if (!bytes) { cb(hit); return; }
        std::vector<std::uint32_t> ids;
        const auto* flags = reinterpret_cast<const std::uint32_t*>(bytes + flags_at);
        for (std::uint64_t i = 0; i < flag_words && !cap.found; ++i) {
            if (!flags[i]) continue;
            cap.found = true;
            cap.object_id = std::uint32_t(i * 32) + std::uint32_t(__builtin_ctz(flags[i]));
            const Eigen::Vector3f n = cap.world_normal.dot(eye - cap.world_pos) < 0 ? Eigen::Vector3f(-cap.world_normal)
                                                                                    : cap.world_normal;
            view->covered = true;
            view->cover << n, -n.dot(cap.world_pos);
            ids.push_back(cap.object_id);   // its own faces are behind the cap
        }
        view->depths.assign(std::size_t(view->columns) * view->rows, std::numeric_limits<float>::infinity());
        for (int row = 0; row < view->rows; ++row) {
            const auto* id = reinterpret_cast<const std::uint32_t*>(bytes + id_row * row);
            const auto* position = reinterpret_cast<const float*>(bytes + positions_at + position_row * row);
            for (int column = 0; column < view->columns; ++column) {
                if (id[column] == 0) continue;
                const Eigen::Vector3f point(position + 4 * column);
                view->depths[std::size_t(row) * view->columns + column] = view->ahead.dot(point.homogeneous());
                if (std::find(ids.begin(), ids.end(), id[column]) == ids.end()) ids.push_back(id[column]);
                if (view->x0 + column != cx || view->y0 + row != cy) continue;
                hit.surface.found     = true;
                hit.surface.object_id = id[column];
                hit.surface.world_pos = point;
                const auto* n = reinterpret_cast<const std::uint16_t*>(bytes + normal_at);
                const Eigen::Vector3f normal = Eigen::Vector3f(halfToFloat(n[0]), halfToFloat(n[1]), halfToFloat(n[2]))
                                                   * 2.0f - Eigen::Vector3f::Ones();
                Eigen::Vector3f on_box;
                float radius;
                if (normal.squaredNorm() > 1e-3f) hit.surface.world_normal = normal.normalized();
                else raycastSurfaceForObject(id[column], cx, cy, normal, on_box, hit.surface.world_normal, radius);
            }
        }
        wgpuBufferUnmap(staging);
        if (cap.found) hit.surface = cap;
        if (view->reach <= 0) { cb(hit); return; }
        withSnapMeshes(ids, [this, view, ids, hit, cb = std::move(cb)]() mutable {
            for (std::uint32_t id : ids) {
                const SnapInstance its = snapInstance(id);
                const auto it = its.model ? snap_meshes_.find(its.mesh) : snap_meshes_.end();
                if (it == snap_meshes_.end()) continue;
                Eigen::Matrix4f transform = Eigen::Map<const Eigen::Matrix4f>(its.model->instances[its.index].transform);
                if (id < object_state_.size()) {   // as animatedWorld in the shader
                    const ObjectStateGpu& s = object_state_[id];
                    const Eigen::Vector3f pivot(s.pivot), axis(s.axis), offset(s.offset);
                    Eigen::Affine3f moved(Eigen::Translation3f(offset + pivot));
                    if (s.pivot[3] != 0.0f) moved.rotate(Eigen::AngleAxisf(s.pivot[3], axis));
                    transform = moved.translate(-pivot).matrix() * transform;
                }
                snapTo(it->second, transform, id, *view, hit.snap);
            }
            cb(hit);
        });
    });
}

ViewportCore::SnapInstance ViewportCore::snapInstance(std::uint32_t object_id) const {
    for (const auto& [session_model_id, m] : models_gpu_) {
        const auto it = m.object_id_to_instance.find(object_id);
        if (it == m.object_id_to_instance.end() || it->second >= m.instances.size()) continue;
        return { &m, it->second, std::uint64_t(session_model_id) << 32 | m.instances[it->second].mesh_id };
    }
    return {};
}

// Runs `done` when the edges of these objects are known. The first time that the
// mouse comes near a mesh its vertices are copied from the chunk that draws it.
void ViewportCore::withSnapMeshes(const std::vector<std::uint32_t>& object_ids, std::function<void()> done) {
    struct Part {
        std::uint64_t key, vertices_at, indices_at;
        std::uint32_t vertex_count, index_count;
        float lo[3], hi[3];
    };
    std::vector<Part> parts;
    std::unordered_set<std::uint64_t> wanted;
    struct Copy { WGPUBuffer buffer; std::uint64_t from, to, size; };
    std::vector<Copy> copies;
    std::uint64_t size = 0;
    for (std::uint32_t id : object_ids) {
        const SnapInstance its = snapInstance(id);
        if (!its.model || !wanted.insert(its.mesh).second || snap_meshes_.count(its.mesh)) continue;
        const ModelGpuData& m = *its.model;
        const std::size_t i = its.index;
        const std::uint32_t mesh_id = m.instances[i].mesh_id;
        if (mesh_id >= m.meshes.size() || i >= m.instance_chunk_idx.size()) continue;
        const MeshInfo& mesh = m.meshes[mesh_id];
        const ModelGpuData::Chunk& c = m.chunks[m.instance_chunk_idx[i]];
        if (!c.is_resident || !c.vertex_slice.valid() || !c.index_slice.valid()
            || mesh.index_count < 3 || mesh.index_count > kSnapIndices) continue;
        Part part = { its.mesh, size, 0, mesh.vertex_count, mesh.index_count, {}, {} };
        std::copy_n(mesh.local_aabb_min, 3, part.lo);
        std::copy_n(mesh.local_aabb_max, 3, part.hi);
        const std::uint64_t vertex_bytes = std::uint64_t(mesh.vertex_count) * INSTANCED_VERTEX_STRIDE_BYTES;
        const std::uint64_t index_bytes  = std::uint64_t(mesh.index_count) * 4;
        copies.push_back({ c.vertex_slice.buffer, c.vertex_slice.offset
            + std::uint64_t(m.instance_base_vertex[i]) * INSTANCED_VERTEX_STRIDE_BYTES, size, vertex_bytes });
        part.indices_at = size += vertex_bytes;
        copies.push_back({ c.index_slice.buffer, c.index_slice.offset
            + std::uint64_t(m.instance_ebo_first_u32[i]) * 4, size, index_bytes });
        size += index_bytes;
        parts.push_back(part);
    }
    if (parts.empty()) { done(); return; }

    WGPUBuffer staging = gpu::buffer(device_, size, WGPUBufferUsage_CopyDst | WGPUBufferUsage_MapRead,
                                     "ifcviewer-wgpu.snap_mesh_staging");
    WGPUCommandEncoder enc = wgpuDeviceCreateCommandEncoder(device_, nullptr);
    for (const Copy& c : copies) wgpuCommandEncoderCopyBufferToBuffer(enc, c.buffer, c.from, staging, c.to, c.size);
    submit(queue_, enc);
    readBuffer(staging, size, [this, staging, parts = std::move(parts), wanted = std::move(wanted),
                               done = std::move(done)](const std::uint8_t* bytes) mutable {
        if (snap_mesh_bytes_ > kSnapMeshBytes) {   // keep what this place needs
            for (auto it = snap_meshes_.begin(); it != snap_meshes_.end();)
                it = wanted.count(it->first) ? std::next(it) : snap_meshes_.erase(it);
            snap_mesh_bytes_ = 0;
            for (const auto& [key, mesh] : snap_meshes_) snap_mesh_bytes_ += mesh.bytes();
        }
        if (bytes) for (const Part& p : parts) {
            const auto it = snap_meshes_.emplace(p.key, buildSnapMesh(p.lo, p.hi, bytes + p.vertices_at, p.vertex_count,
                reinterpret_cast<const std::uint32_t*>(bytes + p.indices_at), p.index_count)).first;
            snap_mesh_bytes_ += it->second.bytes();
        }
        if (bytes) wgpuBufferUnmap(staging);
        gpu::drop(staging);
        done();
    });
}

#endif // __EMSCRIPTEN__
