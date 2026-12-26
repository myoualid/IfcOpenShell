/********************************************************************************
 *                                                                              *
 * This file is part of IfcOpenShell.                                           *
 *                                                                              *
 ********************************************************************************/

#include "MeasureTools.h"

#include "Log.h"
#include "OverlayRenderer.h"
#include "ViewportCore.h"

#include <cstdio>
#include <vector>

MeasureTools::MeasureTools(MeasureToolViewport& viewport,
                           ViewportCore& core,
                           std::function<void()> request_frame)
    : viewport_(viewport)
    , core_(core)
    , request_frame_(std::move(request_frame)) {}

void MeasureTools::requestFrame() {
    if (request_frame_) request_frame_();
}

void MeasureTools::clearOverlayArtifacts() {
    viewport_.setHudText(std::string());
    viewport_.setOverlayLabels({});
    viewport_.setOverlayLines({});
    viewport_.setOverlayPoints({}, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    viewport_.setHighlightTriangles({}, 0, 0, 0, 0);
}

void MeasureTools::setMode(Mode mode) {
    if (mode_ == mode) return;
    mode_ = mode;
    if (area_tool_)   area_tool_->clear(viewport_);
    if (length_tool_) length_tool_->clear(viewport_);
    clearOverlayArtifacts();

    switch (mode_) {
    case Mode::NoTool:
        Log::info() << "[wgpu measure] tool off";
        break;
    case Mode::Volume:
        Log::info() << "[wgpu measure] volume tool — pick / marquee objects, Esc to exit";
        viewport_.setHudText("Volume: 0.0000 m³  (0 objects)");
        updateVolumeReadout();
        break;
    case Mode::Area:
        if (!area_tool_) area_tool_ = std::make_unique<AreaMeasurement>();
        Log::info() << "[wgpu measure] area tool — LMB pick coplanar patch, Alt+LMB single tri, click again to remove, Esc exits";
        viewport_.setHudText("Area: 0.0000 m²  (0 tris)");
        break;
    case Mode::Length:
        if (!length_tool_) length_tool_ = std::make_unique<LengthMeasurement>();
        Log::info() << "[wgpu measure] length tool — LMB add point, Backspace remove last, Esc exits";
        viewport_.setHudText("Length tool: click first point");
        break;
    }
    requestFrame();
}

void MeasureTools::toggleVolume() {
    setMode(mode_ == Mode::Volume ? Mode::NoTool : Mode::Volume);
}

void MeasureTools::toggleArea() {
    setMode(mode_ == Mode::Area ? Mode::NoTool : Mode::Area);
}

void MeasureTools::toggleLength() {
    setMode(mode_ == Mode::Length ? Mode::NoTool : Mode::Length);
}

void MeasureTools::onLengthPick(int x_phys, int y_phys, bool alt) {
    if (mode_ != Mode::Length || !length_tool_) return;
    length_tool_->onPick(viewport_, x_phys, y_phys, alt);
    requestFrame();
}

void MeasureTools::onAreaPick(int x_phys, int y_phys, bool alt) {
    if (mode_ != Mode::Area || !area_tool_) return;
    area_tool_->onPick(viewport_, x_phys, y_phys, alt);
    updateAreaHud();
    requestFrame();
}

void MeasureTools::onLengthBackspace() {
    if (mode_ != Mode::Length || !length_tool_) return;
    length_tool_->removeLastPoint(viewport_);
    requestFrame();
}

void MeasureTools::updateAreaHud() {
    if (mode_ != Mode::Area || !area_tool_) return;
    char buf[128];
    std::snprintf(buf, sizeof(buf), "Area: %.4f m²  (%zu tris)",
                  area_tool_->totalArea(), area_tool_->triangleCount());
    viewport_.setHudText(buf);
}

void MeasureTools::updateVolumeReadout() {
    if (mode_ != Mode::Volume) return;

    const auto& ids = core_.selectionIds();
    if (ids.empty()) {
        viewport_.setHudText(std::string());
        viewport_.setOverlayLabels({});
        return;
    }

    const std::vector<std::uint32_t> object_ids(ids.begin(), ids.end());
    const auto per_obj = core_.volumesPerObject(object_ids);

    static constexpr size_t kMaxPerObjectLabels = 200;
    const bool show_labels = per_obj.size() <= kMaxPerObjectLabels;

    double total = 0.0;
    std::vector<OverlayRenderer::Label> labels;
    if (show_labels) labels.reserve(per_obj.size());
    for (const auto& [oid, v] : per_obj) {
        total += v;
        if (!show_labels) continue;
        float mn[3], mx[3];
        if (!core_.computeObjectAabb(oid, mn, mx)) continue;
        OverlayRenderer::Label lbl;
        lbl.world_pos[0] = (mn[0] + mx[0]) * 0.5f;
        lbl.world_pos[1] = (mn[1] + mx[1]) * 0.5f;
        lbl.world_pos[2] = (mn[2] + mx[2]) * 0.5f;
        char vol_buf[48];
        std::snprintf(vol_buf, sizeof(vol_buf), "%.4f m³", v);
        lbl.text = vol_buf;
        labels.push_back(std::move(lbl));
    }

    char hud_buf[256];
    std::snprintf(hud_buf, sizeof(hud_buf),
                  "Volume: %.4f m³  (%zu object%s)",
                  total, per_obj.size(), per_obj.size() == 1 ? "" : "s");
    std::string hud = hud_buf;
    if (!show_labels) {
        char note[128];
        std::snprintf(note, sizeof(note),
                      "\n(per-object labels hidden above %zu)",
                      kMaxPerObjectLabels);
        hud += note;
    }
    viewport_.setHudText(hud);
    viewport_.setOverlayLabels(labels);
}

void MeasureTools::onSelectionChanged() {
    if (mode_ == Mode::Volume) {
        updateVolumeReadout();
        requestFrame();
    }
}

std::string MeasureTools::hudText() const {
    return viewport_.hudText();
}
