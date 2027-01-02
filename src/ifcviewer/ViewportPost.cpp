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

// Render modes and the post-processing chain that serves them: feature edges
// and screen-space ambient occlusion over a G-buffer that the main pass
// fills. See the comment on setRenderMode in ViewportCore.h.

#include "ViewportCore.h"

#include "DepthConvention.h"
#include "GpuKit.h"
#include "Log.h"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace {

namespace gpu = ifcviewer::gpu;

inline float srgbToLinear(float c) {
    return (c <= 0.04045f) ? (c * (1.0f / 12.92f))
                           : std::pow((c + 0.055f) * (1.0f / 1.055f), 2.4f);
}

// Matches the WGSL `Post` struct below.
struct PostUniforms {
    float view_proj[16];
    float inv_view_proj[16];
    float eye[4];          // xyz = camera position, w = 1 when orthographic
    float view_dir[4];     // xyz = unit forward; view depth = dot(p - eye, fwd)
    float edge_color[4];   // rgb = linear line colour, a = opacity
    float edge_params[4];  // x = sample offset px, y = cos(crease angle), z = plane tolerance,
                           // w = world size of one pixel (at unit depth if perspective)
    float ao_params[4];    // x = radius (world), y = intensity, z = bias (fraction of radius)
    float misc[4];         // x = samples a line is tested at, y = section planes with a cut face
    float planes[6][4];    // as in FrameUniforms
};
static_assert(sizeof(PostUniforms) == (2 * 16 + 12 * 4) * sizeof(float),
              "PostUniforms must match the WGSL layout");

constexpr WGPUTextureFormat kAoFormat = WGPUTextureFormat_R8Unorm;
constexpr WGPUTextureFormat kGBufferFormat = WGPUTextureFormat_RGBA16Uint;

const char* POST_WGSL = R"(
struct Post {
    view_proj:   mat4x4<f32>,
    inv_view_proj: mat4x4<f32>,
    eye:         vec4<f32>,
    view_dir:    vec4<f32>,
    edge_color:  vec4<f32>,
    edge_params: vec4<f32>,
    ao_params:   vec4<f32>,
    misc:        vec4<f32>,
    planes:      array<vec4<f32>, 6>,
};

@group(0) @binding(0) var<uniform> u: Post;
// G-buffer (gbufferOf in ViewportCore.cpp) and the depth, from the main pass.
@group(0) @binding(1) var t_gbuffer: texture_multisampled_2d<u32>;
@group(0) @binding(2) var t_depth:   texture_depth_multisampled_2d;
// Half-size AO: the raw term for the blur, the blurred term for the
// composite (each pass binds the target it is not writing).
@group(0) @binding(4) var t_ao:     texture_2d<f32>;
@group(0) @binding(5) var s_ao:     sampler;

@vertex
fn vs_full(@builtin(vertex_index) vid: u32) -> @builtin(position) vec4<f32> {
    let x = f32((vid << 1u) & 2u) * 2.0 - 1.0;
    let y = f32(vid & 2u) * 2.0 - 1.0;
    return vec4<f32>(x, y, 0.0, 1.0);
}

fn viewDepth(p: vec3<f32>) -> f32 {
    return dot(p - u.eye.xyz, u.view_dir.xyz);
}

// Where WebGPU puts the samples of a pixel.
const SAMPLE_AT = array<vec2<f32>, 4>(vec2<f32>(0.375, 0.125), vec2<f32>(0.875, 0.375),
                                      vec2<f32>(0.125, 0.625), vec2<f32>(0.625, 0.875));

fn posAt(px: vec2<f32>, depth: f32) -> vec3<f32> {
    let at = px / vec2<f32>(textureDimensions(t_depth));
    let w = u.inv_view_proj * vec4<f32>(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, depth, 1.0);
    return w.xyz / w.w;
}

fn loadPos(p: vec2<i32>, s: i32) -> vec3<f32> {
    return posAt(vec2<f32>(p) + SAMPLE_AT[s], textureLoad(t_depth, p, s));
}

// The size of a pixel at this view depth.
fn pixelAt(d: f32) -> f32 {
    return select(u.edge_params.w * max(d, 1e-3), u.edge_params.w, u.eye.w > 0.5);
}

fn idOf(g: vec4<u32>) -> u32 { return g.x | (g.y << 16u); }

// On the face of a cut. The depth is that of the face, but the G-buffer has what is behind it,
// so there are no lines or ambient occlusion here; the face draws its own outlines. It lies a
// thousandth of the way from the near plane behind the section plane, with one depth for the
// whole pixel (SectionCapRenderer.cpp).
fn onCut(p: vec2<i32>, s: i32) -> bool {
    let centre = vec2<f32>(p) + 0.5;
    let start = posAt(centre, 1.0);
    let pos = posAt(centre, textureLoad(t_depth, p, s));
    let tol = 0.1 * pixelAt(viewDepth(pos));
    for (var i = 0; i < i32(u.misc.y); i = i + 1) {
        let n = u.planes[i];
        let before = dot(n.xyz, start) + n.w;
        if (before > 0.0 && abs(dot(n.xyz, pos) + n.w + 0.001 * before) < tol) { return true; }
    }
    return false;
}

fn normalOf(g: vec4<u32>) -> vec3<f32> {
    let e = vec2<f32>(g.zw) / 65535.0 * 2.0 - 1.0;
    let z = 1.0 - abs(e.x) - abs(e.y);
    let side = select(vec2<f32>(-1.0), vec2<f32>(1.0), e >= vec2<f32>(0.0));
    return normalize(vec3<f32>(select((1.0 - abs(e.yx)) * side, e, z >= 0.0), z));
}

// Feature edges, drawn on the nearer side of each discontinuity so a line
// is one sample wide rather than one on each side:
//   * the element changes (or the background starts) — outlines per element;
//   * the same element steps off the centre's plane — its silhouette over
//     itself; testing the plane rather than raw depth keeps grazing faces
//     clean;
//   * the surface folds by more than the crease angle (forward neighbours
//     only, so a crease is one sample wide too).
fn isEdge(p: vec2<i32>, s: i32) -> bool {
    let dim = vec2<i32>(textureDimensions(t_gbuffer));
    let c = textureLoad(t_gbuffer, p, s);
    let id_c = idOf(c);
    if (id_c == 0u) { return false; }
    let pc = loadPos(p, s);
    if (onCut(p, s)) { return false; }
    let nc = normalOf(c);
    let dc = viewDepth(pc);
    let r = max(i32(u.edge_params.x + 0.5), 1);
    let crease_cos = u.edge_params.y;
    let plane_tol = u.edge_params.z * max(dc, 1e-3);
    var offs = array<vec2<i32>, 4>(vec2<i32>(r, 0), vec2<i32>(0, r),
                                   vec2<i32>(-r, 0), vec2<i32>(0, -r));
    var edge = false;
    for (var i = 0; i < 4; i = i + 1) {
        let q = clamp(p + offs[i], vec2<i32>(0), dim - vec2<i32>(1));
        let g = textureLoad(t_gbuffer, q, s);
        let id_q = idOf(g);
        if (id_q == 0u) { edge = true; break; }
        let pq = loadPos(q, s);
        let nq = normalOf(g);
        let dq = viewDepth(pq);
        if (id_q != id_c) {
            // Two elements meeting. Where one is clearly in front, the line
            // goes on its side. Where they are level (a wall standing on a
            // slab, panels butting), "nearer" flips from pixel to pixel with
            // depth noise and the line zigzags between the two sides; there
            // the higher id takes it, so the line stays on one side. Level
            // means within two pixel footprints of depth, widened for faces
            // seen at a grazing angle, and judged the same from both pixels.
            let slope = 1.0 / max(min(abs(dot(nc, u.view_dir.xyz)),
                                      abs(dot(nq, u.view_dir.xyz))), 0.15);
            let level_tol = 2.0 * pixelAt(dc) * slope;
            if (dc < dq - level_tol || (abs(dc - dq) <= level_tol && id_c > id_q)) {
                edge = true;
                break;
            }
            continue;
        }
        if (abs(dot(pq - pc, nc)) > plane_tol && dc < dq) { edge = true; break; }
        if (i < 2 && dot(nc, nq) < crease_cos) { edge = true; break; }
    }
    return edge;
}

// True where isEdge cannot find a line: the background, or a pixel and its four neighbours that are
// one element, with about one normal, and a stored depth that goes up evenly, as on a plane. Most
// pixels end here. It reads all it needs at once and takes only the raw numbers, which is three
// times as fast as isEdge, where each read waits for the one before. `c` is the G-buffer at `p`.
fn isPlain(p: vec2<i32>, s: i32, c: vec4<u32>) -> bool {
    let last  = vec2<i32>(textureDimensions(t_gbuffer)) - 1;
    let r     = max(i32(u.edge_params.x + 0.5), 1);
    let right = vec2<i32>(min(p.x + r, last.x), p.y);
    let below = vec2<i32>(p.x, min(p.y + r, last.y));
    let left  = vec2<i32>(max(p.x - r, 0), p.y);
    let above = vec2<i32>(p.x, max(p.y - r, 0));
    let g0 = textureLoad(t_gbuffer, right, s);
    let g1 = textureLoad(t_gbuffer, below, s);
    let ids = (g0.xy ^ c.xy) | (g1.xy ^ c.xy) | (textureLoad(t_gbuffer, left, s).xy ^ c.xy)
            | (textureLoad(t_gbuffer, above, s).xy ^ c.xy);
    let n = vec2<i32>(c.zw);
    let bend = max(abs(vec2<i32>(g0.zw) - n), abs(vec2<i32>(g1.zw) - n));   // 1300 is less than 5 degrees
    let d = textureLoad(t_depth, p, s);
    let uneven = abs(textureLoad(t_depth, right, s) + textureLoad(t_depth, left, s) - 2.0 * d)
               + abs(textureLoad(t_depth, below, s) + textureLoad(t_depth, above, s) - 2.0 * d);
    return (idOf(c) == 0u) | (((ids.x | ids.y) == 0u) & (max(bend.x, bend.y) < 1300) & (uneven <= 0.0002 * d));
}

// How much of the pixel a line covers, from its samples. Blended in linear light, where
// half-covered black over white reads as a pale grey, so it is lifted perceptually (as text
// renderers do): a smoothed line keeps the weight of an aliased one.
@fragment
fn fs_edges(@builtin(position) frag: vec4<f32>) -> @location(0) vec4<f32> {
    let p = vec2<i32>(frag.xy);
    if (u.misc.x > 1.0) {
        let c0 = textureLoad(t_gbuffer, p, 0);
        let c1 = textureLoad(t_gbuffer, p, 1);
        let c2 = textureLoad(t_gbuffer, p, 2);
        let c3 = textureLoad(t_gbuffer, p, 3);
        if (idOf(c0 | c1 | c2 | c3) == 0u) { discard; }
        if (isPlain(p, 0, c0) & isPlain(p, 1, c1) & isPlain(p, 2, c2) & isPlain(p, 3, c3)) { discard; }
    }
    var hits = 0.0;
    for (var s = 0; s < i32(u.misc.x); s = s + 1) {
        if (isEdge(p, s)) { hits = hits + 1.0; }
    }
    if (hits == 0.0) { discard; }
    let a = pow(hits / u.misc.x, 1.0 / 2.2) * u.edge_color.a;
    return vec4<f32>(u.edge_color.rgb * a, a);
}

// Hemisphere SSAO at half resolution. Samples are spread over a
// cosine-weighted hemisphere around the normal, rotated per pixel by
// interleaved gradient noise (the blur removes the pattern). A sample is
// occluded when the surface stored where it projects is in front of it by
// more than the bias, weighted down when that surface is far outside the
// radius so distant occluders do not halo.
@fragment
fn fs_ao(@builtin(position) frag: vec4<f32>) -> @location(0) vec4<f32> {
    let dim = vec2<i32>(textureDimensions(t_gbuffer));
    let p = min(vec2<i32>(frag.xy) * 2, dim - vec2<i32>(1));
    if (idOf(textureLoad(t_gbuffer, p, 0)) == 0u) { return vec4<f32>(1.0); }
    let P = loadPos(p, 0);
    if (onCut(p, 0)) { return vec4<f32>(1.0); }
    let N = normalOf(textureLoad(t_gbuffer, p, 0));
    let dP = viewDepth(P);
    let radius = u.ao_params.x;
    let bias = u.ao_params.z * radius;
    let up = select(vec3<f32>(0.0, 0.0, 1.0), vec3<f32>(1.0, 0.0, 0.0), abs(N.z) > 0.9);
    let T = normalize(cross(up, N));
    let B = cross(N, T);
    let noise = fract(52.9829189 * fract(dot(frag.xy, vec2<f32>(0.06711056, 0.00583715))));
    let fdim = vec2<f32>(dim);
    let K = 12;
    var occ = 0.0;
    for (var i = 0; i < K; i = i + 1) {
        let fi = (f32(i) + 0.5) / f32(K);
        let phi = 6.2831853 * fract(f32(i) * 0.6180339 + noise);
        let rad = sqrt(fi);
        let dir = vec3<f32>(rad * cos(phi), rad * sin(phi), sqrt(1.0 - fi));
        let scale = mix(0.15, 1.0, fract(fi * 5.0 + noise));
        let S = P + (T * dir.x + B * dir.y + N * dir.z) * (radius * scale);
        let clip = u.view_proj * vec4<f32>(S, 1.0);
        if (clip.w <= 1e-5) { continue; }
        let ndc = clip.xy / clip.w;
        let uv = vec2<f32>(ndc.x * 0.5 + 0.5, 0.5 - ndc.y * 0.5);
        if (uv.x < 0.0 || uv.y < 0.0 || uv.x >= 1.0 || uv.y >= 1.0) { continue; }
        let q = vec2<i32>(uv * fdim);
        if (idOf(textureLoad(t_gbuffer, q, 0)) == 0u) { continue; }
        let dQ = viewDepth(loadPos(q, 0));
        if (dQ < viewDepth(S) - bias) {
            occ = occ + smoothstep(0.0, 1.0, radius / max(abs(dP - dQ), 1e-4));
        }
    }
    let ao = clamp(1.0 - u.ao_params.y * occ / f32(K), 0.0, 1.0);
    return vec4<f32>(ao, 0.0, 0.0, 1.0);
}

// 5x5 depth-aware blur of the raw AO, still at half resolution. Neighbours
// on another surface (by view depth) or on the background barely count, so
// occlusion does not bleed across silhouettes.
@fragment
fn fs_ao_blur(@builtin(position) frag: vec4<f32>) -> @location(0) vec4<f32> {
    let dim = vec2<i32>(textureDimensions(t_gbuffer));
    let dim_ao = vec2<i32>(textureDimensions(t_ao));
    let p = vec2<i32>(frag.xy);
    let pf = min(p * 2, dim - vec2<i32>(1));
    if (idOf(textureLoad(t_gbuffer, pf, 0)) == 0u) { return vec4<f32>(1.0); }
    let dc = viewDepth(loadPos(pf, 0));
    let tol = 0.02 * max(dc, 1e-3);
    var sum = 0.0;
    var wsum = 0.0;
    for (var y = -2; y <= 2; y = y + 1) {
        for (var x = -2; x <= 2; x = x + 1) {
            let q = clamp(p + vec2<i32>(x, y), vec2<i32>(0), dim_ao - vec2<i32>(1));
            let qf = min(q * 2, dim - vec2<i32>(1));
            if (idOf(textureLoad(t_gbuffer, qf, 0)) == 0u) { continue; }
            let dq = viewDepth(loadPos(qf, 0));
            let w = exp(-abs(dq - dc) / tol);
            sum = sum + textureLoad(t_ao, q, 0).x * w;
            wsum = wsum + w;
        }
    }
    return vec4<f32>(select(1.0, sum / wsum, wsum > 0.0), 0.0, 0.0, 1.0);
}

// Multiply the blurred AO over the drawn surface (premultiplied black-over:
// dst * ao on an opaque target). The background is left alone.
@fragment
fn fs_ao_composite(@builtin(position) frag: vec4<f32>) -> @location(0) vec4<f32> {
    let p = vec2<i32>(frag.xy);
    if (idOf(textureLoad(t_gbuffer, p, 0)) == 0u) { discard; }
    let uv = frag.xy / vec2<f32>(textureDimensions(t_gbuffer));
    let ao = textureSampleLevel(t_ao, s_ao, uv, 0.0).x;
    return vec4<f32>(0.0, 0.0, 0.0, 1.0 - ao);
}
)";

} // namespace

// ---------------------------------------------------------------------------
// Settings and presets
// ---------------------------------------------------------------------------

void ViewportCore::setShading(const ShadingSettings& s) {
    shading_ = s;
    host_->requestFrame();
}

void ViewportCore::setEdges(const EdgeSettings& e) {
    edge_settings_ = e;
    edges_enabled_ = e.enabled;
    host_->requestFrame();
}

void ViewportCore::setAmbientOcclusion(const AoSettings& a) {
    ao_settings_ = a;
    host_->requestFrame();
}

void ViewportCore::setRenderMode(RenderMode mode) {
    ShadingSettings sh;   // defaults: model colours, legacy lighting
    EdgeSettings    ed;   // defaults: soft depth edges
    AoSettings      ao;   // defaults: off
    switch (mode) {
    case RenderMode::Shaded:
    case RenderMode::Xray:
        break;
    case RenderMode::ShadedEdges:
        ed.mode    = EdgeMode::Feature;
        ed.opacity = 0.8f;
        break;
    case RenderMode::Technical:
        sh.surface = SurfaceStyle::Technical;
        sh.base_color[0] = sh.base_color[1] = sh.base_color[2] = 1.0f;
        ed.mode = EdgeMode::Feature;
        break;
    case RenderMode::Clay:
        sh.surface = SurfaceStyle::Clay;
        sh.base_color[0] = sh.base_color[1] = sh.base_color[2] = 0.86f;
        sh.linear   = true;
        sh.tone_map = ToneMap::Aces;
        sh.exposure = 1.0f;
        sh.key_intensity     = 1.2f;
        sh.fill_intensity    = 0.2f;
        sh.ambient_intensity = 0.8f;
        ao.enabled   = true;
        ao.intensity = 1.5f;
        break;
    case RenderMode::Rendered:   // what is seen until the path tracer has a picture
        ed.enabled = false;
        break;
    }
    shading_       = sh;
    edge_settings_ = ed;
    edges_enabled_ = ed.enabled;
    ao_settings_   = ao;
    render_mode_   = mode;
    if ((mode == RenderMode::Xray) != xrayActive()) toggleXray();
    host_->requestFrame();
}

// ---------------------------------------------------------------------------
// Pipelines and targets
// ---------------------------------------------------------------------------

bool ViewportCore::buildPostPipelines() {
    post_bgl_ = gpu::groupLayout(device_, {
        gpu::bufferSlot(0, WGPUShaderStage_Fragment, WGPUBufferBindingType_Uniform, sizeof(PostUniforms)),
        gpu::textureSlot(1, WGPUTextureSampleType_Uint, true),         // G-buffer
        gpu::textureSlot(2, WGPUTextureSampleType_Depth, true),
        gpu::textureSlot(4, WGPUTextureSampleType_Float),              // AO, sampled bilinearly
        gpu::samplerSlot(5, WGPUSamplerBindingType_Filtering),
    }, "ifcviewer-wgpu.post_bgl");
    post_pipeline_layout_ = gpu::pipelineLayout(device_, { post_bgl_ }, "ifcviewer-wgpu.post_pipeline_layout");
    post_shader_module_ = gpu::wgslModule(device_, POST_WGSL, "ifcviewer-wgpu.post_wgsl");

    // Premultiplied over, as the depth-edge pass: identical darkening on an
    // opaque target, and coverage that survives a transparent clear.
    const WGPUBlendState over = gpu::blend(WGPUBlendFactor_One, WGPUBlendFactor_OneMinusSrcAlpha);

    auto make = [&](const char* entry, WGPUTextureFormat format, const WGPUBlendState* blend,
                    const char* label) -> WGPURenderPipeline {
        gpu::Pipeline p;
        p.layout  = post_pipeline_layout_;
        p.module  = post_shader_module_;
        p.vs      = "vs_full";
        p.fs      = entry;
        p.targets = { { format, blend } };
        return p.build(device_, label);
    };
    feature_edge_pipeline_ = make("fs_edges", surface_view_format_, &over,
                                  "ifcviewer-wgpu.feature_edge_pipeline");
    ao_pipeline_           = make("fs_ao", kAoFormat, nullptr, "ifcviewer-wgpu.ao_pipeline");
    ao_blur_pipeline_      = make("fs_ao_blur", kAoFormat, nullptr, "ifcviewer-wgpu.ao_blur_pipeline");
    ao_composite_pipeline_ = make("fs_ao_composite", surface_view_format_, &over,
                                  "ifcviewer-wgpu.ao_composite_pipeline");

    post_uniform_buffer_ = gpu::buffer(device_, sizeof(PostUniforms), WGPUBufferUsage_Uniform | WGPUBufferUsage_CopyDst,
                                       "ifcviewer-wgpu.post_uniforms");
    post_sampler_ = gpu::sampler(device_, 0.0f, WGPUCompareFunction_Undefined, "ifcviewer-wgpu.post_sampler");

    return feature_edge_pipeline_ && ao_pipeline_ && ao_blur_pipeline_
        && ao_composite_pipeline_ && post_uniform_buffer_ && post_sampler_;
}

void ViewportCore::releasePostResources() {
    gpu::drop(feature_edge_pipeline_, ao_pipeline_, ao_blur_pipeline_, ao_composite_pipeline_, post_uniform_buffer_,
              gbuffer_main_pipeline_, gbuffer_main_pipeline_no_cull_, gbuffer_transparent_pipeline_,
              gbuffer_pipeline_);
    gpu::drop(post_sampler_, post_shader_module_, post_pipeline_layout_, post_bgl_);
}

void ViewportCore::ensureAoTextures(int w, int h) {
    const int aw = std::max(1, (w + 1) / 2);
    const int ah = std::max(1, (h + 1) / 2);
    if (w == ao_w_ && h == ao_h_ && ao_view_[0]) return;
    releaseAoTextures();
    const auto att_bind = WGPUTextureUsage_RenderAttachment | WGPUTextureUsage_TextureBinding;
    for (int i = 0; i < 2; ++i) {
        gpu::makeTexture(device_, std::uint32_t(aw), std::uint32_t(ah), kAoFormat, att_bind, 1,
                         i == 0 ? "ifcviewer-wgpu.ao_raw" : "ifcviewer-wgpu.ao_blurred", ao_texture_[i], ao_view_[i]);
    }
    ao_w_ = w;
    ao_h_ = h;
}

void ViewportCore::releaseAoTextures() {
    gpu::drop(ao_view_[0], ao_texture_[0], ao_view_[1], ao_texture_[1], gbuffer_view_, gbuffer_texture_);
    ao_w_ = ao_h_ = 0;
}

bool ViewportCore::ensureGBuffer() {
    if (!gbuffer_main_pipeline_) {
        gpu::Pipeline p;
        p.layout        = pipeline_layout_;
        p.module        = main_shader_module_;
        p.fs            = "fs_gbuffer";
        p.targets       = { { kGBufferFormat } };
        p.depth_format  = WGPUTextureFormat_Depth32Float;
        p.depth_compare = ifcviewer::depth::kNearerOrEqual;
        p.samples       = kViewportSampleCount;
        if (!gbuffer_pipeline_) gbuffer_pipeline_ = p.build(device_, "ifcviewer-wgpu.gbuffer_pipeline");

        p.fs_module     = surfaceModule();
        p.fs            = "fs_main_gbuffer";
        p.fs_constants  = { surfaceConstant() };
        p.targets       = { { surface_view_format_ }, { kGBufferFormat } };
        p.depth_write   = true;
        p.depth_compare = ifcviewer::depth::kNearer;
        gbuffer_main_pipeline_no_cull_ = p.build(device_, "ifcviewer-wgpu.gbuffer_main_pipeline_no_cull");
        p.cull = WGPUCullMode_Back;
        gbuffer_main_pipeline_ = p.build(device_, "ifcviewer-wgpu.gbuffer_main_pipeline");
        const WGPUBlendState over = gpu::blend(WGPUBlendFactor_SrcAlpha, WGPUBlendFactor_OneMinusSrcAlpha,
                                               WGPUBlendFactor_One, WGPUBlendFactor_OneMinusSrcAlpha);
        p.targets[0].blend = &over;
        gbuffer_transparent_pipeline_ = p.build(device_, "ifcviewer-wgpu.gbuffer_transparent_pipeline");
    }
    if (gbuffer_view_) return true;
    const std::uint64_t bytes = 8 * kViewportSampleCount * std::uint64_t(msaa_w_) * std::uint64_t(msaa_h_);
    return allocateRequired(
        "G-buffer", bytes,
        [&]() {
            gpu::makeTexture(device_, std::uint32_t(msaa_w_), std::uint32_t(msaa_h_), kGBufferFormat,
                             WGPUTextureUsage_RenderAttachment | WGPUTextureUsage_TextureBinding,
                             kViewportSampleCount, "ifcviewer-wgpu.gbuffer", gbuffer_texture_, gbuffer_view_);
        },
        [&]() { gpu::drop(gbuffer_view_, gbuffer_texture_); },
        [this]() { gpu::drop(gbuffer_view_, gbuffer_texture_); host_->requestFrame(); });
}

// ---------------------------------------------------------------------------
// Encoding
// ---------------------------------------------------------------------------

bool ViewportCore::gbufferWanted() const {
    const bool feature = edges_enabled_ && edge_settings_.mode == EdgeMode::Feature;
    return (feature || ao_settings_.enabled)
        && feature_edge_pipeline_ && ao_view_[0] && ao_view_[1]
        && frame_bind_group_ && !models_gpu_.empty();
}

WGPURenderPassEncoder ViewportCore::beginPickPass(WGPUCommandEncoder enc, WGPUTextureView id, WGPUTextureView normal,
                                                  WGPUTextureView position, WGPUTextureView depth_view, const char* name) {
    // The pick pass, as encodePickReadbackToStaging draws it, minus the copy.
    WGPURenderPassColorAttachment color[3] = {};
    color[0].view       = id;
    color[0].clearValue = { 0.0, 0.0, 0.0, 0.0 };
    color[1].view       = normal;
    color[1].clearValue = { 0.5, 0.5, 0.5, 0.0 };
    color[2].view       = position;
    color[2].clearValue = { 0.0, 0.0, 0.0, 0.0 };
    for (auto& c : color) {
        c.loadOp     = WGPULoadOp_Clear;
        c.storeOp    = WGPUStoreOp_Store;
        c.depthSlice = WGPU_DEPTH_SLICE_UNDEFINED;
    }
    WGPURenderPassDepthStencilAttachment depth = {};
    depth.view            = depth_view;
    depth.depthLoadOp     = WGPULoadOp_Clear;
    depth.depthStoreOp    = WGPUStoreOp_Store;
    depth.depthClearValue = ifcviewer::depth::kClearFar;
    depth.stencilLoadOp   = WGPULoadOp_Undefined;
    depth.stencilStoreOp  = WGPUStoreOp_Undefined;
    depth.stencilReadOnly = true;

    WGPURenderPassDescriptor pass_desc = {};
    pass_desc.colorAttachmentCount   = 3;
    pass_desc.colorAttachments       = color;
    pass_desc.depthStencilAttachment = &depth;
    pass_desc.label                  = gpu::label(name);
    return wgpuCommandEncoderBeginRenderPass(enc, &pass_desc);
}

WGPUBindGroup ViewportCore::frameGroupWith(WGPUBuffer uniforms) const {
    return gpu::group(device_, frame_bgl_, {
        gpu::bufferAt(0, uniforms, sizeof(FrameUniforms)),
        gpu::bufferAt(1, selection_flags_buffer_),
        gpu::bufferAt(2, hit_flags_buffer_),
        gpu::viewAt(3, shadow_view_),
        gpu::samplerAt(4, shadow_sampler_),
        gpu::bufferAt(5, object_state_buffer_),
    }, "ifcviewer-wgpu.frame_group_with");
}

void ViewportCore::encodeGBufferPass(WGPUCommandEncoder enc, bool all) {
    WGPURenderPassColorAttachment color = {};
    color.view       = gbuffer_view_;
    color.loadOp     = all ? WGPULoadOp_Clear : WGPULoadOp_Load;
    color.storeOp    = WGPUStoreOp_Store;
    color.depthSlice = WGPU_DEPTH_SLICE_UNDEFINED;
    WGPURenderPassDepthStencilAttachment depth = {};
    depth.view            = depth_view_;
    depth.depthReadOnly   = true;
    depth.stencilReadOnly = true;
    WGPURenderPassDescriptor pass_desc = {};
    pass_desc.colorAttachmentCount   = 1;
    pass_desc.colorAttachments       = &color;
    pass_desc.depthStencilAttachment = &depth;
    pass_desc.label                  = gpu::label("ifcviewer-wgpu.gbuffer_pass");
    WGPURenderPassEncoder pass = wgpuCommandEncoderBeginRenderPass(enc, &pass_desc);
    wgpuRenderPassEncoderSetPipeline(pass, gbuffer_pipeline_);
    wgpuRenderPassEncoderSetBindGroup(pass, 0, frame_bind_group_, 0, nullptr);
    for (const auto& [session_model_id, m] : models_gpu_) {
        if (!m.drawable()) continue;
        for (const auto& c : m.chunks) {
            drawChunk(pass, c, all ? 0 : c.opaque_visible_draws, c.total_visible_draws);
        }
    }
    wgpuRenderPassEncoderEnd(pass);
    wgpuRenderPassEncoderRelease(pass);
}

void ViewportCore::encodePostPasses(WGPUCommandEncoder enc, WGPUTextureView view, const Eigen::Matrix4f& vp) {
    // Camera from the view matrix, so a snapshot tile's swapped-in camera
    // is the one used. Right-handed look-at: the camera looks down -Z.
    Eigen::Matrix4f v, p;
    buildViewProj(v, p);
    const Eigen::Matrix3f R = v.block<3, 3>(0, 0);
    const Eigen::Vector3f eye = -R.transpose() * v.block<3, 1>(0, 3);
    const Eigen::Vector3f fwd = -R.row(2).transpose();

    const float dpr = std::max(1.0f, host_->dpr());
    const EdgeSettings& es = edge_settings_;
    const AoSettings&   ao = ao_settings_;
    PostUniforms u = {};
    std::memcpy(u.view_proj, vp.data(), sizeof(u.view_proj));
    const Eigen::Matrix4f inv_vp = vp.cast<double>().inverse().cast<float>();
    std::memcpy(u.inv_view_proj, inv_vp.data(), sizeof(u.inv_view_proj));
    u.eye[0] = eye.x(); u.eye[1] = eye.y(); u.eye[2] = eye.z();
    u.view_dir[0] = fwd.x(); u.view_dir[1] = fwd.y(); u.view_dir[2] = fwd.z();
    for (int i = 0; i < 3; ++i) u.edge_color[i] = srgbToLinear(es.color[i]);
    u.edge_color[3]  = std::min(std::max(es.opacity, 0.0f), 1.0f);
    u.edge_params[0] = std::max(1.0f, es.width_px * dpr);
    u.edge_params[1] = std::cos(std::min(std::max(es.crease_deg, 0.0f), 180.0f)
                                * 3.14159265f / 180.0f);
    u.edge_params[2] = 0.002f;
    // World size of one image pixel. A snapshot tile's crop scales the
    // projection by image height / tile height, so the pixel is the image's.
    {
        const float img_h = float(std::max(1, msaa_h_)) * std::max(ndc_crop_(1, 1), 1e-6f);
        const float tan_half = std::tan(camera_fov_y_deg_ * 0.5f * 3.14159265f / 180.0f);
        u.eye[3] = projection_ortho_ ? 1.0f : 0.0f;
        u.edge_params[3] = 2.0f * tan_half * (projection_ortho_ ? camera_distance_ : 1.0f) / img_h;
    }
    // An unset radius follows the view: interiors get tight contact shadows,
    // a whole site still reads at a distance.
    u.ao_params[0] = ao.radius > 0.0f ? ao.radius
                                      : std::min(std::max(camera_distance_ * 0.03f, 0.15f), 3.0f);
    u.ao_params[1] = ao.intensity;
    u.ao_params[2] = ao.bias;
    u.misc[0] = es.antialias ? float(kViewportSampleCount) : 1.0f;
    u.misc[1] = sectionCapsActive() ? float(last_frame_uniforms_.clip_count) : 0.0f;
    std::memcpy(u.planes, last_frame_uniforms_.clip_planes, sizeof(u.planes));
    wgpuQueueWriteBuffer(queue_, post_uniform_buffer_, 0, &u, sizeof(u));

    // Bind groups name per-pixel attachments that are replaced on resize, so
    // they are made per frame. The AO slot always holds the texture the pass
    // is not rendering to.
    auto makeGroup = [&](WGPUTextureView ao_view) -> WGPUBindGroup {
        return gpu::group(device_, post_bgl_, {
            gpu::bufferAt(0, post_uniform_buffer_, sizeof(PostUniforms)),
            gpu::viewAt(1, gbuffer_view_),
            gpu::viewAt(2, depth_view_),
            gpu::viewAt(4, ao_view),
            gpu::samplerAt(5, post_sampler_),
        }, "ifcviewer-wgpu.post_bind_group");
    };
    auto fullscreen = [&](WGPUTextureView target, WGPULoadOp load, WGPURenderPipeline pipeline,
                          WGPUBindGroup group, const char* label) {
        gpu::drawFullscreen(gpu::colorPass(enc, target, load, { 1.0, 1.0, 1.0, 1.0 }, label), pipeline, group);
    };

    WGPUBindGroup reads_raw     = makeGroup(ao_view_[0]);
    WGPUBindGroup reads_blurred = makeGroup(ao_view_[1]);
    if (ao.enabled) {
        fullscreen(ao_view_[0], WGPULoadOp_Clear, ao_pipeline_, reads_blurred, "ifcviewer-wgpu.ao_pass");
        fullscreen(ao_view_[1], WGPULoadOp_Clear, ao_blur_pipeline_, reads_raw, "ifcviewer-wgpu.ao_blur_pass");
        fullscreen(view, WGPULoadOp_Load, ao_composite_pipeline_, reads_blurred, "ifcviewer-wgpu.ao_composite_pass");
    }
    // Lines last, so occlusion never greys them.
    if (edges_enabled_ && es.mode == EdgeMode::Feature) {
        fullscreen(view, WGPULoadOp_Load, feature_edge_pipeline_, reads_blurred, "ifcviewer-wgpu.feature_edge_pass");
    }
    gpu::drop(reads_raw, reads_blurred);
}
