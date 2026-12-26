/********************************************************************************
 *                                                                              *
 * This file is part of IfcOpenShell.                                           *
 *                                                                              *
 ********************************************************************************/

#include "viewer_app_state.h"
#include "InstanceCompose.h"
#include "ViewportCore.h"

#include <emscripten/emscripten.h>

extern "C" EMSCRIPTEN_KEEPALIVE int viewer_get_instance_placement(
        int object_id, double* out16, int* out_model_id)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!out16 || !app.ready || !app.core) return 0;
    uint32_t model_id = 0;
    if (!app.core->copyInstancePlacement(uint32_t(object_id), out16, &model_id)) {
        return 0;
    }
    if (out_model_id) *out_model_id = int(model_id);
    return 1;
}

extern "C" EMSCRIPTEN_KEEPALIVE int viewer_set_instance_placement(
        int object_id, const double* in16)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!in16 || !app.ready || !app.core) return 0;
    return app.core->setInstancePlacement(uint32_t(object_id), in16) ? 1 : 0;
}

extern "C" EMSCRIPTEN_KEEPALIVE int viewer_get_instance_trs(
        int object_id,
        double* loc3,
        double* rot_deg3,
        double* scale3,
        int* out_model_id)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!loc3 || !rot_deg3 || !scale3 || !app.ready || !app.core) return 0;
    InstanceCompose::Trs trs;
    uint32_t model_id = 0;
    if (!app.core->copyInstanceTrs(uint32_t(object_id), trs, &model_id)) {
        return 0;
    }
    loc3[0] = trs.location.x();
    loc3[1] = trs.location.y();
    loc3[2] = trs.location.z();
    rot_deg3[0] = trs.rotation_deg.x();
    rot_deg3[1] = trs.rotation_deg.y();
    rot_deg3[2] = trs.rotation_deg.z();
    scale3[0] = trs.scale.x();
    scale3[1] = trs.scale.y();
    scale3[2] = trs.scale.z();
    if (out_model_id) *out_model_id = int(model_id);
    return 1;
}

extern "C" EMSCRIPTEN_KEEPALIVE int viewer_set_instance_trs(
        int object_id,
        const double* loc3,
        const double* rot_deg3,
        const double* scale3)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!loc3 || !rot_deg3 || !scale3 || !app.ready || !app.core) return 0;
    InstanceCompose::Trs trs;
    trs.location = Eigen::Vector3d(loc3[0], loc3[1], loc3[2]);
    trs.rotation_deg = Eigen::Vector3d(rot_deg3[0], rot_deg3[1], rot_deg3[2]);
    trs.scale = Eigen::Vector3d(scale3[0], scale3[1], scale3[2]);
    return app.core->setInstanceTrs(uint32_t(object_id), trs) ? 1 : 0;
}
