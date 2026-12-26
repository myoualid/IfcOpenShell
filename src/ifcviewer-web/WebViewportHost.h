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

#ifndef WEBVIEWPORTHOST_H
#define WEBVIEWPORTHOST_H

// Web implementation of ViewportHost. ViewportCore owns the wgpu state
// + render path; this class adapts the embedder hooks to a browser
// canvas (surface creation via emdawnwebgpu's canvas-selector extension,
// framebuffer size from the canvas element, requestFrame via
// requestAnimationFrame, quit via emscripten_force_exit). All
// notifications fall through to the base class no-ops for now —
// future iterations route them to DOM events / a status bar.

#include "ViewportHost.h"

#include "OverlayFrame.h"

#include <string>

class MeasureToolHost;

class WebViewportHost final : public ViewportHost {
public:
    explicit WebViewportHost(std::string canvas_selector);

    void setMeasureTools(MeasureToolHost* host) { measure_host_ = host; }

    WGPUSurface createSurface(WGPUInstance instance) override;
    void  framebufferSize(int& width_px, int& height_px) const override;
    float dpr() const override;
    void  requestFrame() override;
    void  quit() override;

    void encodeOverlaysInMainPass(WGPURenderPassEncoder pass,
                                  const OverlayFrame& frame) override;
    void encodeOverlaysPostMain(WGPUCommandEncoder enc,
                                WGPUTextureView surface_view,
                                const OverlayFrame& frame) override;

    bool consumeFrameRequest();

private:
    std::string      canvas_selector_;
    MeasureToolHost* measure_host_ = nullptr;
    bool             request_frame_pending_ = true;
};

#endif  // WEBVIEWPORTHOST_H
