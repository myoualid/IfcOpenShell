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

#ifndef ORIENTATIONGIZMORENDERER_H
#define ORIENTATIONGIZMORENDERER_H

#include <webgpu/webgpu.h>

#include <Eigen/Dense>

#include "OverlayFrame.h"

// Qt-free orientation overlay shared by desktop + web:
//   - world-origin RGB axes at (0, 0, 0) in the main MSAA pass
//   - corner orientation widget on the resolved surface (position configurable)
enum class OrientationGizmoCorner {
    TopLeft = 0,
    TopRight = 1,
    BottomLeft = 2,
    BottomRight = 3,
};

class OrientationGizmoRenderer {
public:
    OrientationGizmoRenderer() = default;
    ~OrientationGizmoRenderer();
    OrientationGizmoRenderer(const OrientationGizmoRenderer&)            = delete;
    OrientationGizmoRenderer& operator=(const OrientationGizmoRenderer&) = delete;

    bool init(WGPUDevice device, WGPUQueue queue,
              WGPUTextureFormat surface_format, int sample_count);
    void destroy();
    bool ready() const { return world_pipeline_ != nullptr; }

    // RGB axes at the world origin, depth-tested inside the main pass.
    void encodeWorldOrigin(WGPURenderPassEncoder pass, const OverlayFrame& f);

    // Camera-orientation widget in a viewport corner (no depth test).
    void encodeCorner(WGPUCommandEncoder enc, WGPUTextureView surface_view,
                      const OverlayFrame& f);

    void setCorner(OrientationGizmoCorner corner) { corner_ = corner; }
    OrientationGizmoCorner corner() const { return corner_; }

    void setCornerVisible(bool visible) { corner_visible_ = visible; }
    bool cornerVisible() const { return corner_visible_; }

    void setWorldOriginVisible(bool visible) { world_origin_visible_ = visible; }
    bool worldOriginVisible() const { return world_origin_visible_; }

private:
    static constexpr uint32_t kUniformSlotSize = 256;

    WGPUDevice          device_              = nullptr;
    WGPUQueue           queue_               = nullptr;
    WGPUTextureFormat   surface_format_      = WGPUTextureFormat_Undefined;
    int                 sample_count_        = 1;
    WGPUShaderModule    shader_module_       = nullptr;
    WGPUBindGroupLayout bgl_                 = nullptr;
    WGPUPipelineLayout  pipeline_layout_     = nullptr;
    WGPURenderPipeline  world_pipeline_      = nullptr;
    WGPURenderPipeline  corner_pipeline_     = nullptr;
    WGPUBuffer          vertex_buffer_       = nullptr;
    WGPUBuffer          uniform_buffer_      = nullptr;
    WGPUBindGroup       bind_group_          = nullptr;
    bool                    world_origin_visible_ = true;
    bool                    corner_visible_     = true;
    OrientationGizmoCorner  corner_             = OrientationGizmoCorner::TopRight;
};

#endif  // ORIENTATIONGIZMORENDERER_H
