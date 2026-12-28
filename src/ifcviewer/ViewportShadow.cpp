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

// Sun shadows: one depth map from the key light, fitted to the scene. See the
// comment on ShadowSettings in ViewportCore.h.

#include "ViewportCore.h"

#include "CameraMath.h"
#include "GpuKit.h"
#include "Log.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <limits>

namespace {
namespace gpu = ifcviewer::gpu;
} // namespace

void ViewportCore::setShadows(const ShadowSettings& s) {
    shadow_settings_ = s;
    shadow_settings_.resolution = std::clamp(s.resolution, 512, 8192);
    shadow_dirty_ = true;
    line_accum_count_ = 0;
    host_->requestFrame();
}

void ViewportCore::setGround(const GroundSettings& g) {
    ground_settings_ = g;
    line_accum_count_ = 0;
    host_->requestFrame();
}

void ViewportCore::encodeGround(WGPURenderPassEncoder pass) {
    if (!ground_pipeline_ || !frame_bind_group_ || !ground_settings_.enabled
        || last_frame_uniforms_.ground_params[0] < 0.5f) {
        return;
    }
    wgpuRenderPassEncoderSetPipeline(pass, ground_pipeline_);
    wgpuRenderPassEncoderSetBindGroup(pass, 0, frame_bind_group_, 0, nullptr);
    wgpuRenderPassEncoderDraw(pass, 6, 1, 0, 0);
}

// Shadow-catching ground: the main pass's targets, blended over, depth tested
// but not written so the edge pass ignores it.
bool ViewportCore::buildGroundPipeline() {
    const WGPUBlendState over = gpu::blend(WGPUBlendFactor_SrcAlpha, WGPUBlendFactor_OneMinusSrcAlpha,
                                           WGPUBlendFactor_One, WGPUBlendFactor_OneMinusSrcAlpha);
    gpu::Pipeline g;
    g.layout        = ground_pipeline_layout_;
    g.module        = main_shader_module_;
    g.fs_module     = surfaceModule();
    g.vs            = "vs_ground";
    g.fs            = "fs_ground";
    g.targets       = { { surface_view_format_, &over } };
    g.depth_format  = WGPUTextureFormat_Depth32Float;
    g.depth_compare = ifcviewer::depth::kNearer;
    g.samples       = kViewportSampleCount;
    ground_pipeline_ = g.build(device_, "ifcviewer-wgpu.ground_pipeline");
    return ground_pipeline_ != nullptr;
}

bool ViewportCore::buildShadowPipeline() {
    if (!device_ || !main_shader_module_ || !model_bgl_ || !frame_uniform_buffer_) return false;

    shadow_sampler_ = gpu::sampler(device_, 1.0f, WGPUCompareFunction_LessEqual, "ifcviewer-wgpu.shadow_sampler");

    // The frame bind group samples the map; it needs one before any shadow
    // is drawn.
    ensureShadowTexture(1);

    // The shadow pass reads the frame uniform and the per-object animation
    // state, and must not bind the map it renders into, so it has its own
    // frame layout. Its bind group is built with the main one
    // (buildFrameBindGroup), since both follow the object-state buffer.
    const auto vf = WGPUShaderStage_Vertex | WGPUShaderStage_Fragment;
    shadow_frame_bgl_ = gpu::groupLayout(device_, {
        gpu::bufferSlot(0, vf, WGPUBufferBindingType_Uniform, sizeof(FrameUniforms)),
        // object_state, as the main frame layout numbers it
        gpu::bufferSlot(5, vf, WGPUBufferBindingType_ReadOnlyStorage),
    }, "ifcviewer-wgpu.shadow_frame_bgl");
    shadow_pipeline_layout_ = gpu::pipelineLayout(device_, { shadow_frame_bgl_, model_bgl_ },
                                                  "ifcviewer-wgpu.shadow_pipeline_layout");

    // IFC meshes are often single-sided; both faces must cast (no culling).
    gpu::Pipeline p;
    p.layout           = shadow_pipeline_layout_;
    p.module           = main_shader_module_;
    p.vs               = "vs_shadow";
    p.fs               = "fs_shadow";
    p.depth_format     = WGPUTextureFormat_Depth32Float;
    p.depth_write      = true;
    p.depth_compare    = WGPUCompareFunction_Less;
    p.depth_bias_slope = 1.5f;   // grazing faces need more offset than face-on ones
    shadow_pipeline_ = p.build(device_, "ifcviewer-wgpu.shadow_pipeline");
    if (!shadow_pipeline_) return false;

    ground_pipeline_layout_ = gpu::pipelineLayout(device_, { frame_bgl_ }, "ifcviewer-wgpu.ground_pipeline_layout");
    if (!buildGroundPipeline()) return false;
    return true;
}

void ViewportCore::releaseShadowResources() {
    for (auto& [id, m] : models_gpu_) {
        for (auto& c : m.chunks) {
            gpu::drop(c.shadow_bind_group);
        }
    }
    gpu::drop(ground_pipeline_, ground_pipeline_layout_, shadow_pipeline_, shadow_frame_bind_group_,
              shadow_pipeline_layout_, shadow_frame_bgl_, shadow_sampler_, shadow_view_, shadow_texture_);
    shadow_size_  = 0;
    shadow_dirty_ = true;
    shadow_key_.clear();
}

void ViewportCore::ensureShadowTexture(int size) {
    if (size == shadow_size_ && shadow_texture_) return;
    gpu::drop(shadow_view_, shadow_texture_);
    gpu::makeTexture(device_, std::uint32_t(size), std::uint32_t(size), WGPUTextureFormat_Depth32Float,
                     WGPUTextureUsage_RenderAttachment | WGPUTextureUsage_TextureBinding, 1,
                     "ifcviewer-wgpu.shadow_map", shadow_texture_, shadow_view_);
    shadow_size_    = size;
    shadow_dirty_   = true;
    shadow_key_.clear();
    // The frame bind group holds the old view.
    if (frame_bind_group_) buildFrameBindGroup();
}

void ViewportCore::visibleBounds(Eigen::Vector3f& mn, Eigen::Vector3f& mx) const {
    mn = Eigen::Vector3f::Constant(std::numeric_limits<float>::infinity());
    mx = -mn;
    for (const auto& [id, m] : models_gpu_) {
        if (!m.drawable()) continue;
        for (const auto& ci : m.cull_instances) {
            if (visibility_.isHidden(ci.object_id)) continue;
            Eigen::Vector3f lo(ci.aabb_min[0], ci.aabb_min[1], ci.aabb_min[2]);
            Eigen::Vector3f hi(ci.aabb_max[0], ci.aabb_max[1], ci.aabb_max[2]);
            if (isMoved(ci.object_id)) movedBounds(ci.object_id, ci.aabb_min, ci.aabb_max, lo.data(), hi.data());
            mn = mn.cwiseMin(lo);
            mx = mx.cwiseMax(hi);
        }
    }
}

void ViewportCore::updateShadowState() {
    if (!shadow_settings_.enabled || !shadow_pipeline_) return;
    ensureShadowTexture(shadow_settings_.resolution);

    Eigen::Vector3f L(shading_.key_dir[0], shading_.key_dir[1], shading_.key_dir[2]);
    if (L.squaredNorm() <= 0.0f) L = Eigen::Vector3f(0.0f, 0.0f, 1.0f);
    L.normalize();

    // Everything the map depends on. Equal to the last map's: nothing to do.
    std::vector<float> key = {
        L.x(), L.y(), L.z(), float(shadow_size_),
        float(scene_epoch_ & 0xFFFFFFu), float(scene_epoch_ >> 24),
        float(section_planes_.size()), detail_settings_.lod1_pixel_radius,
    };
    for (const SectionPlane& p : section_planes_) {
        key.insert(key.end(), { p.n.x(), p.n.y(), p.n.z(), p.d });
    }
    if (shadow_settings_.view_extent > 0.0f) {
        updateViewShadowState(L, key);
        return;
    }
    shadow_view_fit_ = false;
    shadow_coarse_   = false;
    if (!shadow_dirty_ && key == shadow_key_) return;
    shadow_key_   = key;
    shadow_dirty_ = true;

    // Hidden instances neither cast nor need room in the map.
    Eigen::Vector3f& mn = shadow_casters_min_;
    Eigen::Vector3f& mx = shadow_casters_max_;
    visibleBounds(mn, mx);
    if (!(mn.x() <= mx.x())) { shadow_texel_world_ = 0.0f; return; }
    for (int i = 0; i < 3; ++i) { shadow_scene_min_[i] = mn[i]; shadow_scene_max_[i] = mx[i]; }

    const Eigen::Vector3f centre = 0.5f * (mn + mx);
    const float radius = std::max(0.5f * (mx - mn).norm(), 0.01f);
    const Eigen::Vector3f up = std::abs(L.z()) > 0.99f ? Eigen::Vector3f(0.0f, 1.0f, 0.0f)
                                                        : Eigen::Vector3f(0.0f, 0.0f, 1.0f);
    const Eigen::Matrix4f view = lookAtRH(centre + L * (2.0f * radius), centre, up);

    // Tight box around the eight corners in light space.
    Eigen::Vector3f lmn = Eigen::Vector3f::Constant(std::numeric_limits<float>::infinity());
    Eigen::Vector3f lmx = -lmn;
    for (int i = 0; i < 8; ++i) {
        const Eigen::Vector4f c((i & 1) ? mx.x() : mn.x(), (i & 2) ? mx.y() : mn.y(),
                                (i & 4) ? mx.z() : mn.z(), 1.0f);
        const Eigen::Vector3f v = (view * c).head<3>();
        lmn = lmn.cwiseMin(v);
        lmx = lmx.cwiseMax(v);
    }
    const float pad = 0.01f * radius;
    const float l = lmn.x() - pad, r = lmx.x() + pad;
    const float b = lmn.y() - pad, t = lmx.y() + pad;
    // Right-handed view: the scene lies at negative z.
    const float near_d = -lmx.z() - pad;
    const float far_d  = -lmn.z() + pad;
    Eigen::Matrix4f z_remap = Eigen::Matrix4f::Identity();
    z_remap(2, 2) = 0.5f;
    z_remap(2, 3) = 0.5f;
    const Eigen::Matrix4f vp = z_remap * orthoGL(l, r, b, t, near_d, far_d) * view;
    std::memcpy(shadow_light_vp_, vp.data(), sizeof(shadow_light_vp_));

    shadow_texel_world_ = std::max(r - l, t - b) / float(shadow_size_);
    shadow_min_radius_  = shadow_texel_world_;
    // One texel of world depth, in the map's 0..1 depth units.
    shadow_depth_bias_  = shadow_texel_world_ / std::max(far_d - near_d, 1e-3f);
}

// The map fitted to the view (ShadowSettings::view_extent): a square around
// the camera target, seen from the light. Its centre is snapped to whole
// texels in light space and its size to steps of 2^(1/4), so the shadow edges
// stay still while the camera moves and the map is drawn again only when the
// snapped values change. Zooming changes them many times a second, so the map
// holds only the casters that are large enough to be drawn themselves at the
// target's distance (DetailSettings). That is fewer of them while the camera
// moves: the others follow when it rests.
void ViewportCore::updateViewShadowState(const Eigen::Vector3f& L, std::vector<float> key) {
    const ShadowSettings& ss = shadow_settings_;
    const CameraState cam = cameraState();
    float half = std::max(ss.view_extent * cam.distance, std::max(ss.view_min, 0.01f));
    half = std::exp2(std::ceil(std::log2(half) * 4.0f) / 4.0f);
    const float depth = ss.view_depth > 0.0f ? ss.view_depth : std::max(4.0f * half, 1000.0f);

    const Eigen::Vector3f up = std::abs(L.z()) > 0.99f ? Eigen::Vector3f(0.0f, 1.0f, 0.0f)
                                                        : Eigen::Vector3f(0.0f, 0.0f, 1.0f);
    // Light-space axes; the light looks along -L.
    const Eigen::Vector3f zl = L;
    const Eigen::Vector3f xl = up.cross(zl).normalized();
    const Eigen::Vector3f yl = zl.cross(xl);
    const float texel = 2.0f * half / float(std::max(shadow_size_, 1));
    // The target in light space, snapped to a grid of whole texels, 1/16 of
    // the map wide: the shadow edges stay still, and the map is drawn again
    // only after the target moved by about 1/16 of the map.
    const float grid = texel * std::max(1.0f, std::floor(float(shadow_size_) / 16.0f));
    const Eigen::Vector3f t = cam.target;
    const float sx = std::round(xl.dot(t) / grid) * grid;
    const float sy = std::round(yl.dot(t) / grid) * grid;
    const float sz = std::round(zl.dot(t) / grid) * grid;
    key.insert(key.end(), { 1.0f, half, depth, sx, sy, sz });
    const bool moving = !snapshot_job_ && (motion_cull_latched_ || cameraMoved());
    if (!shadow_dirty_ && key == shadow_key_ && (moving || !shadow_coarse_)) return;
    shadow_key_   = key;
    shadow_dirty_ = true;
    const DetailSettings& detail = detail_settings_;
    shadow_coarse_ = moving && detail.motion_min_pixel_radius > detail.min_pixel_radius;
    // A pixel at the target, in metres (of the whole picture, not of a tile of it).
    const float pixel = 2.0f * cam.distance * std::tan(camera_fov_y_deg_ * 0.5f * 3.14159265f / 180.0f)
                      / std::max(float(configured_h_) * ndc_crop_(1, 1), 1.0f);
    shadow_min_radius_ = std::max(texel, pixel * (shadow_coarse_ ? detail.motion_min_pixel_radius
                                                                 : detail.min_pixel_radius));
    visibleBounds(shadow_casters_min_, shadow_casters_max_);

    const Eigen::Vector3f centre = sx * xl + sy * yl + sz * zl;
    const Eigen::Matrix4f view = lookAtRH(centre + L * depth, centre, up);
    const float near_d = 0.0f, far_d = 2.0f * depth;
    Eigen::Matrix4f z_remap = Eigen::Matrix4f::Identity();
    z_remap(2, 2) = 0.5f;
    z_remap(2, 3) = 0.5f;
    const Eigen::Matrix4f vp = z_remap * orthoGL(-half, half, -half, half, near_d, far_d) * view;
    std::memcpy(shadow_light_vp_, vp.data(), sizeof(shadow_light_vp_));
    // The ground disc (GroundSettings): at the target's height, under the
    // square the map covers.
    for (int i = 0; i < 2; ++i) {
        shadow_scene_min_[i] = t[i] - half;
        shadow_scene_max_[i] = t[i] + half;
    }
    shadow_scene_min_[2] = shadow_scene_max_[2] = t.z();
    shadow_view_fit_ = true;
    shadow_texel_world_ = texel;
    shadow_depth_bias_  = texel / std::max(far_d - near_d, 1e-3f);
}

// Whether a world box overlaps the shadow map's box (light clip space).
bool ViewportCore::aabbInShadowBox(const float* mn, const float* mx) const {
    Eigen::Map<const Eigen::Matrix4f> vp(shadow_light_vp_);
    float lo[3] = {  1e30f,  1e30f,  1e30f };
    float hi[3] = { -1e30f, -1e30f, -1e30f };
    for (int i = 0; i < 8; ++i) {
        const Eigen::Vector4f p = vp * Eigen::Vector4f((i & 1) ? mx[0] : mn[0],
                                                       (i & 2) ? mx[1] : mn[1],
                                                       (i & 4) ? mx[2] : mn[2], 1.0f);
        for (int k = 0; k < 3; ++k) { lo[k] = std::min(lo[k], p[k]); hi[k] = std::max(hi[k], p[k]); }
    }
    return hi[0] >= -1.0f && lo[0] <= 1.0f && hi[1] >= -1.0f && lo[1] <= 1.0f
        && hi[2] >= 0.0f && lo[2] <= 1.0f;
}

void ViewportCore::encodeShadowPassIfDirty(WGPUCommandEncoder enc) {
    if (!shadow_settings_.enabled || !shadow_pipeline_ || !shadow_dirty_
        || shadow_size_ <= 1 || !shadow_frame_bind_group_) {
        return;
    }
    shadow_dirty_ = false;

    // Casters: every visible opaque instance of every resident chunk, with the
    // detail that its size in the map asks for, as the main pass does on
    // screen: the map is drawn again while the camera moves, so at full detail
    // it would cost several frames. Transparent ones (glass, ghosted elements)
    // let the sun through.
    const float lod1_radius = detail_settings_.lod1_pixel_radius * shadow_texel_world_;
    std::vector<ModelGpuData::VisibleDrawGpu> draws;
    std::vector<std::uint32_t> prefix;
    for (auto& [id, m] : models_gpu_) {
        for (std::size_t chunk_idx = 0; chunk_idx < m.chunks.size(); ++chunk_idx) {
            auto& c = m.chunks[chunk_idx];
            c.shadow_vertex_count = 0;
            gpu::drop(c.shadow_bind_group);
            if (!m.drawable() || !c.is_resident || !c.vertex_slice.valid() || !c.index_slice.valid()
                || !m.mesh_storage || !m.instance_storage
                || m.cull_instances.size() != m.instances.size()) {
                continue;
            }
            draws.clear();
            prefix.assign(1, 0u);
            for (std::uint32_t i : c.instance_ids) {
                const auto& ci = m.cull_instances[i];
                if (ci.mesh_id >= m.meshes.size() || visibility_.isHidden(ci.object_id)) continue;
                // Under two texels across, a shadow is lost in its own blur;
                // while the camera moves more is left out (shadow_coarse_).
                const float radius = 0.5f * (Eigen::Map<const Eigen::Vector3f>(ci.aabb_max)
                                             - Eigen::Map<const Eigen::Vector3f>(ci.aabb_min)).norm();
                if (radius < shadow_min_radius_) continue;
                // Map fitted to the view: casters outside its box cast nothing
                // into it.
                if (shadow_view_fit_) {
                    float lo[3], hi[3];
                    const bool moved = isMoved(ci.object_id);
                    if (moved) movedBounds(ci.object_id, ci.aabb_min, ci.aabb_max, lo, hi);
                    if (!aabbInShadowBox(moved ? lo : ci.aabb_min, moved ? hi : ci.aabb_max)) continue;
                }
                const bool transparent = ci.color_override_rgba8 != 0u
                    ? ((ci.color_override_rgba8 >> 24) & 0xFFu) < 255u
                    : (ci.mesh_id < m.mesh_has_alpha.size() && m.mesh_has_alpha[ci.mesh_id] != 0);
                if (transparent) continue;
                const MeshInfo& mesh = m.meshes[ci.mesh_id];
                const bool use_lod1 = mesh.lod1_index_count > 0 && radius < lod1_radius;
                ModelGpuData::VisibleDrawGpu d;
                d.mesh_id       = ci.mesh_id;
                d.instance_idx  = i;
                d.ebo_first_u32 = use_lod1 ? m.instance_lod1_first_u32[i] : m.instance_ebo_first_u32[i];
                d.base_vertex   = m.instance_base_vertex[i];
                draws.push_back(d);
                prefix.push_back(prefix.back() + (use_lod1 ? mesh.lod1_index_count : mesh.index_count));
            }
            if (draws.empty()) continue;

            if (c.shadow_draws_capacity < draws.size()) {
                gpu::drop(c.shadow_draws_buffer, c.shadow_prefix_buffer);
                c.shadow_draws_capacity = draws.size();
                const auto usage = WGPUBufferUsage_Storage | WGPUBufferUsage_CopyDst;
                // At least 16 bytes each.
                c.shadow_draws_buffer = gpu::buffer(device_,
                    c.shadow_draws_capacity * sizeof(ModelGpuData::VisibleDrawGpu), usage,
                    "model.chunk.shadow_draws");
                c.shadow_prefix_buffer = gpu::buffer(device_,
                    std::max<std::uint64_t>((c.shadow_draws_capacity + 1) * sizeof(std::uint32_t), 16), usage,
                    "model.chunk.shadow_prefix");
            }
            if (!c.shadow_uniform) {
                c.shadow_uniform = gpu::buffer(device_, 16,
                    WGPUBufferUsage_Uniform | WGPUBufferUsage_CopyDst, "model.chunk.shadow_uniform");
            }
            wgpuQueueWriteBuffer(queue_, c.shadow_draws_buffer, 0, draws.data(),
                                 draws.size() * sizeof(ModelGpuData::VisibleDrawGpu));
            wgpuQueueWriteBuffer(queue_, c.shadow_prefix_buffer, 0, prefix.data(),
                                 prefix.size() * sizeof(std::uint32_t));
            const std::uint32_t um[4] = { std::uint32_t(draws.size()), prefix.back(), prefix.back(),
                                          std::uint32_t(draws.size()) };
            wgpuQueueWriteBuffer(queue_, c.shadow_uniform, 0, um, sizeof(um));
            c.shadow_vertex_count = prefix.back();

            c.shadow_bind_group = gpu::group(device_, model_bgl_, {
                gpu::bufferAt(0, c.vertex_slice.buffer, c.vertex_slice.size, c.vertex_slice.offset),
                gpu::bufferAt(1, m.mesh_storage),
                gpu::bufferAt(2, m.instance_storage),
                gpu::bufferAt(3, c.index_slice.buffer, c.index_slice.size, c.index_slice.offset),
                gpu::bufferAt(4, c.shadow_draws_buffer),
                gpu::bufferAt(5, c.shadow_prefix_buffer),
                gpu::bufferAt(6, c.shadow_uniform, 16),
            }, "ifcviewer-wgpu.chunk_shadow_bind_group");
        }
    }

    WGPURenderPassDepthStencilAttachment depth = {};
    depth.view            = shadow_view_;
    depth.depthLoadOp     = WGPULoadOp_Clear;
    depth.depthStoreOp    = WGPUStoreOp_Store;
    depth.depthClearValue = 1.0f;
    depth.stencilLoadOp   = WGPULoadOp_Undefined;
    depth.stencilStoreOp  = WGPUStoreOp_Undefined;
    depth.stencilReadOnly = true;
    WGPURenderPassDescriptor pd = {};
    pd.depthStencilAttachment = &depth;
    pd.label = gpu::label("ifcviewer-wgpu.shadow_pass");
    WGPURenderPassEncoder pass = wgpuCommandEncoderBeginRenderPass(enc, &pd);
    wgpuRenderPassEncoderSetPipeline(pass, shadow_pipeline_);
    wgpuRenderPassEncoderSetBindGroup(pass, 0, shadow_frame_bind_group_, 0, nullptr);
    for (const auto& [id, m] : models_gpu_) {
        for (const auto& c : m.chunks) {
            if (!c.shadow_bind_group || c.shadow_vertex_count == 0) continue;
            wgpuRenderPassEncoderSetBindGroup(pass, 1, c.shadow_bind_group, 0, nullptr);
            wgpuRenderPassEncoderDraw(pass, c.shadow_vertex_count, 1, 0, 0);
        }
    }
    wgpuRenderPassEncoderEnd(pass);
    wgpuRenderPassEncoderRelease(pass);
}
