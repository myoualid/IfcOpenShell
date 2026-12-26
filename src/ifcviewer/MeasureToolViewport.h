/********************************************************************************
 *                                                                              *
 * This file is part of IfcOpenShell.                                           *
 *                                                                              *
 ********************************************************************************/

#ifndef MEASURETOOLVIEWPORT_H
#define MEASURETOOLVIEWPORT_H

#include "ModelGpuData.h"
#include "OverlayRenderer.h"
#include "ViewportCore.h"

#include <cstdint>
#include <string>
#include <vector>

// Minimal viewport surface the Length / Area / Volume measure tools
// need. ViewportWindow and MeasureToolHost implement this; both drive
// the same MeasureTools controller.
class MeasureToolViewport {
public:
    virtual ~MeasureToolViewport() = default;

    using MeshLocalPick = ViewportCore::MeshLocalPick;
    using MeshTriangles = ModelGpuData::MeshTriangles;
    using RaycastHit    = ViewportCore::RaycastHit;

    virtual bool pickMeshLocalAt(int x, int y, MeshLocalPick& out) = 0;
    virtual bool readbackMeshTriangles(std::uint32_t session_model_id,
                                       std::uint32_t mesh_id,
                                       MeshTriangles& out) const = 0;
    virtual bool meshLocalToGlobal(std::uint32_t object_id,
                                   const float mesh_local[3],
                                   double global_out[3]) const = 0;
    virtual bool raycast(const float origin[3], const float dir[3],
                         RaycastHit& out) const = 0;

    virtual void setOverlayLines(
        const std::vector<OverlayRenderer::LineGroup>& groups) = 0;
    virtual void setOverlayPoints(const std::vector<float>& world_xyz,
                                  float r, float g, float b, float a,
                                  float pixel_size,
                                  float stroke_r, float stroke_g,
                                  float stroke_b, float stroke_a,
                                  float stroke_extra) = 0;
    virtual void setOverlayLabels(
        const std::vector<OverlayRenderer::Label>& labels) = 0;
    virtual void setHudText(const std::string& text) = 0;
    virtual void setHighlightTriangles(const std::vector<float>& world_xyz,
                                       float r, float g, float b, float a) = 0;
    virtual std::string hudText() const = 0;
};

#endif  // MEASURETOOLVIEWPORT_H
