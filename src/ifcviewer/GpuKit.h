// This file was generated with the assistance of an AI coding tool.
//
// Small helpers for the WebGPU C API that the render passes share: labels,
// WGSL modules, buffers, samplers, textures with their views, bind groups,
// render passes, pipelines and releases. Each helper fills one descriptor;
// nothing is cached.
#pragma once

#include <webgpu/webgpu.h>

#include <cstdint>
#include <cstring>
#include <initializer_list>
#include <vector>

namespace ifcviewer::gpu {

inline WGPUStringView label(const char* s) { return WGPUStringView{ s, s ? std::strlen(s) : 0 }; }

inline WGPUShaderModule wgslModule(WGPUDevice device, const char* code, const char* name) {
    WGPUShaderSourceWGSL src = {};
    src.chain.sType = WGPUSType_ShaderSourceWGSL;
    src.code        = label(code);
    WGPUShaderModuleDescriptor d = {};
    d.nextInChain = &src.chain;
    d.label       = label(name);
    return wgpuDeviceCreateShaderModule(device, &d);
}

// Release a handle if set, and clear it.
#define IFCV_GPU_DROP(T)                                                   \
    inline void drop(WGPU##T& h) { if (h) { wgpu##T##Release(h); h = nullptr; } }
IFCV_GPU_DROP(Buffer)
IFCV_GPU_DROP(Texture)
IFCV_GPU_DROP(TextureView)
IFCV_GPU_DROP(Sampler)
IFCV_GPU_DROP(BindGroup)
IFCV_GPU_DROP(BindGroupLayout)
IFCV_GPU_DROP(PipelineLayout)
IFCV_GPU_DROP(RenderPipeline)
IFCV_GPU_DROP(ComputePipeline)
IFCV_GPU_DROP(ShaderModule)
#undef IFCV_GPU_DROP
template <class... H> void drop(H&... h) { (drop(h), ...); }

// A 2D texture and its default view.
inline void makeTexture(WGPUDevice device, std::uint32_t w, std::uint32_t h, WGPUTextureFormat format,
                        WGPUTextureUsage usage, std::uint32_t samples, const char* name,
                        WGPUTexture& tex, WGPUTextureView& view) {
    WGPUTextureDescriptor d = {};
    d.usage         = usage;
    d.dimension     = WGPUTextureDimension_2D;
    d.size          = { w, h, 1 };
    d.format        = format;
    d.mipLevelCount = 1;
    d.sampleCount   = samples;
    d.label         = label(name);
    tex  = wgpuDeviceCreateTexture(device, &d);
    view = tex ? wgpuTextureCreateView(tex, nullptr) : nullptr;
}

inline WGPUBuffer buffer(WGPUDevice device, std::uint64_t size, WGPUBufferUsage usage, const char* name) {
    WGPUBufferDescriptor d = {};
    d.size  = size;
    d.usage = usage;
    d.label = label(name);
    return wgpuDeviceCreateBuffer(device, &d);
}

// Bilinear, clamped to the edge, one mip level read.
inline WGPUSampler sampler(WGPUDevice device, float lod_max, WGPUCompareFunction compare, const char* name) {
    WGPUSamplerDescriptor d = {};
    d.addressModeU  = WGPUAddressMode_ClampToEdge;
    d.addressModeV  = WGPUAddressMode_ClampToEdge;
    d.addressModeW  = WGPUAddressMode_ClampToEdge;
    d.magFilter     = WGPUFilterMode_Linear;
    d.minFilter     = WGPUFilterMode_Linear;
    d.mipmapFilter  = WGPUMipmapFilterMode_Nearest;
    d.lodMinClamp   = 0.0f;
    d.lodMaxClamp   = lod_max;
    d.compare       = compare;
    d.maxAnisotropy = 1;
    d.label         = label(name);
    return wgpuDeviceCreateSampler(device, &d);
}

// Bind group layout entries, all 2D, and the layout made of them.
inline WGPUBindGroupLayoutEntry bufferSlot(std::uint32_t binding, WGPUShaderStage visibility,
                                           WGPUBufferBindingType type, std::uint64_t min_size = 0) {
    WGPUBindGroupLayoutEntry e = {};
    e.binding               = binding;
    e.visibility            = visibility;
    e.buffer.type           = type;
    e.buffer.minBindingSize = min_size;
    return e;
}
inline WGPUBindGroupLayoutEntry textureSlot(std::uint32_t binding, WGPUTextureSampleType type,
                                            bool multisampled = false) {
    WGPUBindGroupLayoutEntry e = {};
    e.binding               = binding;
    e.visibility            = WGPUShaderStage_Fragment;
    e.texture.sampleType    = type;
    e.texture.viewDimension = WGPUTextureViewDimension_2D;
    e.texture.multisampled  = multisampled;
    return e;
}
inline WGPUBindGroupLayoutEntry samplerSlot(std::uint32_t binding, WGPUSamplerBindingType type) {
    WGPUBindGroupLayoutEntry e = {};
    e.binding      = binding;
    e.visibility   = WGPUShaderStage_Fragment;
    e.sampler.type = type;
    return e;
}
inline WGPUBindGroupLayout groupLayout(WGPUDevice device, std::initializer_list<WGPUBindGroupLayoutEntry> entries,
                                       const char* name) {
    std::vector<WGPUBindGroupLayoutEntry> e(entries);
    WGPUBindGroupLayoutDescriptor d = {};
    d.entryCount = e.size();
    d.entries    = e.data();
    d.label      = label(name);
    return wgpuDeviceCreateBindGroupLayout(device, &d);
}

// Bind group entries and the group made of them.
inline WGPUBindGroupEntry bufferAt(std::uint32_t binding, WGPUBuffer b, std::uint64_t size = WGPU_WHOLE_SIZE,
                                   std::uint64_t offset = 0) {
    WGPUBindGroupEntry e = {};
    e.binding = binding;
    e.buffer  = b;
    e.offset  = offset;
    e.size    = size;
    return e;
}
inline WGPUBindGroupEntry viewAt(std::uint32_t binding, WGPUTextureView v) {
    WGPUBindGroupEntry e = {};
    e.binding     = binding;
    e.textureView = v;
    return e;
}
inline WGPUBindGroupEntry samplerAt(std::uint32_t binding, WGPUSampler s) {
    WGPUBindGroupEntry e = {};
    e.binding = binding;
    e.sampler = s;
    return e;
}
inline WGPUBindGroup group(WGPUDevice device, WGPUBindGroupLayout layout,
                           std::initializer_list<WGPUBindGroupEntry> entries, const char* name) {
    std::vector<WGPUBindGroupEntry> e(entries);
    WGPUBindGroupDescriptor d = {};
    d.layout     = layout;
    d.entryCount = e.size();
    d.entries    = e.data();
    d.label      = label(name);
    return wgpuDeviceCreateBindGroup(device, &d);
}

// Bindings 0..n-1, each a 2D texture seen by the fragment stage.
inline WGPUBindGroupLayout textureLayout(WGPUDevice device, int n, WGPUTextureSampleType type,
                                         const char* name) {
    std::vector<WGPUBindGroupLayoutEntry> e(std::size_t(n), WGPUBindGroupLayoutEntry{});
    for (int i = 0; i < n; ++i) {
        e[i].binding               = std::uint32_t(i);
        e[i].visibility            = WGPUShaderStage_Fragment;
        e[i].texture.sampleType    = type;
        e[i].texture.viewDimension = WGPUTextureViewDimension_2D;
    }
    WGPUBindGroupLayoutDescriptor d = {};
    d.entryCount = e.size();
    d.entries    = e.data();
    d.label      = label(name);
    return wgpuDeviceCreateBindGroupLayout(device, &d);
}

// Bindings 0..n-1 set to these views.
inline WGPUBindGroup viewGroup(WGPUDevice device, WGPUBindGroupLayout layout,
                               std::initializer_list<WGPUTextureView> views, const char* name) {
    std::vector<WGPUBindGroupEntry> e;
    for (WGPUTextureView v : views) {
        WGPUBindGroupEntry b = {};
        b.binding     = std::uint32_t(e.size());
        b.textureView = v;
        e.push_back(b);
    }
    WGPUBindGroupDescriptor d = {};
    d.layout     = layout;
    d.entryCount = e.size();
    d.entries    = e.data();
    d.label      = label(name);
    return wgpuDeviceCreateBindGroup(device, &d);
}

inline WGPUPipelineLayout pipelineLayout(WGPUDevice device, std::initializer_list<WGPUBindGroupLayout> groups,
                                         const char* name) {
    std::vector<WGPUBindGroupLayout> g(groups);
    WGPUPipelineLayoutDescriptor d = {};
    d.bindGroupLayoutCount = g.size();
    d.bindGroupLayouts     = g.data();
    d.label                = label(name);
    return wgpuDeviceCreatePipelineLayout(device, &d);
}

// A render pass with one colour attachment and no depth.
inline WGPURenderPassEncoder colorPass(WGPUCommandEncoder enc, WGPUTextureView view, WGPULoadOp load,
                                       WGPUColor clear, const char* name) {
    WGPURenderPassColorAttachment c = {};
    c.view       = view;
    c.loadOp     = load;
    c.storeOp    = WGPUStoreOp_Store;
    c.clearValue = clear;
    c.depthSlice = WGPU_DEPTH_SLICE_UNDEFINED;
    WGPURenderPassDescriptor d = {};
    d.colorAttachmentCount = 1;
    d.colorAttachments     = &c;
    d.label                = label(name);
    return wgpuCommandEncoderBeginRenderPass(enc, &d);
}

// One full-screen triangle with group 0 bound; ends and releases the pass.
inline void drawFullscreen(WGPURenderPassEncoder pass, WGPURenderPipeline pipeline, WGPUBindGroup group) {
    wgpuRenderPassEncoderSetPipeline(pass, pipeline);
    wgpuRenderPassEncoderSetBindGroup(pass, 0, group, 0, nullptr);
    wgpuRenderPassEncoderDraw(pass, 3, 1, 0, 0);
    wgpuRenderPassEncoderEnd(pass);
    wgpuRenderPassEncoderRelease(pass);
}

// Blend states the passes use.
inline WGPUBlendState blend(WGPUBlendFactor src, WGPUBlendFactor dst,
                            WGPUBlendFactor src_a, WGPUBlendFactor dst_a) {
    WGPUBlendState b = {};
    b.color = { WGPUBlendOperation_Add, src, dst };
    b.alpha = { WGPUBlendOperation_Add, src_a, dst_a };
    return b;
}
inline WGPUBlendState blend(WGPUBlendFactor src, WGPUBlendFactor dst) { return blend(src, dst, src, dst); }

// A render pipeline: one module for both stages unless fs_module is set.
// No fragment entry point gives a pipeline with no fragment stage.
struct Pipeline {
    struct Target {
        WGPUTextureFormat format;
        const WGPUBlendState* blend = nullptr;
        WGPUColorWriteMask mask = WGPUColorWriteMask_All;
    };
    WGPUPipelineLayout layout = nullptr;
    WGPUShaderModule module = nullptr;
    WGPUShaderModule fs_module = nullptr;
    const char* vs = "vs_main";
    const char* fs = "fs_main";
    std::vector<WGPUConstantEntry> fs_constants;
    std::vector<Target> targets;
    WGPUTextureFormat depth_format = WGPUTextureFormat_Undefined;
    bool depth_write = false;
    WGPUCompareFunction depth_compare = WGPUCompareFunction_Always;
    float depth_bias_slope = 0.0f;
    std::uint32_t samples = 1;
    WGPUPrimitiveTopology topology = WGPUPrimitiveTopology_TriangleList;
    WGPUCullMode cull = WGPUCullMode_None;
    std::vector<WGPUVertexBufferLayout> buffers;

    WGPURenderPipeline build(WGPUDevice device, const char* name) const {
        std::vector<WGPUColorTargetState> ct(targets.size(), WGPUColorTargetState{});
        for (std::size_t i = 0; i < targets.size(); ++i) {
            ct[i].format    = targets[i].format;
            ct[i].blend     = targets[i].blend;
            ct[i].writeMask = targets[i].mask;
        }
        WGPUFragmentState frag = {};
        frag.module      = fs_module ? fs_module : module;
        frag.entryPoint  = label(fs);
        frag.constantCount = fs_constants.size();
        frag.constants   = fs_constants.data();
        frag.targetCount = ct.size();
        frag.targets     = ct.data();
        WGPUDepthStencilState depth = {};
        depth.format               = depth_format;
        depth.depthWriteEnabled    = depth_write ? WGPUOptionalBool_True : WGPUOptionalBool_False;
        depth.depthCompare         = depth_compare;
        depth.depthBiasSlopeScale  = depth_bias_slope;
        depth.stencilFront.compare = WGPUCompareFunction_Always;
        depth.stencilBack.compare  = WGPUCompareFunction_Always;
        WGPURenderPipelineDescriptor d = {};
        d.layout              = layout;
        d.label               = label(name);
        d.vertex.module       = module;
        d.vertex.entryPoint   = label(vs);
        d.vertex.bufferCount  = buffers.size();
        d.vertex.buffers      = buffers.data();
        d.fragment            = fs ? &frag : nullptr;
        d.depthStencil        = depth_format != WGPUTextureFormat_Undefined ? &depth : nullptr;
        d.primitive.topology  = topology;
        d.primitive.cullMode  = cull;
        d.multisample.count   = samples;
        d.multisample.mask    = 0xFFFFFFFFu;
        return wgpuDeviceCreateRenderPipeline(device, &d);
    }
};

} // namespace ifcviewer::gpu
