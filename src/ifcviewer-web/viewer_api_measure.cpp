/********************************************************************************
 *                                                                              *
 * This file is part of IfcOpenShell.                                           *
 *                                                                              *
 ********************************************************************************/

#include "viewer_app_state.h"
#include "MeasureToolHost.h"
#include "MeasureTools.h"
#include "ViewportCore.h"

#include <emscripten/emscripten.h>

#include <algorithm>
#include <cstdint>
#include <cstring>
#include <vector>

namespace {
void notifyMeasureUiChanged() {
    EM_ASM({
        if (Module.__ifcvOnMeasureModeChanged) {
            var fn = Module.__ifcvOnMeasureModeChanged;
            setTimeout(function() { fn(); }, 0);
        }
    });
}
}  // namespace

extern "C" EMSCRIPTEN_KEEPALIVE int viewer_selection_count()
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        return 0;
    }
    return static_cast<int>(app.core->selectionCount());
}

extern "C" EMSCRIPTEN_KEEPALIVE int viewer_copy_selection_ids(std::uint32_t* out, int max_count)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core || !out || max_count <= 0) {
        return 0;
    }

    const auto& ids = app.core->selectionIds();
    int written = 0;
    for (std::uint32_t id : ids) {
        if (written >= max_count) {
            break;
        }
        out[written++] = id;
    }
    return written;
}

extern "C" EMSCRIPTEN_KEEPALIVE double viewer_volume_of_objects(
    const std::uint32_t* ids, int count)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core || !ids || count <= 0) {
        return 0.0;
    }

    std::vector<std::uint32_t> object_ids;
    object_ids.reserve(static_cast<size_t>(count));
    for (int i = 0; i < count; ++i) {
        if (ids[i] != 0) {
            object_ids.push_back(ids[i]);
        }
    }
    return app.core->volumeOfObjects(object_ids);
}

extern "C" EMSCRIPTEN_KEEPALIVE double viewer_volume_of_selection()
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.core) {
        return 0.0;
    }

    const auto& ids = app.core->selectionIds();
    if (ids.empty()) {
        return 0.0;
    }

    std::vector<std::uint32_t> object_ids(ids.begin(), ids.end());
    return app.core->volumeOfObjects(object_ids);
}

// MeasureToolMode: 0 off, 1 volume, 2 area, 3 length — same as MeasureTools::Mode.
extern "C" EMSCRIPTEN_KEEPALIVE void viewer_set_measure_tool_mode(int mode)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.measure) {
        return;
    }
    const auto m = static_cast<MeasureTools::Mode>(
        std::clamp(mode, 0, int(MeasureTools::Mode::Length)));
    app.measure->tools().setMode(m);
    notifyMeasureUiChanged();
}

extern "C" EMSCRIPTEN_KEEPALIVE int viewer_measure_tool_mode()
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.measure) {
        return 0;
    }
    return int(app.measure->tools().mode());
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_toggle_measure_volume()
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.measure) return;
    app.measure->tools().toggleVolume();
    notifyMeasureUiChanged();
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_toggle_measure_area()
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.measure) return;
    app.measure->tools().toggleArea();
    notifyMeasureUiChanged();
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_toggle_measure_length()
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.measure) return;
    app.measure->tools().toggleLength();
    notifyMeasureUiChanged();
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_measure_remove_last_point()
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.measure) {
        return;
    }
    app.measure->tools().onLengthBackspace();
    notifyMeasureUiChanged();
}

extern "C" EMSCRIPTEN_KEEPALIVE int viewer_measure_hud_text(char* out, int max_len)
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!out || max_len <= 0) {
        return 0;
    }
    out[0] = '\0';
    if (!app.ready || !app.measure) {
        return 0;
    }
    const std::string text = app.measure->tools().hudText();
    if (text.empty()) {
        return 0;
    }
    const int n = static_cast<int>(std::min(text.size(), size_t(max_len - 1)));
    std::memcpy(out, text.data(), size_t(n));
    out[n] = '\0';
    return n;
}

extern "C" EMSCRIPTEN_KEEPALIVE void viewer_measure_on_selection_changed()
{
    const ViewerAppAccess app = viewerAppAccess();
    if (!app.ready || !app.measure) {
        return;
    }
    app.measure->tools().onSelectionChanged();
    notifyMeasureUiChanged();
}
