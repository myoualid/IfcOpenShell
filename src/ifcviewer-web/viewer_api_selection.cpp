/********************************************************************************
 *                                                                              *
 * This file is part of IfcOpenShell.                                           *
 *                                                                              *
 ********************************************************************************/

#include "viewer_app_state.h"
#include "ViewportCore.h"

#include <emscripten/emscripten.h>

#include <cstdint>
#include <vector>

namespace {

std::vector<std::uint32_t> readObjectIds(const std::uint32_t* ids, int count)
{
    std::vector<std::uint32_t> object_ids;
    if (!ids || count <= 0) {
        return object_ids;
    }
    object_ids.reserve(static_cast<size_t>(count));
    for (int i = 0; i < count; ++i) {
        if (ids[i] != 0) {
            object_ids.push_back(ids[i]);
        }
    }
    return object_ids;
}

void notifySelectionChanged(ViewportCore* core, std::uint32_t object_id)
{
    if (!core) {
        return;
    }
    if (object_id != 0) {
        core->logSelectedObjectGuidWeb(object_id);
    } else {
        EM_ASM({ if (Module.__ifcvOnSelect) Module.__ifcvOnSelect(0, "", -1); });
    }
    const std::uint32_t active_id = core->activeSelectionId();
    EM_ASM({
        if (Module._viewerPickComplete) {
            Module._viewerPickComplete($0, $1);
        }
    }, object_id, active_id);
}

}  // namespace

extern "C" EMSCRIPTEN_KEEPALIVE int viewer_active_selection()
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        return 0;
    }
    return static_cast<int>(app.core->activeSelectionId());
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_clear_selection()
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        return;
    }
    app.core->clearSelection();
    notifySelectionChanged(app.core, 0);
    viewerRequestFrame(app);
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_select_object(int object_id, int mods)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        return;
    }

    const bool add    = (mods == 1);
    const bool remove = (mods == 2);
    const std::uint32_t id = static_cast<std::uint32_t>(object_id);

    app.core->selectObject(id, add, remove);
    notifySelectionChanged(app.core, id);
    viewerRequestFrame(app);
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_select_objects(
    const std::uint32_t* ids, int count, int mods)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        return;
    }

    const bool add    = (mods == 1);
    const bool remove = (mods == 2);
    const auto object_ids = readObjectIds(ids, count);
    if (object_ids.empty() && !remove) {
        app.core->clearSelection();
        notifySelectionChanged(app.core, 0);
        viewerRequestFrame(app);
        return;
    }

    app.core->selectObjects(object_ids, add, remove);
    const std::uint32_t active_id = app.core->activeSelectionId();
    notifySelectionChanged(app.core, active_id);
    viewerRequestFrame(app);
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_hide_objects(
    const std::uint32_t* ids, int count)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        return;
    }
    app.core->hideObjects(readObjectIds(ids, count));
    viewerRequestFrame(app);
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_show_objects(
    const std::uint32_t* ids, int count)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        return;
    }
    app.core->showObjects(readObjectIds(ids, count));
    viewerRequestFrame(app);
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_isolate_objects(
    const std::uint32_t* ids, int count)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        return;
    }
    app.core->isolateObjects(readObjectIds(ids, count));
    viewerRequestFrame(app);
}
