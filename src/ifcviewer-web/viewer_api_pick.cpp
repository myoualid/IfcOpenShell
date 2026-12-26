/********************************************************************************
 *                                                                              *
 * This file is part of IfcOpenShell.                                           *
 *                                                                              *
 ********************************************************************************/

#include "viewer_app_state.h"
#include "ViewportCore.h"

#include <emscripten/emscripten.h>

extern "C" EMSCRIPTEN_KEEPALIVE int viewer_pick_supported()
{
    const ViewerAppAccess app = viewerAppAccess();
    return app.ready ? 1 : 0;
}

extern "C" EMSCRIPTEN_KEEPALIVE int viewer_pick_at(int x_pixels, int y_pixels)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        return 0;
    }
    return static_cast<int>(app.core->pickObjectAt(x_pixels, y_pixels, nullptr));
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_apply_pick_async(int x_pixels, int y_pixels, int mods)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        return;
    }

    const bool add    = (mods == 1);
    const bool remove = (mods == 2);

    app.core->pickObjectAtAsync(x_pixels, y_pixels,
        [core = app.core, add, remove](std::uint32_t object_id) {
            core->applyPickToSelection(object_id, add, remove);

            if (object_id != 0) {
                core->logSelectedObjectGuidWeb(object_id);
            } else if (!add && !remove) {
                EM_ASM({ if (Module.__ifcvOnSelect) Module.__ifcvOnSelect(0, "", -1); });
            }

            const std::uint32_t active_id = core->activeSelectionId();
            EM_ASM({
                if (Module._viewerPickComplete) {
                    Module._viewerPickComplete($0, $1);
                }
            }, object_id, active_id);

            viewerRequestFrame(viewerAppAccess());
        });
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_pick_surface_async(int x_pixels, int y_pixels)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        EM_ASM({
            if (Module._viewerSurfacePickComplete) {
                Module._viewerSurfacePickComplete(0, 0, 0, 0, 0, 0, 1);
            }
        });
        return;
    }

    app.core->pickSurfaceAtAsync(x_pixels, y_pixels,
        [](ViewportCore::SurfaceHit hit) {
            if (!hit.found) {
                EM_ASM({
                    if (Module._viewerSurfacePickComplete) {
                        Module._viewerSurfacePickComplete(0, 0, 0, 0, 0, 0, 1);
                    }
                });
                return;
            }

            EM_ASM({
                if (Module._viewerSurfacePickComplete) {
                    Module._viewerSurfacePickComplete(
                        1, $0, $1, $2, $3, $4, $5);
                }
            },
                hit.world_pos.x(), hit.world_pos.y(), hit.world_pos.z(),
                hit.world_normal.x(), hit.world_normal.y(), hit.world_normal.z());
        });
}
