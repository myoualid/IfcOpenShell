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

#include "OrientationGizmoRenderer.h"

#include "CameraMath.h"
#include "ThickLineOverlay.h"

#include <cmath>
#include <string>

namespace {

static const std::string AXIS_WGSL = std::string(thick_line::helpersWgsl())
                                   + thick_line::axisLineVertexWgsl();

// Bonsai decorator palette — red +X, green +Y, blue +Z.
static const float kAxisVerts[] = {
     0,0,0,         1,0,0,        1.000f, 0.200f, 0.322f,  0.f,  -1.f,
     0,0,0,         1,0,0,        1.000f, 0.200f, 0.322f,  0.f,  +1.f,
     0,0,0,         1,0,0,        1.000f, 0.200f, 0.322f,  1.f,  -1.f,
     0,0,0,         1,0,0,        1.000f, 0.200f, 0.322f,  1.f,  -1.f,
     0,0,0,         1,0,0,        1.000f, 0.200f, 0.322f,  0.f,  +1.f,
     0,0,0,         1,0,0,        1.000f, 0.200f, 0.322f,  1.f,  +1.f,
     0,0,0,         0,1,0,        0.545f, 0.863f, 0.000f,  0.f,  -1.f,
     0,0,0,         0,1,0,        0.545f, 0.863f, 0.000f,  0.f,  +1.f,
     0,0,0,         0,1,0,        0.545f, 0.863f, 0.000f,  1.f,  -1.f,
     0,0,0,         0,1,0,        0.545f, 0.863f, 0.000f,  1.f,  -1.f,
     0,0,0,         0,1,0,        0.545f, 0.863f, 0.000f,  0.f,  +1.f,
     0,0,0,         0,1,0,        0.545f, 0.863f, 0.000f,  1.f,  +1.f,
     0,0,0,         0,0,1,        0.157f, 0.565f, 1.000f,  0.f,  -1.f,
     0,0,0,         0,0,1,        0.157f, 0.565f, 1.000f,  0.f,  +1.f,
     0,0,0,         0,0,1,        0.157f, 0.565f, 1.000f,  1.f,  -1.f,
     0,0,0,         0,0,1,        0.157f, 0.565f, 1.000f,  1.f,  -1.f,
     0,0,0,         0,0,1,        0.157f, 0.565f, 1.000f,  0.f,  +1.f,
     0,0,0,         0,0,1,        0.157f, 0.565f, 1.000f,  1.f,  +1.f,
};

constexpr float kWorldOriginArmM = 2.0f;

}  // namespace

OrientationGizmoRenderer::~OrientationGizmoRenderer() { destroy(); }

bool OrientationGizmoRenderer::init(WGPUDevice device, WGPUQueue queue,
                                    WGPUTextureFormat surface_format,
                                    int sample_count) {
    device_         = device;
    queue_          = queue;
    surface_format_ = surface_format;
    sample_count_   = sample_count;
    if (!device_ || !queue_) return false;

    {
        WGPUBufferDescriptor bdesc = {};
        bdesc.usage = WGPUBufferUsage_Vertex | WGPUBufferUsage_CopyDst;
        bdesc.size  = sizeof(kAxisVerts);
        bdesc.label = thick_line::svFromCStr("ifcviewer-wgpu.orientation_axis_vbo");
        vertex_buffer_ = wgpuDeviceCreateBuffer(device_, &bdesc);
        wgpuQueueWriteBuffer(queue_, vertex_buffer_, 0, kAxisVerts, sizeof(kAxisVerts));
    }
    {
        WGPUBufferDescriptor bdesc = {};
        bdesc.usage = WGPUBufferUsage_Uniform | WGPUBufferUsage_CopyDst;
        bdesc.size  = 2u * kUniformSlotSize;
        bdesc.label = thick_line::svFromCStr("ifcviewer-wgpu.orientation_axis_uniforms");
        uniform_buffer_ = wgpuDeviceCreateBuffer(device_, &bdesc);
    }
    {
        WGPUBindGroupLayoutEntry entry = {};
        entry.binding    = 0;
        entry.visibility = WGPUShaderStage_Vertex | WGPUShaderStage_Fragment;
        entry.buffer.type             = WGPUBufferBindingType_Uniform;
        entry.buffer.hasDynamicOffset = 1;
        entry.buffer.minBindingSize   = 96;
        WGPUBindGroupLayoutDescriptor bgl_desc = {};
        bgl_desc.entryCount = 1;
        bgl_desc.entries    = &entry;
        bgl_desc.label      = thick_line::svFromCStr("ifcviewer-wgpu.orientation_axis_bgl");
        bgl_ = wgpuDeviceCreateBindGroupLayout(device_, &bgl_desc);
    }
    {
        WGPUPipelineLayoutDescriptor pl_desc = {};
        pl_desc.bindGroupLayoutCount = 1;
        pl_desc.bindGroupLayouts     = &bgl_;
        pl_desc.label                = thick_line::svFromCStr("ifcviewer-wgpu.orientation_axis_pl");
        pipeline_layout_ = wgpuDeviceCreatePipelineLayout(device_, &pl_desc);
    }
    {
        WGPUBindGroupEntry entry = {};
        entry.binding = 0;
        entry.buffer  = uniform_buffer_;
        entry.offset  = 0;
        entry.size    = kUniformSlotSize;
        WGPUBindGroupDescriptor bg_desc = {};
        bg_desc.layout     = bgl_;
        bg_desc.entryCount = 1;
        bg_desc.entries    = &entry;
        bg_desc.label      = thick_line::svFromCStr("ifcviewer-wgpu.orientation_axis_bg");
        bind_group_ = wgpuDeviceCreateBindGroup(device_, &bg_desc);
    }
    {
        WGPUShaderSourceWGSL wgsl_src = {};
        wgsl_src.chain.sType = WGPUSType_ShaderSourceWGSL;
        wgsl_src.code        = thick_line::svFromCStr(AXIS_WGSL.c_str());
        WGPUShaderModuleDescriptor sm_desc = {};
        sm_desc.nextInChain = &wgsl_src.chain;
        sm_desc.label       = thick_line::svFromCStr("ifcviewer-wgpu.orientation_axis_wgsl");
        shader_module_ = wgpuDeviceCreateShaderModule(device_, &sm_desc);
    }

    WGPUVertexAttribute attribs[5] = {};
    WGPUVertexBufferLayout vbl = thick_line::vertexLayout(attribs);

    WGPUBlendState blend = {};
    blend.color.srcFactor = WGPUBlendFactor_SrcAlpha;
    blend.color.dstFactor = WGPUBlendFactor_OneMinusSrcAlpha;
    blend.color.operation = WGPUBlendOperation_Add;
    blend.alpha.srcFactor = WGPUBlendFactor_One;
    blend.alpha.dstFactor = WGPUBlendFactor_OneMinusSrcAlpha;
    blend.alpha.operation = WGPUBlendOperation_Add;

    {
        WGPUColorTargetState ct = {};
        ct.format    = surface_format_;
        ct.blend     = &blend;
        ct.writeMask = WGPUColorWriteMask_All;

        WGPUFragmentState frag = {};
        frag.module      = shader_module_;
        frag.entryPoint  = thick_line::svFromCStr("fs_main");
        frag.targetCount = 1;
        frag.targets     = &ct;

        WGPUDepthStencilState depth = {};
        depth.format               = WGPUTextureFormat_Depth32Float;
        depth.depthWriteEnabled    = WGPUOptionalBool_False;
        depth.depthCompare         = WGPUCompareFunction_LessEqual;
        depth.stencilFront.compare = WGPUCompareFunction_Always;
        depth.stencilBack.compare  = WGPUCompareFunction_Always;

        WGPURenderPipelineDescriptor rp_desc = {};
        rp_desc.layout              = pipeline_layout_;
        rp_desc.label               = thick_line::svFromCStr("ifcviewer-wgpu.orientation_world_pipeline");
        rp_desc.vertex.module       = shader_module_;
        rp_desc.vertex.entryPoint   = thick_line::svFromCStr("vs_main");
        rp_desc.vertex.bufferCount  = 1;
        rp_desc.vertex.buffers      = &vbl;
        rp_desc.fragment            = &frag;
        rp_desc.depthStencil        = &depth;
        rp_desc.primitive.topology  = WGPUPrimitiveTopology_TriangleList;
        rp_desc.primitive.cullMode  = WGPUCullMode_None;
        rp_desc.multisample.count   = uint32_t(sample_count_);
        rp_desc.multisample.mask    = 0xFFFFFFFFu;
        world_pipeline_ = wgpuDeviceCreateRenderPipeline(device_, &rp_desc);
    }
    {
        WGPUColorTargetState ct = {};
        ct.format    = surface_format_;
        ct.blend     = &blend;
        ct.writeMask = WGPUColorWriteMask_All;

        WGPUFragmentState frag = {};
        frag.module      = shader_module_;
        frag.entryPoint  = thick_line::svFromCStr("fs_main");
        frag.targetCount = 1;
        frag.targets     = &ct;

        WGPURenderPipelineDescriptor rp_desc = {};
        rp_desc.layout              = pipeline_layout_;
        rp_desc.label               = thick_line::svFromCStr("ifcviewer-wgpu.orientation_corner_pipeline");
        rp_desc.vertex.module       = shader_module_;
        rp_desc.vertex.entryPoint   = thick_line::svFromCStr("vs_main");
        rp_desc.vertex.bufferCount  = 1;
        rp_desc.vertex.buffers      = &vbl;
        rp_desc.fragment            = &frag;
        rp_desc.primitive.topology  = WGPUPrimitiveTopology_TriangleList;
        rp_desc.primitive.cullMode  = WGPUCullMode_None;
        rp_desc.multisample.count   = 1;
        rp_desc.multisample.mask    = 0xFFFFFFFFu;
        corner_pipeline_ = wgpuDeviceCreateRenderPipeline(device_, &rp_desc);
    }

    return world_pipeline_ && corner_pipeline_;
}

void OrientationGizmoRenderer::destroy() {
    if (bind_group_)       { wgpuBindGroupRelease(bind_group_);       bind_group_ = nullptr; }
    if (corner_pipeline_)  { wgpuRenderPipelineRelease(corner_pipeline_); corner_pipeline_ = nullptr; }
    if (world_pipeline_)   { wgpuRenderPipelineRelease(world_pipeline_);  world_pipeline_ = nullptr; }
    if (shader_module_)    { wgpuShaderModuleRelease(shader_module_);  shader_module_ = nullptr; }
    if (pipeline_layout_)  { wgpuPipelineLayoutRelease(pipeline_layout_); pipeline_layout_ = nullptr; }
    if (bgl_)              { wgpuBindGroupLayoutRelease(bgl_);        bgl_ = nullptr; }
    if (uniform_buffer_)   { wgpuBufferRelease(uniform_buffer_);      uniform_buffer_ = nullptr; }
    if (vertex_buffer_)    { wgpuBufferRelease(vertex_buffer_);       vertex_buffer_ = nullptr; }
    device_ = nullptr;
    queue_  = nullptr;
}

void OrientationGizmoRenderer::encodeWorldOrigin(WGPURenderPassEncoder pass,
                                                 const OverlayFrame& f) {
    if (!world_origin_visible_ || !world_pipeline_ || f.viewport_h_px <= 0) return;

    const float dpr    = float(f.device_pixel_ratio);
    const float line_w = 2.5f * dpr;
    const float vw     = float(f.viewport_w_px);
    const float vh     = float(f.viewport_h_px);

    uint8_t slot[256];
    thick_line::packAxisUniform(slot, f.view_proj, Eigen::Vector3f::Zero(),
                                kWorldOriginArmM, 1.0f, line_w, vw, vh);
    wgpuQueueWriteBuffer(queue_, uniform_buffer_, 0, slot, sizeof(slot));

    wgpuRenderPassEncoderSetPipeline(pass, world_pipeline_);
    wgpuRenderPassEncoderSetVertexBuffer(pass, 0, vertex_buffer_, 0, WGPU_WHOLE_SIZE);
    const uint32_t world_slot = 0u;
    wgpuRenderPassEncoderSetBindGroup(pass, 0, bind_group_, 1, &world_slot);
    wgpuRenderPassEncoderDraw(pass, 18, 1, 0, 0);
}

void OrientationGizmoRenderer::encodeCorner(WGPUCommandEncoder enc,
                                            WGPUTextureView surface_view,
                                            const OverlayFrame& f) {
    if (!corner_visible_ || !corner_pipeline_ || !surface_view) return;

    const int dpr = std::max(1, f.device_pixel_ratio);
    const uint32_t gizmo_size = uint32_t(110 * dpr);
    const uint32_t margin     = uint32_t(10 * dpr);
    if (gizmo_size == 0 || f.viewport_w_px <= 0 || f.viewport_h_px <= 0) return;

    const uint32_t fb_w = uint32_t(f.viewport_w_px);
    const uint32_t fb_h = uint32_t(f.viewport_h_px);
    if (gizmo_size + margin > fb_w || gizmo_size + margin > fb_h) return;

    uint32_t x = margin;
    uint32_t y = margin;
    switch (corner_) {
    case OrientationGizmoCorner::TopLeft:
        break;
    case OrientationGizmoCorner::TopRight:
        x = fb_w - margin - gizmo_size;
        break;
    case OrientationGizmoCorner::BottomLeft:
        y = fb_h - margin - gizmo_size;
        break;
    case OrientationGizmoCorner::BottomRight:
        x = fb_w - margin - gizmo_size;
        y = fb_h - margin - gizmo_size;
        break;
    }

    const float yaw_rad   = f.camera_yaw_deg * kPiF / 180.0f;
    const float pitch_rad = f.camera_pitch_deg * kPiF / 180.0f;
    const Eigen::Vector3f eye_dir(std::cos(pitch_rad) * std::cos(yaw_rad),
                                  std::cos(pitch_rad) * std::sin(yaw_rad),
                                  std::sin(pitch_rad));
    const Eigen::Vector3f world_up = (std::abs(f.camera_pitch_deg) >= 89.0f)
                                 ? Eigen::Vector3f(0.0f, 1.0f, 0.0f)
                                 : Eigen::Vector3f(0.0f, 0.0f, 1.0f);
    const Eigen::Matrix4f gv = lookAtRH(eye_dir * 3.0f, Eigen::Vector3f::Zero(), world_up);
    const Eigen::Matrix4f gp = orthoGL(-1.4f, 1.4f, -1.4f, 1.4f, 0.1f, 10.0f);
    Eigen::Matrix4f z_remap = Eigen::Matrix4f::Identity();
    z_remap(2, 2) = 0.5f;
    z_remap(2, 3) = 0.5f;
    const Eigen::Matrix4f mvp = z_remap * gp * gv;

    uint8_t slot[256];
    const float line_w = 2.5f * float(dpr);
    thick_line::packAxisUniform(slot, mvp, Eigen::Vector3f::Zero(), 1.0f, 1.0f, line_w,
                                float(gizmo_size), float(gizmo_size));
    const uint32_t slot_offset = kUniformSlotSize;
    wgpuQueueWriteBuffer(queue_, uniform_buffer_, slot_offset, slot, sizeof(slot));

    WGPURenderPassColorAttachment color = {};
    color.view       = surface_view;
    color.loadOp     = WGPULoadOp_Load;
    color.storeOp    = WGPUStoreOp_Store;
    color.depthSlice = WGPU_DEPTH_SLICE_UNDEFINED;

    WGPURenderPassDescriptor pass_desc = {};
    pass_desc.colorAttachmentCount = 1;
    pass_desc.colorAttachments     = &color;
    pass_desc.label                = thick_line::svFromCStr("ifcviewer-wgpu.orientation_corner_pass");

    WGPURenderPassEncoder pass = wgpuCommandEncoderBeginRenderPass(enc, &pass_desc);
    wgpuRenderPassEncoderSetPipeline(pass, corner_pipeline_);
    wgpuRenderPassEncoderSetVertexBuffer(pass, 0, vertex_buffer_, 0, WGPU_WHOLE_SIZE);
    wgpuRenderPassEncoderSetBindGroup(pass, 0, bind_group_, 1, &slot_offset);
    wgpuRenderPassEncoderSetViewport(pass, float(x), float(y), float(gizmo_size), float(gizmo_size),
                                     0.0f, 1.0f);
    wgpuRenderPassEncoderDraw(pass, 18, 1, 0, 0);
    wgpuRenderPassEncoderEnd(pass);
    wgpuRenderPassEncoderRelease(pass);
}
