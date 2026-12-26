/********************************************************************************
 *                                                                              *
 * This file is part of IfcOpenShell.                                           *
 *                                                                              *
 ********************************************************************************/

#ifndef MEASURETOOLS_H
#define MEASURETOOLS_H

#include "AreaMeasurement.h"
#include "LengthMeasurement.h"
#include "MeasureToolViewport.h"

#include <cstdint>
#include <functional>
#include <memory>
#include <string>

class ViewportCore;

// Canonical measure-tool controller shared by ViewportWindow (desktop) and
// MeasureToolHost (web). One code path for Length / Area / Volume — no
// platform-specific forks.
class MeasureTools {
public:
    // Same ordering everywhere: desktop ViewportWindow::ToolMode, WASM exports,
    // and bonsai-web MEASURE_TOOL_MODE.
    enum class Mode : std::uint8_t {
        NoTool = 0,
        Volume = 1,
        Area   = 2,
        Length = 3,
    };

    MeasureTools(MeasureToolViewport& viewport,
                 ViewportCore& core,
                 std::function<void()> request_frame);

    void setMode(Mode mode);
    Mode mode() const { return mode_; }

    void toggleVolume();
    void toggleArea();
    void toggleLength();

    void onLengthPick(int x_phys, int y_phys, bool alt);
    void onAreaPick(int x_phys, int y_phys, bool alt);
    void onLengthBackspace();
    void onSelectionChanged();

    std::string hudText() const;

private:
    void clearOverlayArtifacts();
    void updateAreaHud();
    void updateVolumeReadout();
    void requestFrame();

    MeasureToolViewport&       viewport_;
    ViewportCore&              core_;
    std::function<void()>      request_frame_;
    std::unique_ptr<LengthMeasurement> length_tool_;
    std::unique_ptr<AreaMeasurement>   area_tool_;
    Mode mode_ = Mode::NoTool;
};

#endif  // MEASURETOOLS_H
