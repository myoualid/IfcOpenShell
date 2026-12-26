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

// Weighted blended order-independent transparency. See the comment on
// setOrderIndependentTransparency in ViewportCore.h. The accumulation
// shader (fs_oit) and the depth writer (fs_depth_only) live in the main WGSL
// module; the resolve is below.

#include "ViewportCore.h"

#include "GpuKit.h"
#include "Log.h"

#include <cstring>

namespace {

namespace gpu = ifcviewer::gpu;

constexpr WGPUTextureFormat kAccumFormat  = WGPUTextureFormat_RGBA16Float;
constexpr WGPUTextureFormat kRevealFormat = WGPUTextureFormat_R8Unorm;

// Average colour = accum.rgb / accum.a, coverage = 1 - reveal, blended over
// the opaque image. Every MSAA sample gets the resolved value.
const char* OIT_RESOLVE_WGSL = R"(
@group(0) @binding(0) var t_accum:  texture_2d<f32>;
@group(0) @binding(1) var t_reveal: texture_2d<f32>;

@vertex
fn vs_main(@builtin(vertex_index) vid: u32) -> @builtin(position) vec4<f32> {
    let xy = vec2<f32>(f32((vid << 1u) & 2u), f32(vid & 2u)) * 2.0 - 1.0;
    return vec4<f32>(xy, 0.0, 1.0);
}

@fragment
fn fs_main(@builtin(position) frag: vec4<f32>) -> @location(0) vec4<f32> {
    let p = vec2<i32>(frag.xy);
    let reveal = textureLoad(t_reveal, p, 0).r;
    if (reveal >= 0.999) { discard; }
    let a = textureLoad(t_accum, p, 0);
    return vec4<f32>(a.rgb / max(a.a, 1e-5), 1.0 - reveal);
}
)";

// The transparent part of every drawn chunk (after its opaque vertices).
template <class Models> void drawTransparent(WGPURenderPassEncoder pass, const Models& models) {
    for (const auto& [id, m] : models) {
        if (!m.drawable()) continue;
        for (const auto& ch : m.chunks) {
            const std::uint32_t n = ch.total_visible_vertices - ch.opaque_visible_vertices;
            if (!ch.bind_group || n == 0) continue;
            wgpuRenderPassEncoderSetBindGroup(pass, 1, ch.bind_group, 0, nullptr);
            wgpuRenderPassEncoderDraw(pass, n, 1, ch.opaque_visible_vertices, 0);
        }
    }
}

} // namespace

void ViewportCore::setOrderIndependentTransparency(bool on) {
    oit_enabled_ = on;
    line_accum_count_ = 0;
    host_->requestFrame();
}

bool ViewportCore::oitWanted() const {
    if (!oit_enabled_ || !oit_pipeline_ || !oit_composite_pipeline_) return false;
    for (const auto& [id, m] : models_gpu_) {
        if (!m.drawable()) continue;
        for (const auto& c : m.chunks) {
            if (c.bind_group && c.total_visible_vertices > c.opaque_visible_vertices) return true;
        }
    }
    return false;
}

bool ViewportCore::buildOitSurfacePipeline() {
    const WGPUBlendState add = gpu::blend(WGPUBlendFactor_One, WGPUBlendFactor_One);
    const WGPUBlendState reveal = gpu::blend(WGPUBlendFactor_Zero, WGPUBlendFactor_OneMinusSrc);
    gpu::Pipeline p;
    p.layout        = pipeline_layout_;
    p.module        = main_shader_module_;
    p.fs_module     = surfaceModule();
    p.fs            = "fs_oit";
    p.targets       = { { kAccumFormat, &add }, { kRevealFormat, &reveal, WGPUColorWriteMask_Red } };
    p.depth_format  = WGPUTextureFormat_Depth32Float;
    p.depth_compare = ifcviewer::depth::kNearer;
    p.samples       = kViewportSampleCount;
    oit_pipeline_ = p.build(device_, "ifcviewer-wgpu.oit_accumulate");
    return oit_pipeline_ != nullptr;
}

bool ViewportCore::buildOitPipelines() {
    if (!device_ || !main_shader_module_ || !pipeline_layout_ || !buildOitSurfacePipeline()) return false;

    gpu::Pipeline p;
    p.layout        = pipeline_layout_;
    p.module        = main_shader_module_;
    p.fs            = "fs_depth_only";
    p.targets       = { { surface_view_format_, nullptr, WGPUColorWriteMask_None } };
    p.depth_format  = WGPUTextureFormat_Depth32Float;
    p.depth_write   = true;
    p.depth_compare = ifcviewer::depth::kNearer;
    p.samples       = kViewportSampleCount;
    oit_depth_pipeline_ = p.build(device_, "ifcviewer-wgpu.oit_depth");
    if (!oit_depth_pipeline_) return false;

    oit_composite_module_ = gpu::wgslModule(device_, OIT_RESOLVE_WGSL, "ifcviewer-wgpu.oit_resolve_wgsl");
    oit_composite_bgl_ = gpu::textureLayout(device_, 2, WGPUTextureSampleType_UnfilterableFloat,
                                            "ifcviewer-wgpu.oit_resolve_bgl");
    oit_composite_layout_ = gpu::pipelineLayout(device_, { oit_composite_bgl_ }, "ifcviewer-wgpu.oit_resolve_layout");
    const WGPUBlendState over = gpu::blend(WGPUBlendFactor_SrcAlpha, WGPUBlendFactor_OneMinusSrcAlpha,
                                           WGPUBlendFactor_One, WGPUBlendFactor_OneMinusSrcAlpha);
    gpu::Pipeline c;
    c.layout       = oit_composite_layout_;
    c.module       = oit_composite_module_;
    c.targets      = { { surface_view_format_, &over } };
    c.depth_format = WGPUTextureFormat_Depth32Float;
    c.samples      = kViewportSampleCount;
    oit_composite_pipeline_ = c.build(device_, "ifcviewer-wgpu.oit_resolve");
    return oit_composite_pipeline_ != nullptr;
}

void ViewportCore::releaseOitTextures() {
    gpu::drop(oit_composite_group_, oit_accum_msaa_view_, oit_accum_view_, oit_reveal_msaa_view_, oit_reveal_view_,
              oit_accum_msaa_, oit_accum_, oit_reveal_msaa_, oit_reveal_);
    oit_w_ = oit_h_ = 0;
}

void ViewportCore::releaseOitResources() {
    releaseOitTextures();
    gpu::drop(oit_composite_pipeline_, oit_composite_layout_, oit_composite_bgl_, oit_composite_module_,
              oit_depth_pipeline_, oit_pipeline_);
}

void ViewportCore::ensureOitTextures(int w, int h) {
    if (w == oit_w_ && h == oit_h_ && oit_composite_group_) return;
    releaseOitTextures();
    const auto att = WGPUTextureUsage_RenderAttachment;
    const auto att_bind = WGPUTextureUsage_RenderAttachment | WGPUTextureUsage_TextureBinding;
    const std::uint32_t uw = std::uint32_t(w), uh = std::uint32_t(h);
    gpu::makeTexture(device_, uw, uh, kAccumFormat, att, kViewportSampleCount, "ifcviewer-wgpu.oit_accum_msaa",
                     oit_accum_msaa_, oit_accum_msaa_view_);
    gpu::makeTexture(device_, uw, uh, kAccumFormat, att_bind, 1, "ifcviewer-wgpu.oit_accum", oit_accum_, oit_accum_view_);
    gpu::makeTexture(device_, uw, uh, kRevealFormat, att, kViewportSampleCount, "ifcviewer-wgpu.oit_reveal_msaa",
                     oit_reveal_msaa_, oit_reveal_msaa_view_);
    gpu::makeTexture(device_, uw, uh, kRevealFormat, att_bind, 1, "ifcviewer-wgpu.oit_reveal", oit_reveal_, oit_reveal_view_);
    oit_composite_group_ = gpu::viewGroup(device_, oit_composite_bgl_, { oit_accum_view_, oit_reveal_view_ },
                                          "ifcviewer-wgpu.oit_resolve_group");
    oit_w_ = w;
    oit_h_ = h;
}

void ViewportCore::encodeOitAccumulate(WGPUCommandEncoder enc) {
    ensureOitTextures(msaa_w_, msaa_h_);

    WGPURenderPassColorAttachment c[2] = {};
    c[0].view          = oit_accum_msaa_view_;
    c[0].resolveTarget = oit_accum_view_;
    c[0].loadOp        = WGPULoadOp_Clear;
    c[0].storeOp       = WGPUStoreOp_Discard;
    c[0].clearValue    = { 0.0, 0.0, 0.0, 0.0 };
    c[0].depthSlice    = WGPU_DEPTH_SLICE_UNDEFINED;
    c[1] = c[0];
    c[1].view          = oit_reveal_msaa_view_;
    c[1].resolveTarget = oit_reveal_view_;
    c[1].clearValue    = { 1.0, 1.0, 1.0, 1.0 };

    WGPURenderPassDepthStencilAttachment d = {};
    d.view            = depth_view_;
    d.depthReadOnly   = true;
    d.stencilReadOnly = true;
    d.depthLoadOp     = WGPULoadOp_Undefined;
    d.depthStoreOp    = WGPUStoreOp_Undefined;
    d.stencilLoadOp   = WGPULoadOp_Undefined;
    d.stencilStoreOp  = WGPUStoreOp_Undefined;

    WGPURenderPassDescriptor pd = {};
    pd.colorAttachmentCount   = 2;
    pd.colorAttachments       = c;
    pd.depthStencilAttachment = &d;
    pd.label                  = gpu::label("ifcviewer-wgpu.oit_accumulate_pass");
    WGPURenderPassEncoder pass = wgpuCommandEncoderBeginRenderPass(enc, &pd);
    wgpuRenderPassEncoderSetPipeline(pass, oit_pipeline_);
    wgpuRenderPassEncoderSetBindGroup(pass, 0, frame_bind_group_, 0, nullptr);
    drawTransparent(pass, models_gpu_);
    wgpuRenderPassEncoderEnd(pass);
    wgpuRenderPassEncoderRelease(pass);
}

void ViewportCore::encodeOitResolve(WGPURenderPassEncoder pass) {
    wgpuRenderPassEncoderSetPipeline(pass, oit_composite_pipeline_);
    wgpuRenderPassEncoderSetBindGroup(pass, 0, oit_composite_group_, 0, nullptr);
    wgpuRenderPassEncoderDraw(pass, 3, 1, 0, 0);

    wgpuRenderPassEncoderSetPipeline(pass, oit_depth_pipeline_);
    wgpuRenderPassEncoderSetBindGroup(pass, 0, frame_bind_group_, 0, nullptr);
    drawTransparent(pass, models_gpu_);
}
