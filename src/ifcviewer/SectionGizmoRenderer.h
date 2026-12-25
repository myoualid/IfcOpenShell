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

#ifndef SECTIONGIZMORENDERER_H
#define SECTIONGIZMORENDERER_H

#include <webgpu/webgpu.h>

#include <Eigen/Dense>

#include <vector>

#include "SectionPlane.h"

// Qt-free renderer for the section-plane gizmo — a see-through square with a
// thin outline and an arrow along the normal. The square fills light blue under
// the mouse, and stays faintly filled while its plane is selected. Lifted out of
// the Qt-coupled OverlayRenderer so BOTH the desktop and web builds draw one
// identical gizmo from a single place (ViewportCore::render calls it on both).
//
// The gizmo is plane-local geometry with a fixed size on screen, so a cut can be
// grabbed from any distance, and it draws over the model, so it can be grabbed
// from any side. A stable tangent/bitangent basis comes from the plane normal.
class SectionGizmoRenderer {
public:
    SectionGizmoRenderer() = default;
    ~SectionGizmoRenderer();
    SectionGizmoRenderer(const SectionGizmoRenderer&)            = delete;
    SectionGizmoRenderer& operator=(const SectionGizmoRenderer&) = delete;

    // Create the pipeline, gizmo VBO, and per-plane uniform buffer. `color_format`
    // is the render target's format; `sample_count` the MSAA count. Returns false
    // (and leaves the renderer inert) if pipeline creation fails.
    bool init(WGPUDevice device, WGPUQueue queue,
              WGPUTextureFormat color_format, int sample_count);
    void destroy();
    bool ready() const { return pipeline_ != nullptr; }

    // Draw one gizmo per plane into an already-open render pass (the main pass).
    // `selected_index` and `hovered_index` (or -1) are drawn highlighted.
    void encode(WGPURenderPassEncoder pass, const Eigen::Matrix4f& view_proj,
                const std::vector<SectionPlane>& planes,
                int viewport_w_px, int viewport_h_px, float device_pixel_ratio,
                int selected_index = -1, int hovered_index = -1);

    // Half the side of the square, which is also the length of the arrow, in
    // logical pixels (seen face on), and in metres at `origin`: 0 when that is
    // behind the camera. `viewport_h` is in logical pixels.
    static constexpr float kHalfSizePx   = 48.0f;
    static constexpr float kArrowReachPx = 12.0f;
    static float halfSize(const Eigen::Matrix4f& view_proj, const Eigen::Vector3f& origin,
                          float viewport_h);

    // Screen-space hit tests at the logical pixel (x, y). Pure math — no GPU.
    // hitTest: index of the plane whose arrow is within `tolerance_px`, or -1.
    // The default is for a mouse; a finger needs 22, for a target of 44.
    // hitTestPlane: index of the plane whose square holds the point, or -1.
    // Nearest wins.
    static int hitTest(int x, int y, const std::vector<SectionPlane>& planes,
                       const Eigen::Matrix4f& view_proj,
                       int viewport_w_px, int viewport_h_px,
                       float tolerance_px = kArrowReachPx);
    static int hitTestPlane(int x, int y, const std::vector<SectionPlane>& planes,
                            const Eigen::Matrix4f& view_proj,
                            int viewport_w_px, int viewport_h_px);

private:
    WGPUDevice          device_         = nullptr;
    WGPUQueue           queue_          = nullptr;
    WGPURenderPipeline  pipeline_       = nullptr;  // the outline and the shaft
    WGPURenderPipeline  fill_pipeline_  = nullptr;  // the square and the arrow head
    WGPUPipelineLayout  layout_         = nullptr;
    WGPUBindGroupLayout bgl_            = nullptr;
    WGPUBindGroup       bind_group_     = nullptr;
    WGPUBuffer          vertex_buffer_  = nullptr;
    WGPUBuffer          uniform_buffer_ = nullptr;
    WGPUShaderModule    shader_         = nullptr;
    int                 line_vertices_  = 0;        // first in the buffer
    int                 fill_vertices_  = 0;        // after them
};

#endif  // SECTIONGIZMORENDERER_H
