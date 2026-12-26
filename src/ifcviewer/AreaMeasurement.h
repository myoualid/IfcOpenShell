/********************************************************************************
 *                                                                              *
 * This file is part of IfcOpenShell.                                           *
 *                                                                              *
 ********************************************************************************/

#ifndef WGPUAREAMEASUREMENT_H
#define WGPUAREAMEASUREMENT_H

#include "MeasureToolViewport.h"

#include <cstddef>
#include <cstdint>
#include <unordered_map>
#include <vector>

class AreaMeasurement {
public:
    AreaMeasurement();

    void onPick(MeasureToolViewport& vp, int x_phys, int y_phys, bool alt);
    void clear(MeasureToolViewport& vp);

    double totalArea() const { return total_area_m2_; }
    size_t triangleCount() const { return selected_.size(); }

private:
    struct MeshAdj {
        std::vector<float>    tri_normals;
        std::vector<float>    tri_areas;
        std::unordered_map<uint64_t, std::vector<uint32_t>> edges;
    };
    MeshAdj* meshAdj(MeasureToolViewport& vp,
                     uint32_t session_model_id, uint32_t mesh_id);

    struct SelectedTri {
        uint32_t session_model_id;
        uint32_t mesh_id;
        uint32_t tri;
        float    composed_transform[16];
    };

    static uint64_t triKey(uint32_t object_id, uint32_t tri) {
        return (uint64_t(object_id) << 32) | uint64_t(tri);
    }

    void rebuildHighlightAndLabels(MeasureToolViewport& vp);

    std::unordered_map<uint64_t, MeshAdj>     mesh_cache_;
    std::unordered_map<uint64_t, SelectedTri> selected_;
    double                                    total_area_m2_ = 0.0;
};

#endif  // WGPUAREAMEASUREMENT_H
