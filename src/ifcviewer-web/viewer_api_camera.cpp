/********************************************************************************
 *                                                                              *
 * This file is part of IfcOpenShell.                                           *
 *                                                                              *
 ********************************************************************************/

#include "viewer_app_state.h"
#include "ViewportCore.h"

#include <emscripten/emscripten.h>

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_get_camera_target(float* out)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!out || !app.ready || !app.core) {
        return;
    }
    const ViewportCore::CameraState cam = app.core->cameraState();
    out[0] = cam.target.x();
    out[1] = cam.target.y();
    out[2] = cam.target.z();
}

// Writes 8 floats: target(3), distance, yaw, pitch, viewportW, viewportH.
// viewportW/H match the device-pixel framebuffer (AppState::last_w/last_h).
extern "C" EMSCRIPTEN_KEEPALIVE void viewer_get_camera_state(float* out)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!out || !app.ready || !app.core) {
        return;
    }
    const ViewportCore::CameraState cam = app.core->cameraState();
    out[0] = cam.target.x();
    out[1] = cam.target.y();
    out[2] = cam.target.z();
    out[3] = cam.distance;
    out[4] = cam.yaw;
    out[5] = cam.pitch;
    out[6] = float(app.viewport_w > 0 ? app.viewport_w : 1);
    out[7] = float(app.viewport_h > 0 ? app.viewport_h : 1);
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_set_camera(
        float tx, float ty, float tz,
        float distance, float yaw_deg, float pitch_deg)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        return;
    }
    app.core->setCamera(tx, ty, tz, distance, yaw_deg, pitch_deg);
    viewerRequestFrame(app);
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_orbit(float dx, float dy)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        return;
    }
    app.core->orbitBy(dx, dy);
    viewerRequestFrame(app);
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_pan(float dx, float dy, float viewport_h)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        return;
    }
    app.core->panBy(dx, dy, int(viewport_h));
    viewerRequestFrame(app);
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_zoom(float notches)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        return;
    }
    app.core->dollyBy(notches);
    viewerRequestFrame(app);
}
