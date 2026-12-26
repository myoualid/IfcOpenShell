/********************************************************************************
 *                                                                              *
 * This file is part of IfcOpenShell.                                           *
 *                                                                              *
 ********************************************************************************/

#ifndef MEASURETOOLHOST_H
#define MEASURETOOLHOST_H

#include "MeasureTools.h"
#include "OverlayFrame.h"
#include "OverlayRenderer.h"

#include <functional>
#include <string>

class ViewportCore;

// Overlay + measure-tool bundle for hosts that are not ViewportWindow (web
// today; any future headless/tooling host). ViewportWindow owns its own
// OverlayRenderer and embeds MeasureTools directly — same MeasureTools
// class, same behaviour.
class MeasureToolHost final : public MeasureToolViewport {
public:
    explicit MeasureToolHost(ViewportCore& core,
                             std::function<void()> request_frame);

    bool init(const ViewportCore::OverlayGpuContext& gpu);
    void destroy();

    MeasureTools& tools() { return tools_; }
    const MeasureTools& tools() const { return tools_; }

    void encodeOverlaysInMainPass(WGPURenderPassEncoder pass,
                                  const OverlayFrame& frame);
    void encodeOverlaysPostMain(WGPUCommandEncoder enc,
                                WGPUTextureView surface_view,
                                const OverlayFrame& frame);

    // MeasureToolViewport
    bool pickMeshLocalAt(int x, int y, MeshLocalPick& out) override;
    bool readbackMeshTriangles(std::uint32_t session_model_id,
                               std::uint32_t mesh_id,
                               MeshTriangles& out) const override;
    bool meshLocalToGlobal(std::uint32_t object_id,
                           const float mesh_local[3],
                           double global_out[3]) const override;
    bool raycast(const float origin[3], const float dir[3],
                 RaycastHit& out) const override;
    void setOverlayLines(
        const std::vector<OverlayRenderer::LineGroup>& groups) override;
    void setOverlayPoints(const std::vector<float>& world_xyz,
                          float r, float g, float b, float a,
                          float pixel_size,
                          float stroke_r, float stroke_g,
                          float stroke_b, float stroke_a,
                          float stroke_extra) override;
    void setOverlayLabels(
        const std::vector<OverlayRenderer::Label>& labels) override;
    void setHudText(const std::string& text) override;
    void setHighlightTriangles(const std::vector<float>& world_xyz,
                               float r, float g, float b, float a) override;
    std::string hudText() const override;

private:
    ViewportCore&   core_;
    OverlayRenderer overlays_;
    MeasureTools    tools_;
    bool            initialized_ = false;
};

#endif  // MEASURETOOLHOST_H
