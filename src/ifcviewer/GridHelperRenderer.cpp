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

#include "GridHelperRenderer.h"
#include "DepthConvention.h"
#include "WgpuDynamicOffsets.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <string>
#include <vector>

namespace {

static WGPUStringView svFromCStr(const char* s) {
    WGPUStringView v{};
    v.data   = s;
    v.length = std::strlen(s);
    return v;
}

// Native 1 px lines, two vertices each, made here from their number: there is no
// vertex buffer. A line ends where it has faded out, so nothing is drawn, or
// fogged, that cannot be seen. Colours arrive in linear RGB.
const char* GRID_LINE_WGSL = R"(
struct GridUniforms {
    view_proj: mat4x4<f32>,
    start: vec4<f32>, // first point of the first line; w = its number modulo 10, or -1
    run:   vec4<f32>, // from the first point of a line to its last
    next:  vec4<f32>, // from a line to the next one
    color: vec4<f32>,
    eye:   vec4<f32>, // xyz = camera forward; depth = dot(xyz, p) - w
    fade:  vec4<f32>, // depths: the lines fade out from x to y, the fog comes from z to w
    fog:   vec4<f32>, // x = density, y = mode (0 off, 1 linear, 2 exp2), z = depth where nothing is left
};

@group(0) @binding(0) var<uniform> u: GridUniforms;

struct VsOut {
    @builtin(position) clip_pos: vec4<f32>,
    @location(0) depth: f32,
};

@vertex
fn vs_main(@builtin(vertex_index) index: u32) -> VsOut {
    let line = index / 2u;
    let at_end = (index & 1u) == 1u;
    let first = u.start.xyz + u.next.xyz * f32(line);
    let depth_0 = dot(u.eye.xyz, first) - u.eye.w;
    let depth_1 = dot(u.eye.xyz, first + u.run.xyz) - u.eye.w;

    // Every tenth secondary line is a primary one, which has its own draw call.
    let is_primary = u.start.w >= 0.0 && (u32(u.start.w) + line) % 10u == 0u;
    var out: VsOut;
    if (is_primary || min(depth_0, depth_1) >= u.fog.z) {
        out.clip_pos = vec4<f32>(0.0, 0.0, 2.0, 1.0); // outside the view
        return out;
    }
    var t = select(0.0, 1.0, at_end);
    if (select(depth_0, depth_1, at_end) > u.fog.z) {
        t = (u.fog.z - depth_0) / (depth_1 - depth_0);
    }
    out.clip_pos = u.view_proj * vec4<f32>(first + u.run.xyz * t, 1.0);
    out.depth = mix(depth_0, depth_1, t);
    return out;
}

@fragment
fn fs_main(in: VsOut) -> @location(0) vec4<f32> {
    var gone = smoothstep(u.fade.x, u.fade.y, in.depth);
    if (u.fog.y > 1.5) {
        let d = u.fog.x * in.depth;
        gone = max(gone, 1.0 - exp(-d * d));
    } else if (u.fog.y > 0.5) {
        gone = max(gone, smoothstep(u.fade.z, u.fade.w, in.depth));
    }
    return vec4<f32>(u.color.xyz, u.color.a * (1.0 - gone));
}
)";

struct GridUniforms {
    float view_proj[16];
    float start[4];
    float run[4];
    float next[4];
    float color[4];
    float eye[4];
    float fade[4];
    float fog[4];
};

// Every 10th step is the primary grid. The lines between are secondary: the
// same grey pulled toward white, at a lower opacity, so they read lighter.
constexpr int   kMajorEvery       = 10;
constexpr float kSecondaryOpacity = 0.35f;

// Far away the lines come so close to each other on the screen that they are no
// longer lines, only a slow grey haze. So they are gone at the depth where they
// are about 10 pixels apart, or 2 for the ones across a flat view, which close up
// with the square of the depth. They start to fade at this part of it.
constexpr double kStepsAway = 100.0;
constexpr double kFlatView  = 550.0;
constexpr double kFadeFrom  = 0.4;

float srgbToLinear(float s) {
    return s <= 0.04045f ? s / 12.92f : std::pow((s + 0.055f) / 1.055f, 2.4f);
}

void setXyz(float out[4], const Eigen::Vector3d& v, double w) {
    out[0] = float(v.x());
    out[1] = float(v.y());
    out[2] = float(v.z());
    out[3] = float(w);
}

}  // namespace

GridHelperRenderer::~GridHelperRenderer() { destroy(); }

bool GridHelperRenderer::init(WGPUDevice device, WGPUQueue queue,
                              WGPUTextureFormat color_format, int sample_count) {
    device_ = device;
    queue_  = queue;
    if (!device_ || !queue_) return false;

    if (grids_.empty()) {
        grids_.push_back(ViewportGridSpec::defaultBaseGrid());
    }

    {
        WGPUBindGroupLayoutEntry entry = {};
        entry.binding    = 0;
        entry.visibility = WGPUShaderStage_Vertex | WGPUShaderStage_Fragment;
        entry.buffer.type             = WGPUBufferBindingType_Uniform;
        entry.buffer.hasDynamicOffset = 1;
        entry.buffer.minBindingSize   = sizeof(GridUniforms);
        WGPUBindGroupLayoutDescriptor bgl_desc = {};
        bgl_desc.entryCount = 1;
        bgl_desc.entries    = &entry;
        bgl_desc.label      = svFromCStr("ifcviewer-wgpu.grid_bgl");
        bgl_ = wgpuDeviceCreateBindGroupLayout(device_, &bgl_desc);
    }
    {
        WGPUPipelineLayoutDescriptor pl_desc = {};
        pl_desc.bindGroupLayoutCount = 1;
        pl_desc.bindGroupLayouts     = &bgl_;
        pl_desc.label                = svFromCStr("ifcviewer-wgpu.grid_pl");
        pipeline_layout_ = wgpuDeviceCreatePipelineLayout(device_, &pl_desc);
    }
    {
        WGPUShaderSourceWGSL wgsl_src = {};
        wgsl_src.chain.sType = WGPUSType_ShaderSourceWGSL;
        wgsl_src.code        = svFromCStr(GRID_LINE_WGSL);
        WGPUShaderModuleDescriptor sm_desc = {};
        sm_desc.nextInChain = &wgsl_src.chain;
        sm_desc.label       = svFromCStr("ifcviewer-wgpu.grid_wgsl");
        shader_module_ = wgpuDeviceCreateShaderModule(device_, &sm_desc);
    }

    WGPUBlendState blend = {};
    blend.color.srcFactor = WGPUBlendFactor_SrcAlpha;
    blend.color.dstFactor = WGPUBlendFactor_OneMinusSrcAlpha;
    blend.color.operation = WGPUBlendOperation_Add;
    blend.alpha.srcFactor = WGPUBlendFactor_One;
    blend.alpha.dstFactor = WGPUBlendFactor_OneMinusSrcAlpha;
    blend.alpha.operation = WGPUBlendOperation_Add;

    WGPUColorTargetState ct = {};
    ct.format    = color_format;
    ct.blend     = &blend;
    ct.writeMask = WGPUColorWriteMask_All;

    WGPUFragmentState frag = {};
    frag.module      = shader_module_;
    frag.entryPoint  = svFromCStr("fs_main");
    frag.targetCount = 1;
    frag.targets     = &ct;

    WGPUDepthStencilState depth = {};
    depth.format               = WGPUTextureFormat_Depth32Float;
    depth.depthWriteEnabled    = WGPUOptionalBool_False;
    depth.depthCompare         = ifcviewer::depth::kNearerOrEqual;
    depth.stencilFront.compare = WGPUCompareFunction_Always;
    depth.stencilBack.compare  = WGPUCompareFunction_Always;

    WGPURenderPipelineDescriptor rp_desc = {};
    rp_desc.layout              = pipeline_layout_;
    rp_desc.label               = svFromCStr("ifcviewer-wgpu.grid_pipeline");
    rp_desc.vertex.module       = shader_module_;
    rp_desc.vertex.entryPoint   = svFromCStr("vs_main");
    rp_desc.fragment            = &frag;
    rp_desc.depthStencil        = &depth;
    rp_desc.primitive.topology  = WGPUPrimitiveTopology_LineList;
    rp_desc.primitive.cullMode  = WGPUCullMode_None;
    rp_desc.multisample.count   = uint32_t(sample_count);
    rp_desc.multisample.mask    = 0xFFFFFFFFu;
    pipeline_ = wgpuDeviceCreateRenderPipeline(device_, &rp_desc);

    return pipeline_ != nullptr;
}

void GridHelperRenderer::destroy() {
    if (bind_group_)      { wgpuBindGroupRelease(bind_group_);      bind_group_ = nullptr; }
    if (pipeline_)        { wgpuRenderPipelineRelease(pipeline_);  pipeline_ = nullptr; }
    if (shader_module_)   { wgpuShaderModuleRelease(shader_module_); shader_module_ = nullptr; }
    if (pipeline_layout_) { wgpuPipelineLayoutRelease(pipeline_layout_); pipeline_layout_ = nullptr; }
    if (bgl_)             { wgpuBindGroupLayoutRelease(bgl_);        bgl_ = nullptr; }
    if (uniform_buffer_)  { wgpuBufferRelease(uniform_buffer_);      uniform_buffer_ = nullptr; }
    slots_ = 0;
    device_ = nullptr;
    queue_  = nullptr;
}

bool GridHelperRenderer::hasVisibleGrid() const {
    for (const ViewportGridSpec& spec : grids_) {
        if (spec.visible) return true;
    }
    return false;
}

void GridHelperRenderer::setWorldToViewer(const Eigen::Matrix4d& world_to_viewer) {
    world_to_viewer_ = world_to_viewer;
}

void GridHelperRenderer::upsertGrid(const ViewportGridSpec& spec) {
    if (spec.id.empty()) return;

    ViewportGridSpec copy = spec;

    auto it = std::find_if(grids_.begin(), grids_.end(),
                           [&](const ViewportGridSpec& g) { return g.id == copy.id; });
    if (it != grids_.end()) {
        *it = copy;
    } else {
        grids_.push_back(copy);
    }
}

bool GridHelperRenderer::removeGrid(const std::string& id) {
    const auto it = std::find_if(grids_.begin(), grids_.end(),
                                 [&](const ViewportGridSpec& g) { return g.id == id; });
    if (it == grids_.end()) return false;
    grids_.erase(it);
    return true;
}

void GridHelperRenderer::clearGrids() {
    grids_.clear();
}

void GridHelperRenderer::encode(WGPURenderPassEncoder pass,
                                const Eigen::Matrix4f& view_proj,
                                const ViewportFog& fog,
                                const Eigen::Vector3f& eye,
                                const Eigen::Vector3f& forward,
                                int viewport_w_px, int viewport_h_px,
                                int device_pixel_ratio) {
    (void)viewport_w_px;
    (void)device_pixel_ratio;
    if (!master_visible_ || !pipeline_ || viewport_h_px <= 0) return;

    // One draw call for each direction of the primary and the secondary lines.
    static_assert(sizeof(GridUniforms) <= kUniformSlotSize, "one slot per draw call");
    std::vector<uint8_t>  slots;
    std::vector<uint32_t> line_counts;
    const Eigen::Vector3d eye_d = eye.cast<double>();

    for (const ViewportGridSpec& spec : grids_) {
        if (!spec.visible || spec.divisions <= 0 || spec.spacing <= 0.0f) continue;

        // The grid's origin and two axes in the viewer frame, in double: a grid
        // far out at survey coordinates is still exact near the false origin.
        const int axis_u = spec.plane == ViewportGridSpec::Plane::YZ ? 1 : 0;
        const int axis_v = spec.plane == ViewportGridSpec::Plane::XY ? 1 : 2;
        const Eigen::Vector3d origin = (world_to_viewer_ * spec.origin.homogeneous()).head<3>();
        const Eigen::Vector3d axes[2] = { world_to_viewer_.block<3, 1>(0, axis_u),
                                          world_to_viewer_.block<3, 1>(0, axis_v) };
        const double extent = double(spec.spacing) * double(spec.divisions);
        const double height = std::abs((eye_d - origin).dot(axes[0].cross(axes[1]).normalized()));

        for (const bool primary : { false, true }) {
            const double step = double(spec.spacing) * (primary ? kMajorEvery : 1);
            const double gone = std::min(step * kStepsAway, std::sqrt(kFlatView * step * height));
            const double end  = fog.mode() == ViewportFogMode::Linear ? std::min(gone, double(fog.far())) : gone;
            // Deep enough for the corners of a wide view, which are farther away than its middle.
            const double reach = end * 1.5;
            const int    last_line = spec.divisions / (primary ? kMajorEvery : 1);

            for (int d = 0; d < 2; ++d) {
                const Eigen::Vector3d& along  = axes[d];
                const Eigen::Vector3d& across = axes[1 - d];
                const double eye_along  = (eye_d - origin).dot(along) / along.squaredNorm();
                const double eye_across = (eye_d - origin).dot(across) / across.squaredNorm();
                const double from  = std::max(-extent, eye_along - reach);
                const double to    = std::min(extent, eye_along + reach);
                const double first = std::max(-double(last_line), std::ceil((eye_across - reach) / step));
                const double last  = std::min(double(last_line), std::floor((eye_across + reach) / step));
                if (from >= to || first > last) continue;

                const Eigen::Vector3f& grey  = d == 0 ? spec.color_u : spec.color_v;
                const Eigen::Vector3f  color = primary
                    ? grey : Eigen::Vector3f(grey * 0.45f + Eigen::Vector3f::Constant(0.55f));

                GridUniforms u = {};
                std::memcpy(u.view_proj, view_proj.data(), sizeof(u.view_proj));
                const double number = std::fmod(first, kMajorEvery);
                setXyz(u.start, origin + along * from + across * (first * step),
                       primary ? -1.0 : number < 0.0 ? number + kMajorEvery : number);
                setXyz(u.run, along * (to - from), 0.0);
                setXyz(u.next, across * step, 0.0);
                for (int c = 0; c < 3; ++c) u.color[c] = srgbToLinear(color[c]);
                u.color[3] = std::clamp(spec.opacity, 0.0f, 1.0f) * (primary ? 1.0f : kSecondaryOpacity);
                setXyz(u.eye, forward.cast<double>(), eye_d.dot(forward.cast<double>()));
                u.fade[0] = float(gone * kFadeFrom);
                u.fade[1] = float(gone);
                u.fade[2] = fog.near();
                u.fade[3] = fog.far();
                u.fog[0]  = fog.density();
                u.fog[1]  = float(int(fog.mode()));
                u.fog[2]  = float(end);

                slots.resize(slots.size() + kUniformSlotSize);
                std::memcpy(slots.data() + slots.size() - kUniformSlotSize, &u, sizeof(u));
                line_counts.push_back(uint32_t(last - first) + 1);
            }
        }
    }
    if (line_counts.empty()) return;

    if (line_counts.size() > slots_) {
        if (bind_group_)     wgpuBindGroupRelease(bind_group_);
        if (uniform_buffer_) wgpuBufferRelease(uniform_buffer_);
        slots_ = line_counts.size();

        WGPUBufferDescriptor bdesc = {};
        bdesc.usage = WGPUBufferUsage_Uniform | WGPUBufferUsage_CopyDst;
        bdesc.size  = slots.size();
        bdesc.label = svFromCStr("ifcviewer-wgpu.grid_uniforms");
        uniform_buffer_ = wgpuDeviceCreateBuffer(device_, &bdesc);

        WGPUBindGroupEntry entry = {};
        entry.binding = 0;
        entry.buffer  = uniform_buffer_;
        entry.size    = sizeof(GridUniforms);
        WGPUBindGroupDescriptor bg_desc = {};
        bg_desc.layout     = bgl_;
        bg_desc.entryCount = 1;
        bg_desc.entries    = &entry;
        bg_desc.label      = svFromCStr("ifcviewer-wgpu.grid_bg");
        bind_group_ = wgpuDeviceCreateBindGroup(device_, &bg_desc);
    }
    wgpuQueueWriteBuffer(queue_, uniform_buffer_, 0, slots.data(), slots.size());

    wgpuRenderPassEncoderSetPipeline(pass, pipeline_);
    for (size_t i = 0; i < line_counts.size(); ++i) {
        const uint32_t offset = uint32_t(i * kUniformSlotSize);
        ifcviewer::setBindGroupDynamic(pass, 0, bind_group_, 1, &offset);
        wgpuRenderPassEncoderDraw(pass, line_counts[i] * 2, 1, 0, 0);
    }
}
