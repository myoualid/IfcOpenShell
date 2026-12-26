/********************************************************************************
 *                                                                              *
 * This file is part of IfcOpenShell.                                           *
 *                                                                              *
 ********************************************************************************/

#include "MeasureToolHost.h"

#include "Log.h"
#include "ViewportCore.h"

MeasureToolHost::MeasureToolHost(ViewportCore& core,
                                 std::function<void()> request_frame)
    : core_(core)
    , tools_(*this, core_, std::move(request_frame)) {}

bool MeasureToolHost::init(const ViewportCore::OverlayGpuContext& gpu) {
    if (initialized_) return true;
    if (!gpu.device || !gpu.queue) return false;
    if (!overlays_.init(gpu.instance, gpu.device, gpu.queue,
                        gpu.surface_format, gpu.sample_count)) {
        Log::warn() << "[wgpu measure] OverlayRenderer init failed";
        return false;
    }
    initialized_ = true;
    return true;
}

void MeasureToolHost::destroy() {
    if (!initialized_) return;
    tools_.setMode(MeasureTools::Mode::NoTool);
    overlays_.destroy();
    initialized_ = false;
}

void MeasureToolHost::encodeOverlaysInMainPass(WGPURenderPassEncoder pass,
                                               const OverlayFrame& frame) {
    if (!initialized_) return;
    overlays_.encodeHighlightTriangles(pass, frame);
    overlays_.encodeOverlayLines(pass, frame);
    overlays_.encodeOverlayPoints(pass, frame);
}

void MeasureToolHost::encodeOverlaysPostMain(WGPUCommandEncoder enc,
                                             WGPUTextureView surface_view,
                                             const OverlayFrame& frame) {
    if (!initialized_) return;
    overlays_.encodeLabels(enc, surface_view, frame);
}

std::string MeasureToolHost::hudText() const {
    return overlays_.hudText();
}

bool MeasureToolHost::pickMeshLocalAt(int x, int y, MeshLocalPick& out) {
    return core_.pickMeshLocalAt(x, y, out);
}

bool MeasureToolHost::readbackMeshTriangles(std::uint32_t session_model_id,
                                           std::uint32_t mesh_id,
                                           MeshTriangles& out) const {
    return core_.readbackMeshTriangles(session_model_id, mesh_id, out);
}

bool MeasureToolHost::meshLocalToGlobal(std::uint32_t object_id,
                                        const float mesh_local[3],
                                        double global_out[3]) const {
    return core_.meshLocalToGlobal(object_id, mesh_local, global_out);
}

bool MeasureToolHost::raycast(const float origin[3], const float dir[3],
                              RaycastHit& out) const {
    return core_.raycast(origin, dir, out);
}

void MeasureToolHost::setOverlayLines(
    const std::vector<OverlayRenderer::LineGroup>& groups) {
    overlays_.setOverlayLines(groups);
}

void MeasureToolHost::setOverlayPoints(const std::vector<float>& world_xyz,
                                       float r, float g, float b, float a,
                                       float pixel_size,
                                       float stroke_r, float stroke_g,
                                       float stroke_b, float stroke_a,
                                       float stroke_extra) {
    overlays_.setOverlayPoints(world_xyz, r, g, b, a, pixel_size,
                               stroke_r, stroke_g, stroke_b, stroke_a,
                               stroke_extra);
}

void MeasureToolHost::setOverlayLabels(
    const std::vector<OverlayRenderer::Label>& labels) {
    overlays_.setOverlayLabels(labels);
}

void MeasureToolHost::setHudText(const std::string& text) {
    overlays_.setHudText(text);
}

void MeasureToolHost::setHighlightTriangles(const std::vector<float>& world_xyz,
                                            float r, float g, float b, float a) {
    overlays_.setHighlightTriangles(world_xyz, r, g, b, a);
}
