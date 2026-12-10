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

// Web entry point. Wires a WebViewportHost to a ViewportCore, brings up
// wgpu via emdawnwebgpu (the spec-compatible WebGPU header set that
// shipped with Dawn), and drives
// render() per requestAnimationFrame from JS (the host page (web/ifcviewer.js)).
//
// The RAF loop lives in the host page (web/ifcviewer.js) — NOT here — because any call into
// Emscripten's main-loop / RAF helpers (or even raw
// requestAnimationFrame via EM_ASM) made from inside Dawn-web's wgpu
// promise-resolution chain stalls the device callback. Having JS drive
// the tick keeps the wasm init path callback-only.

#include "ViewportCore.h"
#include "WebViewportHost.h"
#include "WebFederation.h"
#include "IfcViewAssembler.h"
#include "IfcViewWriter.h"
#include "StreamedRecords.h"
#include "Log.h"
#include "MeasureReadout.h"

#include <emscripten/emscripten.h>
#include <emscripten/html5.h>

#include "ViewportGridSpec.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <deque>
#include <functional>
#include <memory>
#include <optional>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <vector>

namespace {

// The host <canvas>, for the WebGPU surface and the input handlers. "!canvas"
// is an Emscripten special target that main() points at Module.canvas, the
// canvas the page passed to this module instance: each instance looks up its
// own canvas, so a page can hold several viewers.
constexpr const char* kCanvasSelector = "!canvas";

// What a mouse drag drives, decided against the active nav preset's bindings.
enum class NavKind { None, Orbit, Pan, Select };

// One model being streamed in (see ifcv_stream_begin_c): what GeometryStreamer
// and SceneLoader hold for a load on the desktop.
struct WebStream {
    int                      source_id = -1;
    MeshRegistry             registry;
    IfcViewAssembler         assembler;
    std::vector<ElementInfo> elements;
    std::uint32_t            next_object_id = 1;  // model-local, as the streamer's
};

struct AppState {
    WebViewportHost host{ kCanvasSelector };
    ViewportCore    core{ &host };
    // Federation concepts (unit, false origin, per-model transforms) that the
    // host page drives via the ifcv_federation_* exports below.
    WebFederation   federation{ core };
    // Streams in progress, by session model id.
    std::unordered_map<std::uint32_t, std::unique_ptr<WebStream>> streams;
    int             last_w = 0;
    int             last_h = 0;
    // Set true by the init callback once the device + pipelines are up.
    // raf_tick_c skips render() until then; before that point the wgpu
    // state pointers inside core are still null and any draw would crash.
    bool            ready  = false;

    // ---- Mouse navigation state ----
    // A drag is armed on mousedown and released on mouseup. What the press
    // drives (orbit / pan / select) is decided against the active nav preset's
    // bindings (ViewportCore::navBindings), so any preset works on web too.
    bool    nav_active = false;
    NavKind nav_kind   = NavKind::None;
    // Section-cut tool: while active, a select-button click drops a clip plane
    // at the picked surface (K toggles, Shift+K clears — matches desktop).
    bool    section_tool_active = false;
    // True while dragging a section-plane gizmo (LMB down on the arrow → slide).
    bool    section_dragging    = false;
    // Accumulated |movement| since mousedown, in CSS px. A select-button release
    // under the click threshold (no real drag) is treated as a pick; a drag will
    // become a marquee. Captures the down position (canvas-relative CSS px).
    float nav_drag_px = 0.0f;
    long  down_x = 0;
    long  down_y = 0;
    // The canvas's top-left in window coords, captured on mousedown. The
    // mousemove/mouseup handlers are window-targeted (so a drag can leave the
    // canvas), so their coords are window-relative; subtracting this maps them
    // back to canvas-relative — the space down_x/down_y and the picker use.
    // Zero for a fullscreen canvas pinned at (0,0); nonzero when embedded.
    double canvas_origin_x = 0.0;
    double canvas_origin_y = 0.0;

    // ---- Fly (first-person) mode ----
    // Shift+F enters (pointer-locks the canvas), Esc exits. While flying, held
    // W/A/S/D/Q/E + Shift are integrated each frame via ViewportCore::flyMove,
    // and pointer-lock mouse deltas drive flyLook. dt from fly_last_ms.
    bool   fly_mode = false;
    // True once the browser actually granted pointer lock for this fly session.
    // Distinguishes "lock lost" (Esc/click-out → exit fly) from "lock denied on
    // entry" (headless / permission) where fly stays keyboard-drivable.
    bool   fly_locked = false;
    bool   key_w_pressed = false;
    bool   key_a_pressed = false;
    bool   key_s_pressed = false;
    bool   key_d_pressed = false;
    bool   key_q_pressed = false;
    bool   key_e_pressed = false;
    bool   key_shift_pressed = false;
    double fly_last_ms = 0.0;

    // ---- Picks ----
    // The async picks share one staging slot, and one issued while another
    // maps is dropped as a miss. So every pick (click, marquee, section) goes
    // through one queue.
    bool  pick_busy     = false;
    std::deque<std::function<void()>> user_picks;
};

// Click vs drag threshold (CSS px). Below this total travel a left release is
// a pick, above it the gesture was an orbit.
constexpr float kClickDragThresholdPx = 4.0f;

// One global so the JS-side RAF loop can recover state through a
// pointer round-trip (set into Module._app_ptr from on_complete).
AppState* g_app = nullptr;

// Defined below (with the fly helpers); onMouseDown needs it to exit fly on click.
void setFlyMode(AppState* app, bool on);

// Logical (CSS-pixel) height of the canvas. Mouse movementX/Y deltas are
// in CSS pixels, so pan's world-units-per-pixel must use CSS-pixel height
// too (not the DPR-scaled framebuffer height).
int canvasCssHeight() {
    double w = 0.0, h = 0.0;
    emscripten_get_element_css_size(kCanvasSelector, &w, &h);
    return (h > 1.0) ? int(h) : 1;
}

// Marquee rectangle overlay. The rubber-band is a plain DOM <div> (the host page (web/ifcviewer.js))
// positioned in CSS px — the canvas fills the viewport, so canvas-relative
// coords are viewport coords. Cheaper + pixel-perfect vs a GPU overlay pass
// (which the web lib doesn't have anyway).
void showMarquee(int x, int y, int w, int h) {
    EM_ASM({
        var m = Module['marquee'];
        if (m) {
            m.style.display = 'block';
            m.style.left = $0 + 'px'; m.style.top    = $1 + 'px';
            m.style.width = $2 + 'px'; m.style.height = $3 + 'px';
        }
    }, x, y, w, h);
}
void hideMarquee() {
    EM_ASM({ var m = Module['marquee']; if (m) m.style.display = 'none'; });
}

// The canvas's top-left in window (client) coords. Window-targeted mouse events
// are window-relative; subtract this to convert them to canvas-relative.
void canvasClientOrigin(double& left, double& top) {
    left = EM_ASM_DOUBLE({
        var c = Module['canvas'];
        return c ? c.getBoundingClientRect().left : 0;
    });
    top = EM_ASM_DOUBLE({
        var c = Module['canvas'];
        return c ? c.getBoundingClientRect().top : 0;
    });
}

// Tell the page the selection changed; it pulls the new id set back through
// ifcv_get_selection_c. Every wasm-side mutation (single pick, marquee, hide-
// selected) fires this, so a host UI tracking multi-selection never has to poll.
// The JS API layer (web/ifcviewer.js) also fires it after its own programmatic
// mutations, so listeners see one event stream regardless of the source.
void notifySelectionChanged() {
    EM_ASM({ if (Module.__ifcvOnSelectionChange) Module.__ifcvOnSelectionChange(); });
}

void pumpPicks(AppState* app);

// A pick job calls this from its completion callback.
void pickDone(AppState* app) {
    app->pick_busy = false;
    pumpPicks(app);
}

void pumpPicks(AppState* app) {
    if (app->pick_busy || !app->ready) return;
    if (!app->user_picks.empty()) {
        auto job = std::move(app->user_picks.front());
        app->user_picks.pop_front();
        app->pick_busy = true;
        job();
    }
}

// Queue a user pick. `job` must end in pickDone(app).
void queueUserPick(AppState* app, std::function<void()> job) {
    app->user_picks.push_back(std::move(job));
    pumpPicks(app);
}

// The (pointer, count) id array the JS side marshals into the wasm heap. A null
// pointer with a zero count is a legitimate empty list — "clear the selection"
// arrives that way — so it must not be turned into pointer arithmetic on null.
std::vector<std::uint32_t> idsFrom(const std::uint32_t* ids, int n) {
    if (!ids || n <= 0) return {};
    return std::vector<std::uint32_t>(ids, ids + n);
}

// The reading half of the same convention: write `ids` ascending into `out`
// (at most `max` of them) and return the TOTAL, so a caller that passed a
// too-small buffer — or none at all — knows what to allocate and can ask again.
int fillIdsAscending(const std::unordered_set<std::uint32_t>& ids,
                     std::uint32_t* out, int max) {
    std::vector<std::uint32_t> sorted(ids.begin(), ids.end());
    std::sort(sorted.begin(), sorted.end());
    const int n = std::min(int(sorted.size()), std::max(0, max));
    if (out && n > 0) std::copy_n(sorted.begin(), n, out);
    return int(sorted.size());
}

// Quote `s` as a JSON string literal. IFC names come straight from the model
// and can hold quotes, backslashes and control characters; UTF-8 continuation
// bytes are already legal JSON and pass through untouched.
void appendJsonString(std::string& out, const char* data, std::uint32_t length) {
    out += '"';
    for (std::uint32_t i = 0; i < length; ++i) {
        const unsigned char c = (unsigned char)data[i];
        switch (c) {
            case '"':  out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\b': out += "\\b";  break;
            case '\f': out += "\\f";  break;
            case '\n': out += "\\n";  break;
            case '\r': out += "\\r";  break;
            case '\t': out += "\\t";  break;
            default:
                if (c < 0x20) {
                    char esc[7];
                    std::snprintf(esc, sizeof(esc), "\\u%04x", c);
                    out += esc;
                } else {
                    out += char(c);
                }
        }
    }
    out += '"';
}


NavKind classifyPress(const ViewportCore::NavBindings& b, int em_button,
                      bool shift, bool ctrl, bool alt) {
    using MB = ViewportCore::MouseBtn; using M = ViewportCore::NavMod;
    const MB btn = (em_button == 0) ? MB::Left : (em_button == 1) ? MB::Middle : MB::Right;
    const M  mod = shift ? M::Shift : ctrl ? M::Ctrl : alt ? M::Alt : M::Plain;
    if (btn == b.orbit && mod == b.orbit_mod) return NavKind::Orbit;
    if (btn == b.pan   && mod == b.pan_mod)   return NavKind::Pan;
    if (btn == b.select)                      return NavKind::Select;  // Shift = level down, Ctrl = toggle, Alt = remove
    return NavKind::None;
}

EM_BOOL onMouseDown(int, const EmscriptenMouseEvent* e, void* user) {
    if (static_cast<AppState*>(user)->core.tileWorld().enabled()) return EM_FALSE;
    auto* app = static_cast<AppState*>(user);
    // In fly mode a click exits (matches the desktop app).
    if (app->fly_mode) { setFlyMode(app, false); return EM_TRUE; }
    // Snapshot the canvas origin for this gesture so the window-targeted
    // move/up handlers can map their coords back into canvas space.
    canvasClientOrigin(app->canvas_origin_x, app->canvas_origin_y);
    // Section tool: LMB on a plane's gizmo arrow grabs it to slide (logical px).
    if (app->section_tool_active && e->button == 0) {
        const int hit = app->core.hitTestSectionGizmo(int(e->targetX), int(e->targetY));
        if (hit >= 0 && app->core.beginSectionDrag(hit, int(e->targetX), int(e->targetY))) {
            app->section_dragging = true;
            return EM_TRUE;  // claim the press — don't orbit
        }
    }
    const NavKind kind = classifyPress(app->core.navBindings(), e->button,
                                       e->shiftKey, e->ctrlKey, e->altKey);
    if (kind != NavKind::None) {
        app->nav_active  = true;
        app->nav_kind    = kind;
        app->nav_drag_px = 0.0f;
        app->down_x      = e->targetX;  // canvas-relative CSS px
        app->down_y      = e->targetY;
        // Show the pivot triad for the duration of an orbit / pan drag, so
        // it's visible what the camera turns around (matches the desktop).
        const auto& nb = app->core.navBindings();
        if ((kind == NavKind::Orbit && nb.select != nb.orbit) || kind == NavKind::Pan) {
            app->core.setPivotIndicatorVisible(true);
        }
    }
    return EM_TRUE;
}

EM_BOOL onMouseMove(int, const EmscriptenMouseEvent* e, void* user) {
    auto* app = static_cast<AppState*>(user);
    if (!app->ready) return EM_FALSE;
    // Fly mode: pointer-locked mouse deltas turn the camera in place.
    if (app->fly_mode) {
        app->core.flyLook(float(e->movementX), float(e->movementY));
        return EM_TRUE;
    }
    // Section gizmo drag: slide the grabbed plane along its normal (logical px).
    if (app->section_dragging) {
        app->core.updateSectionDrag(int(e->targetX - app->canvas_origin_x),
                                    int(e->targetY - app->canvas_origin_y));
        return EM_TRUE;
    }
    if (!app->nav_active) return EM_FALSE;

    const float dx = float(e->movementX);
    const float dy = float(e->movementY);
    app->nav_drag_px += std::abs(dx) + std::abs(dy);
    // A preset that also selects with the orbit button ("map"): no orbit
    // until the press has moved past the click threshold, so a click does
    // not turn the view before it picks.
    const auto& nb = app->core.navBindings();
    if (app->nav_kind == NavKind::Orbit && nb.select == nb.orbit
        && app->nav_drag_px <= kClickDragThresholdPx) {
        return EM_TRUE;
    }
    if (app->nav_kind == NavKind::Orbit)     app->core.orbitBy(dx, dy);
    else if (app->nav_kind == NavKind::Pan)  app->core.panBy(dx, dy, canvasCssHeight());
    else if (app->nav_kind == NavKind::Select && app->nav_drag_px > kClickDragThresholdPx) {
        // Select-button drag → draw the marquee rubber-band (canvas-relative CSS px).
        const long mx = long(e->targetX - app->canvas_origin_x);
        const long my = long(e->targetY - app->canvas_origin_y);
        const long x0 = std::min<long>(app->down_x, mx);
        const long y0 = std::min<long>(app->down_y, my);
        showMarquee(int(x0), int(y0),
                    int(std::labs(mx - app->down_x)),
                    int(std::labs(my - app->down_y)));
    }
    return EM_TRUE;
}

EM_BOOL onMouseUp(int, const EmscriptenMouseEvent* e, void* user) {
    auto* app = static_cast<AppState*>(user);
    const bool    was_active = app->nav_active;
    NavKind       kind       = app->nav_kind;
    app->nav_active = false;
    app->nav_kind   = NavKind::None;
    // Drag is over — hide the pivot indicator without afterglow. Only for the
    // gesture that raised it; a stray mouseup must not cut a wheel afterglow.
    if (was_active && (kind == NavKind::Orbit || kind == NavKind::Pan))
        app->core.setPivotIndicatorVisible(false);

    // End a section-gizmo drag (took over the press; no pick/orbit on release).
    if (app->section_dragging) {
        app->core.endSectionDrag();
        app->section_dragging = false;
        return EM_TRUE;
    }

    if (!was_active || !app->ready) return EM_TRUE;
    const double dpr     = emscripten_get_device_pixel_ratio();
    const bool   no_drag = app->nav_drag_px <= kClickDragThresholdPx;

    // Section tool claims a LEFT-button click ("click a surface to cut"); LMB
    // drag still orbits. Takes priority over nav while the tool is active.
    if (app->section_tool_active && e->button == 0 && no_drag) {
        const int px = int(app->down_x * dpr), py = int(app->down_y * dpr);
        queueUserPick(app, [app, px, py] {
            app->core.pickSurfaceAtAsync(px, py, [app](ViewportCore::SurfaceHit hit) {
                if (hit.found)  // pad past the AABB so the cut reads as a cap
                    app->core.addSectionPlaneAtSurface(hit.world_pos, hit.world_normal,
                                                       hit.aabb_radius * 1.5f);
                app->host.requestFrame();
                pickDone(app);
            });
        });
        return EM_TRUE;
    }

    // A preset that orbits and selects with the same button ("map"): a
    // press that did not move is a click, so it selects.
    {
        const auto& b = app->core.navBindings();
        if (kind == NavKind::Orbit && no_drag && b.select == b.orbit) kind = NavKind::Select;
    }

    if (kind == NavKind::Select) {
        // Plain click: the whole assembly. Shift: the level below it.
        // Ctrl toggles it in or out of the selection; Alt removes it.
        // Marquee: Ctrl adds, Alt removes, Shift keeps single parts instead of
        // growing each hit to its whole assembly.
        const bool deep = e->shiftKey, ctrl = e->ctrlKey, alt = e->altKey;
        if (!no_drag) {
            // Marquee drag → box-pick the rect (device px) and apply to selection.
            hideMarquee();
            const long mx = long(e->targetX - app->canvas_origin_x);
            const long my = long(e->targetY - app->canvas_origin_y);
            const long x0 = std::min<long>(app->down_x, mx);
            const long y0 = std::min<long>(app->down_y, my);
            const int  rx = int(x0 * dpr), ry = int(y0 * dpr);
            const int  rw = int(std::labs(mx - app->down_x) * dpr);
            const int  rh = int(std::labs(my - app->down_y) * dpr);
            queueUserPick(app, [app, rx, ry, rw, rh, deep, ctrl, alt] {
                app->core.picksInRectAsync(rx, ry, rw, rh,
                    [app, deep, ctrl, alt](std::vector<std::uint32_t> ids) {
                        if (!deep) ids = app->core.expandToAssemblies(ids);
                        app->core.applyMarqueeToSelection(ids, ctrl && !alt, alt);
                        notifySelectionChanged();
                        app->host.requestFrame();
                        pickDone(app);
                    });
            });
        } else {
            using SM = ViewportCore::SelectMode;
            const SM mode = alt ? SM::Remove : ctrl ? SM::Toggle : SM::Replace;
            const int px = int(app->down_x * dpr), py = int(app->down_y * dpr);
            queueUserPick(app, [app, px, py, deep, mode] {
                app->core.pickObjectAtAsync(px, py, [app, deep, mode](std::uint32_t id) {
                    pickDone(app);
                    auto apply = [app, id, deep, mode] {
                        app->core.selectLevelAt(id, deep, mode);
                        notifySelectionChanged();
                        // Surface the pick to JS: resolve + emit the GUID for a real
                        // hit; emit an empty selection when a plain click deselects.
                        if (id != 0) {
                            app->core.logSelectedObjectGuidWeb(id);
                        } else if (mode == ViewportCore::SelectMode::Replace) {
                            EM_ASM({ if (Module.__ifcvOnSelect) Module.__ifcvOnSelect(0, '', -1, -1); });
                        }
                        app->host.requestFrame();
                    };
                    // The element level (all meshes of one product) needs the
                    // model's element table; the first click on a model waits for it.
                    if (id != 0) app->core.ensureElementTableFor(id, apply);
                    else         apply();
                });
            });
        }
    }
    return EM_TRUE;
}

EM_BOOL onWheel(int, const EmscriptenWheelEvent* e, void* user) {
    if (static_cast<AppState*>(user)->core.tileWorld().enabled()) return EM_FALSE;
    auto* app = static_cast<AppState*>(user);
    if (!app->ready) return EM_FALSE;

    // Normalise to "notches" like the desktop wheel (one notch ≈ 120
    // angle-units ≈ 100 px of deltaY). Line/page modes are scaled to a
    // comparable pixel magnitude. Negate so wheel-up (deltaY < 0) zooms in.
    double dy = e->deltaY;
    if (e->deltaMode == DOM_DELTA_LINE)      dy *= 16.0;
    else if (e->deltaMode == DOM_DELTA_PAGE) dy *= 800.0;
    // In fly mode the wheel tunes move speed (Blender convention), not zoom.
    if (app->fly_mode) { app->core.flyAdjustSpeed(-float(dy) / 100.0f); return EM_TRUE; }
    app->core.dollyBy(-float(dy) / 100.0f);
    // Pivot afterglow on wheel — visible for 600 ms so the user can see what
    // they're zooming around without holding a drag.
    app->core.setPivotIndicatorVisible(true, 600);
    return EM_TRUE;  // consume so the page doesn't scroll
}

// Track a held fly movement key (W/A/S/D/Q/E/Shift). Returns true if `code` was
// one. Physical `.code` so it's keymap-independent.
bool setFlyKey(AppState* app, const char* code, bool down) {
    if      (!std::strcmp(code, "KeyW")) app->key_w_pressed = down;
    else if (!std::strcmp(code, "KeyA")) app->key_a_pressed = down;
    else if (!std::strcmp(code, "KeyS")) app->key_s_pressed = down;
    else if (!std::strcmp(code, "KeyD")) app->key_d_pressed = down;
    else if (!std::strcmp(code, "KeyQ")) app->key_q_pressed = down;
    else if (!std::strcmp(code, "KeyE")) app->key_e_pressed = down;
    else if (!std::strcmp(code, "ShiftLeft") || !std::strcmp(code, "ShiftRight"))
        app->key_shift_pressed = down;
    else return false;
    return true;
}

// Enter/leave fly mode: pointer-lock the canvas for mouse-look on enter, release
// on exit. Shared camera math is ViewportCore::flyMove/flyLook.
void setFlyMode(AppState* app, bool on) {
    if (app->fly_mode == on) return;
    app->fly_mode = on;
    if (on) {
        app->fly_last_ms = emscripten_get_now();
        emscripten_request_pointerlock(kCanvasSelector, EM_TRUE);
        Log::info() << "[fly] on — WASD/QE move, mouse looks, Shift boosts, wheel = speed, Esc exits";
    } else {
        app->key_w_pressed = app->key_a_pressed = app->key_s_pressed = false;
        app->key_d_pressed = app->key_q_pressed = app->key_e_pressed = false;
        app->key_shift_pressed = false;
        app->fly_locked = false;
        emscripten_exit_pointerlock();
        Log::info() << "[fly] off";
    }
    app->host.requestFrame();
}

// Tile-world joypad: arrows / WASD move, Z / Space / Enter = A, X / Shift = B
// (hold to run). Returns true when the key belongs to the game.
// Off when a host page owns the keyboard (several apps share one window):
// it then feeds buttons through tw_set_buttons_c from its own focused element.
bool g_tw_native_keys = true;

bool tileWorldKey(AppState* app, const char* code, bool down) {
    using namespace tw;
    if (!g_tw_native_keys) return false;
    uint32_t bit = 0;
    if      (!std::strcmp(code, "ArrowUp")    || !std::strcmp(code, "KeyW")) bit = BtnUp;
    else if (!std::strcmp(code, "ArrowDown")  || !std::strcmp(code, "KeyS")) bit = BtnDown;
    else if (!std::strcmp(code, "ArrowLeft")  || !std::strcmp(code, "KeyA")) bit = BtnLeft;
    else if (!std::strcmp(code, "ArrowRight") || !std::strcmp(code, "KeyD")) bit = BtnRight;
    else if (!std::strcmp(code, "KeyZ") || !std::strcmp(code, "Space") || !std::strcmp(code, "Enter")) bit = BtnA;
    else if (!std::strcmp(code, "KeyX") || !std::strcmp(code, "ShiftLeft") || !std::strcmp(code, "ShiftRight")) bit = BtnB;
    if (!bit) return false;
    TileWorld& world = app->core.tileWorld();
    world.setButtons(down ? (world.buttons() | bit) : (world.buttons() & ~bit));
    return true;
}

// Viewport hotkeys, matching the desktop bindings (ViewportWindow):
//   Home view all · F zoom to selected · P ortho/persp · X/Y/Z (+Shift) views
//   Shift+F enter fly · Esc exit fly · while flying: W/A/S/D/Q/E held + Shift.
// Keys are window events, and a key handled here is prevented, so the viewer
// must only act on keys meant for it. The host page (web/ifcviewer.js) decides:
// the viewer owns the keyboard while the pointer is over its canvas or the
// canvas holds the pointer lock, and not while a text field has the focus.
bool ownsKeys() {
    return EM_ASM_INT({ return Module.__ifcvOwnsKeys ? (Module.__ifcvOwnsKeys() ? 1 : 0) : 1; }) != 0;
}

EM_BOOL onKeyDown(int, const EmscriptenKeyboardEvent* e, void* user) {
    auto* app = static_cast<AppState*>(user);
    if (!app->ready || !ownsKeys()) return EM_FALSE;
    const char* code = e->code;
    if (app->core.tileWorld().enabled()) return tileWorldKey(app, code, true) ? EM_TRUE : EM_FALSE;
    const bool  shift = e->shiftKey;
    // Shift+F toggles fly; Esc leaves it.
    if (!std::strcmp(code, "KeyF") && shift && !e->repeat) { setFlyMode(app, !app->fly_mode); return EM_TRUE; }
    if (!std::strcmp(code, "Escape") && app->fly_mode)     { setFlyMode(app, false);          return EM_TRUE; }
    // While flying, WASDQE/Shift are held-movement keys, not hotkeys.
    if (app->fly_mode) { if (setFlyKey(app, code, true)) return EM_TRUE; return EM_FALSE; }
    if (e->repeat) return EM_FALSE;
    const bool alt = e->altKey;
    // Visibility + X-ray, matching desktop: H hide selected · Shift+H isolate ·
    // Alt+H show all · Alt+X x-ray.
    if (!std::strcmp(code, "KeyH")) {
        if      (alt)   app->core.showAll();
        else if (shift) app->core.isolateSelected();
        else            app->core.hideSelected();
        return EM_TRUE;
    }
    if (!std::strcmp(code, "KeyX") && alt) { app->core.toggleXray(); return EM_TRUE; }
    // Section tool: K toggles drop-a-plane mode, Shift+K clears all cuts.
    if (!std::strcmp(code, "KeyK")) {
        if (shift) app->core.clearSectionPlanes();
        else {
            app->section_tool_active = !app->section_tool_active;
            Log::info() << "[section] tool "
                        << (app->section_tool_active ? "active — click a surface" : "off");
        }
        app->host.requestFrame();
        return EM_TRUE;
    }
    // Del/Backspace removes the most recent cut while the tool is active.
    if (app->section_tool_active &&
        (!std::strcmp(code, "Delete") || !std::strcmp(code, "Backspace"))) {
        const int n = app->core.sectionPlaneCount();
        if (n > 0) app->core.removeSectionPlane(n - 1);
        app->host.requestFrame();
        return EM_TRUE;
    }
    using SV = ViewportCore::StandardView;
    if      (!std::strcmp(code, "Home"))            app->core.viewAll();
    else if (!std::strcmp(code, "KeyF") && !shift)  app->core.frameSelection();
    else if (!std::strcmp(code, "KeyP") && !shift)  app->core.toggleProjection();
    else if (!std::strcmp(code, "KeyX")) app->core.setStandardView(shift ? SV::Back   : SV::Front);
    else if (!std::strcmp(code, "KeyY")) app->core.setStandardView(shift ? SV::Left   : SV::Right);
    else if (!std::strcmp(code, "KeyZ")) app->core.setStandardView(shift ? SV::Bottom : SV::Top);
    else return EM_FALSE;  // let every other key through to the browser
    app->host.requestFrame();
    return EM_TRUE;
}

// A release always updates the held-key state (the press may have been owned
// even if the pointer has left since), but is only claimed while owned.
EM_BOOL onKeyUp(int, const EmscriptenKeyboardEvent* e, void* user) {
    auto* app = static_cast<AppState*>(user);
    const bool owned = ownsKeys();
    if (app->core.tileWorld().enabled()) return tileWorldKey(app, e->code, false) && owned ? EM_TRUE : EM_FALSE;
    return setFlyKey(app, e->code, false) && owned ? EM_TRUE : EM_FALSE;
}

// Pointer-lock is the fly-look mechanism. When it's LOST (the browser eats the
// first Esc to release it, or the user clicks out) leave fly mode — this is what
// makes a single Esc exit cleanly. `fly_locked` guards against a denied lock on
// entry (headless / permission) firing this and insta-exiting: we only treat a
// loss as an exit if we'd actually acquired the lock.
EM_BOOL onPointerLockChange(int, const EmscriptenPointerlockChangeEvent* e, void* user) {
    auto* app = static_cast<AppState*>(user);
    if (e->isActive) {
        app->fly_locked = true;
    } else if (app->fly_locked && app->fly_mode) {
        setFlyMode(app, false);
    }
    return EM_TRUE;
}

// Register pointer + wheel handlers once the app is live. mousedown binds
// to the canvas; mousemove/up bind to the window so a drag keeps tracking
// when the pointer leaves the canvas. A JS-side contextmenu suppressor
// lets right-drag pan without popping the browser menu.
void installInputHandlers(AppState* app) {
    emscripten_set_mousedown_callback(kCanvasSelector, app, EM_FALSE, onMouseDown);
    emscripten_set_mousemove_callback(EMSCRIPTEN_EVENT_TARGET_WINDOW, app, EM_FALSE, onMouseMove);
    emscripten_set_mouseup_callback(EMSCRIPTEN_EVENT_TARGET_WINDOW, app, EM_FALSE, onMouseUp);
    emscripten_set_wheel_callback(kCanvasSelector, app, EM_FALSE, onWheel);
    emscripten_set_keydown_callback(EMSCRIPTEN_EVENT_TARGET_WINDOW, app, EM_FALSE, onKeyDown);
    emscripten_set_keyup_callback(EMSCRIPTEN_EVENT_TARGET_WINDOW, app, EM_FALSE, onKeyUp);
    emscripten_set_pointerlockchange_callback(EMSCRIPTEN_EVENT_TARGET_DOCUMENT, app, EM_FALSE,
                                              onPointerLockChange);
    // Kept on Module so ifcv_destroy_c can take it off the canvas again.
    EM_ASM({
        var c = Module['canvas'];
        Module.__ifcvNoContextMenu = function(ev) { ev.preventDefault(); };
        if (c) c.addEventListener('contextmenu', Module.__ifcvNoContextMenu);
    });
}

} // namespace

// Called from the host page (web/ifcviewer.js)'s RAF tick (via Module._raf_tick_c). Exported
// to JS by EXPORTED_FUNCTIONS in CMakeLists.txt; EMSCRIPTEN_KEEPALIVE
// also keeps the symbol alive under -O*.
extern "C" EMSCRIPTEN_KEEPALIVE void raf_tick_c(void* user) {
    auto* app = static_cast<AppState*>(user);
    if (!app->ready) return;

    // Reconfiguring writes canvas.width/height, which clears the bitmap, so
    // the new size must be drawn this tick or the canvas presents blank.
    int w = 0, h = 0;
    app->host.framebufferSize(w, h);
    if (w != app->last_w || h != app->last_h) {
        app->core.configureSurface(w, h);
        app->last_w = w;
        app->last_h = h;
        app->host.requestFrame();
    }

    // Fly mode: integrate held-key movement each frame (dt from wall clock).
    // flyMove schedules a frame when it actually moves, so a still fly camera
    // costs nothing.
    if (app->fly_mode) {
        const double now = emscripten_get_now();
        const float dt = float((now - app->fly_last_ms) / 1000.0);
        app->fly_last_ms = now;
        app->core.flyMove(app->key_w_pressed, app->key_s_pressed,
                          app->key_d_pressed, app->key_a_pressed,
                          app->key_e_pressed, app->key_q_pressed,
                          app->key_shift_pressed, dt);
    }

    if (app->host.consumeFrameRequest()) {
        app->core.render();
    }
}

// End this viewer. The input handlers come off the canvas, the window and the
// document, and ViewportCore::shutdown releases every GPU resource; dropping
// the last reference to the device destroys it. The page (destroy() in
// web/ifcviewer.js) stops its RAF loop first and drops the module after, which
// frees the wasm heap. AppState stays in that heap: a readback that was in
// flight still gets its callback and must find the object. Every other entry
// point is a no-op once g_app is null.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_destroy_c() {
    AppState* app = g_app;
    if (!app) return;
    if (app->fly_mode) setFlyMode(app, false);
    g_app = nullptr;
    app->ready = false;
    emscripten_html5_remove_all_event_listeners();
    app->core.shutdown();
    EM_ASM({
        var c = Module['canvas'];
        if (c && Module.__ifcvNoContextMenu) c.removeEventListener('contextmenu', Module.__ifcvNoContextMenu);
        Module._app_ptr = 0;
        delete specialHTMLTargets["!canvas"];
    });
}

// Draw on the next raf_tick_c although nothing in the scene changed. For
// host-side events the wasm cannot observe: the browser discarding the canvas
// bitmap on a window move, tab or occlusion change, or DOM re-parenting.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_request_redraw_c() {
    if (g_app) g_app->host.requestFrame();
}

// ---- Streamed load ----------------------------------------------------------
//
// The first open of an .ifc, as the desktop SceneLoader does it. The geometry
// iterator lives in the ifcopenshell wasm, so the page runs it in a worker and
// hands each shape to ifcv_stream_shape_c. This side then does what
// GeometryStreamer and SceneLoader do on the desktop: MeshRegistry gives one
// mesh per distinct representation and one instance per placement, the
// viewport stages both, and an IfcViewAssembler keeps a copy. ifcv_stream_end_c
// finalizes the model and, when asked, serializes the copy as the .ifcview the
// page stores for the next open.
//
// A stream adds one session model to `source_id`; a source can hold several
// (the products an edit redrew are streamed in as one more).
extern "C" EMSCRIPTEN_KEEPALIVE std::uint32_t ifcv_stream_begin_c(int source_id) {
    if (!g_app || !g_app->ready) return 0;
    const std::uint32_t session_model_id = g_app->core.allocateSessionModelId();
    auto stream = std::make_unique<WebStream>();
    stream->source_id = source_id;
    g_app->streams.emplace(session_model_id, std::move(stream));
    return session_model_id;
}

// One shape of the iterator. `verts` may be empty (vert_count 0) for a shape
// whose geometry id this stream has seen: its mesh is known, so the page sends
// only the placement. `placement` is the element's 4x4, column-major.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_stream_shape_c(
        std::uint32_t session_model_id, const char* geometry_id,
        const double* verts, int vert_count,
        const int* faces, int triangle_count,
        const int* material_ids, int material_id_count,
        const float* material_rgba, int material_count,
        const double* placement, int ifc_id,
        const char* guid, const char* name, const char* type) {
    if (!g_app) return;
    auto it = g_app->streams.find(session_model_id);
    if (it == g_app->streams.end()) return;
    WebStream& stream = *it->second;
    const std::string geom_id = geometry_id ? geometry_id : "";
    if ((vert_count <= 0 || triangle_count <= 0) && !stream.registry.find(geom_id)) return;

    const std::uint32_t object_id = stream.next_object_id++;
    ElementInfo info;
    info.object_id        = object_id;
    info.session_model_id = session_model_id;
    info.ifc_id           = ifc_id;
    info.guid             = guid ? guid : "";
    info.name             = name ? name : "";
    info.type             = type ? type : "";
    stream.elements.push_back(std::move(info));

    TriangulationArrays triangulation;
    triangulation.verts             = verts;
    triangulation.vert_count        = std::size_t(std::max(vert_count, 0));
    triangulation.faces             = faces;
    triangulation.triangle_count    = std::size_t(std::max(triangle_count, 0));
    triangulation.material_ids      = material_ids;
    triangulation.material_id_count = std::size_t(std::max(material_id_count, 0));
    triangulation.material_rgba     = material_rgba;
    triangulation.material_count    = std::size_t(std::max(material_count, 0));

    std::optional<StreamedMesh> new_mesh;
    const UniqueMesh unique_mesh = stream.registry.resolve(
        session_model_id, geom_id, triangulation,
        rebaseOffsetFor(verts, triangulation.vert_count), new_mesh);
    if (new_mesh) {
        g_app->core.uploadStreamedMesh(*new_mesh);
        stream.assembler.onMeshReady(*new_mesh);
    }
    const StreamedInstance instance = makeStreamedInstance(
        session_model_id, object_id, Eigen::Map<const Eigen::Matrix4d>(placement),
        unique_mesh, stream.registry.aabb(unique_mesh.mesh_id));
    stream.assembler.onInstanceReady(instance);
    g_app->core.uploadStreamedInstance(instance);
}

namespace {

struct PendingSidecar {
    std::uint32_t session_model_id;
    IfcViewData   data;
};

// Compress and hand the .ifcview to the page on a later tick, so the model is
// drawn first. The desktop does this on a background thread for the same
// reason; this wasm has no threads.
void deliverSidecar(void* arg) {
    std::unique_ptr<PendingSidecar> pending(static_cast<PendingSidecar*>(arg));
    const std::vector<std::uint8_t> bytes = serializeIfcView(pending->data);
    pending->data = IfcViewData{};
    EM_ASM({
        if (Module.__ifcvOnSidecar) Module.__ifcvOnSidecar($0, $1, $2);
    }, int(pending->session_model_id), bytes.data(), int(bytes.size()));
}

} // namespace

// The stream has ended. `georef` is [has_coordinate_operation, the 4x4 in
// metres (16, column-major), project length unit, map unit]. The model is
// drawn and onModelLoaded fires; with `want_sidecar`, the .ifcview follows
// through Module.__ifcvOnSidecar(session_model_id, ptr, length) — length 0
// when the stream had no geometry or the serialization failed.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_stream_end_c(std::uint32_t session_model_id,
                                                       const double* georef_in,
                                                       int want_sidecar) {
    if (!g_app) return;
    auto node = g_app->streams.extract(session_model_id);
    if (node.empty()) return;
    std::unique_ptr<WebStream> stream = std::move(node.mapped());

    ModelGeoref georef;
    if (georef_in) {
        georef.has_coordinate_operation = georef_in[0] != 0.0;
        georef.coordinate_operation_meters = Eigen::Map<const Eigen::Matrix4d>(georef_in + 1);
        georef.units.project_length_to_meters = georef_in[17];
        georef.units.map_unit_to_meters       = georef_in[18];
    }

    // What SceneLoader::onStreamerFinished does, in one order that lets the
    // core take the element table: the assembler packs the elements, the core
    // installs the model with them, and the assembled data becomes the cache.
    auto pending = std::make_unique<PendingSidecar>();
    pending->session_model_id = session_model_id;
    pending->data = stream->assembler.finalize(georef, stream->elements);
    const bool has_geometry = !pending->data.instances.empty();
    if (has_geometry) {
        g_app->core.stageModelMetadata(session_model_id, georef,
                                       pending->data.elements, pending->data.string_table);
        g_app->core.finalizeModel(session_model_id);
        g_app->federation.onModelLoaded(stream->source_id, session_model_id);
    }
    EM_ASM({
        if (Module.__ifcvOnModelLoaded) Module.__ifcvOnModelLoaded($0, $1);
    }, stream->source_id, int(has_geometry ? session_model_id : 0));
    g_app->host.requestFrame();

    if (!want_sidecar) return;
    if (!has_geometry) pending->data = IfcViewData{};
    emscripten_async_call(deliverSidecar, pending.release(), 0);
}

extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_stream_cancel_c(std::uint32_t session_model_id) {
    if (!g_app) return;
    g_app->streams.erase(session_model_id);
    g_app->core.removeModel(session_model_id);
}

// Stream a .ifcview from a registered JS byte-source and APPEND it to the scene
// (federation). the host page (web/ifcviewer.js) registers the source first — a picked File or a
// remote URL, sized up front — into Module.__ifcvSources[source_id], then calls
// this. Byte-range: the file is never copied whole into the wasm heap; metadata
// is read via ranges and chunks stream per-chunk, so a 500 MB .ifcview stays in
// the File / on the server. Asynchronous; the model frames itself from the JS
// completion callback. Call clear_scene_c first to replace instead of append.
extern "C" EMSCRIPTEN_KEEPALIVE void load_ifcview_from_source_c(int source_id) {
    if (!g_app || !g_app->ready) return;
    // Label the model with whatever name the host page set for this source, so
    // logs identify it rather than saying "source" five times over.
    std::string label = g_app->federation.modelName(source_id);
    if (label.empty()) label = "source " + std::to_string(source_id);

    g_app->core.loadIfcViewMetadataWeb(source_id, std::move(label),
        [source_id](std::uint32_t session_model_id) {
            if (!g_app) return;
            // Binds source -> session model, applies any transform staged
            // before the load finished, and guesses the false origin off the
            // first model. Only then tell JS, so a handler that reacts sees a
            // fully placed model.
            g_app->federation.onModelLoaded(source_id, session_model_id);
            EM_ASM({
                if (Module.__ifcvOnModelLoaded) Module.__ifcvOnModelLoaded($0, $1);
            }, source_id, int(session_model_id));
        });
}

// Drop all loaded models (used by the host page (web/ifcviewer.js) to replace a prior
// federation before loading a fresh set).
extern "C" EMSCRIPTEN_KEEPALIVE void clear_scene_c() {
    if (!g_app || !g_app->ready) return;
    // A stream still running loses its model; its later calls find nothing.
    g_app->streams.clear();
    g_app->core.resetScene();
    // Source ids are re-minted from zero by the host page's next registration
    // pass, so stale per-source transforms would land on the wrong models.
    g_app->federation.clear();
}

// Load the embedded sample .ifcview (mounted into MEMFS via --embed-file in
// CMakeLists.txt). It stays on the synchronous MEMFS read and bypasses the
// source registry, so it has no source id.
static bool loadEmbeddedSample(AppState* app) {
    const std::uint32_t sample_id = app->core.loadIfcViewFromPath("/sample.ifcview");
    if (!sample_id) {
        Log::warn() << "ifcviewer-web: sample .ifcview load failed";
        return false;
    }
    // Tell the federation directly, otherwise the first-model false-origin
    // guess never runs for a page that only ever shows the sample.
    app->federation.onModelLoadedWithoutSource(sample_id);
    return true;
}

// Append the embedded sample. The viewer starts empty: the host page calls
// this for create({ showSample: true }) or a Load sample button.
extern "C" EMSCRIPTEN_KEEPALIVE int load_sample_c() {
    if (!g_app || !g_app->ready) return 0;
    const bool ok = loadEmbeddedSample(g_app);
    g_app->host.requestFrame();
    return ok ? 1 : 0;
}

// Viewport-navigation entry points for the the host page (web/ifcviewer.js) toolbar (buttons that
// mirror the keyboard hotkeys). Each schedules a frame.
extern "C" EMSCRIPTEN_KEEPALIVE void view_all_c() {
    if (!g_app || !g_app->ready) return;
    g_app->core.viewAll();               g_app->host.requestFrame();
}
extern "C" EMSCRIPTEN_KEEPALIVE void frame_selection_c() {
    if (!g_app || !g_app->ready) return;
    g_app->core.frameSelection();        g_app->host.requestFrame();
}
extern "C" EMSCRIPTEN_KEEPALIVE void toggle_projection_c() {
    if (!g_app || !g_app->ready) return;
    g_app->core.toggleProjection();      g_app->host.requestFrame();
}
extern "C" EMSCRIPTEN_KEEPALIVE int projection_is_ortho_c() {
    return (g_app && g_app->ready && g_app->core.projectionOrtho()) ? 1 : 0;
}
// Toggle fly (first-person) mode from the toolbar. The button click is a user
// gesture, so the pointer-lock request inside succeeds.
extern "C" EMSCRIPTEN_KEEPALIVE void toggle_fly_c() {
    if (g_app && g_app->ready) setFlyMode(g_app, !g_app->fly_mode);
}
extern "C" EMSCRIPTEN_KEEPALIVE int fly_is_active_c() {
    return (g_app && g_app->ready && g_app->fly_mode) ? 1 : 0;
}

// Visibility + X-ray, for the toolbar (same ops as the H/Shift+H/Alt+H/Alt+X keys).
extern "C" EMSCRIPTEN_KEEPALIVE void hide_selected_c() {
    if (!g_app || !g_app->ready) return;
    g_app->core.hideSelected();   // hiding deselects
    notifySelectionChanged();
}
extern "C" EMSCRIPTEN_KEEPALIVE void isolate_selected_c() { if (g_app && g_app->ready) g_app->core.isolateSelected(); }
extern "C" EMSCRIPTEN_KEEPALIVE void show_all_c()         { if (g_app && g_app->ready) g_app->core.showAll(); }
extern "C" EMSCRIPTEN_KEEPALIVE void hide_all_c()         { if (g_app && g_app->ready) g_app->core.hideAll(); }
extern "C" EMSCRIPTEN_KEEPALIVE void toggle_xray_c()      { if (g_app && g_app->ready) g_app->core.toggleXray(); }
extern "C" EMSCRIPTEN_KEEPALIVE int  xray_is_active_c()   { return (g_app && g_app->ready && g_app->core.xrayActive()) ? 1 : 0; }

// Ground grid visibility, plus sparse RGB line grids (plane 0=XY, 1=XZ, 2=YZ).
// Pass a negative colour component to keep the plane-default axis colour.
extern "C" EMSCRIPTEN_KEEPALIVE void set_grid_visible_c(int visible) {
    if (g_app && g_app->ready) g_app->core.setGridVisible(visible != 0);
}
extern "C" EMSCRIPTEN_KEEPALIVE int grid_is_visible_c() {
    return (g_app && g_app->ready && g_app->core.gridVisible()) ? 1 : 0;
}
extern "C" EMSCRIPTEN_KEEPALIVE void toggle_grid_c() {
    if (g_app && g_app->ready) g_app->core.toggleGrid();
}

// World-space axes through the scene origin. `size` is metres either side
// (bidirectional AxesHelper). Default 1000.
extern "C" EMSCRIPTEN_KEEPALIVE void set_origin_axes_visible_c(int visible) {
    if (g_app && g_app->ready) g_app->core.setOriginAxesVisible(visible != 0);
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_corner_axis_visible_c(int visible) {
    if (g_app && g_app->ready) g_app->core.setCornerAxisVisible(visible != 0);
}
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_corner_axis_visible_c() {
    return (g_app && g_app->ready && g_app->core.cornerAxisVisible()) ? 1 : 0;
}
extern "C" EMSCRIPTEN_KEEPALIVE int origin_axes_visible_c() {
    return (g_app && g_app->ready && g_app->core.originAxesVisible()) ? 1 : 0;
}
extern "C" EMSCRIPTEN_KEEPALIVE void toggle_origin_axes_c() {
    if (g_app && g_app->ready) g_app->core.toggleOriginAxes();
}
extern "C" EMSCRIPTEN_KEEPALIVE void set_origin_axes_size_c(float size_metres) {
    if (g_app && g_app->ready) g_app->core.setOriginAxesSize(size_metres);
}
extern "C" EMSCRIPTEN_KEEPALIVE float origin_axes_size_c() {
    return (g_app && g_app->ready) ? g_app->core.originAxesSize() : 1000.0f;
}

// Floor fade. near/far factors are multiples of the camera distance.
// mode 1 = linear, 2 = exp2. Colour follows the background.
extern "C" EMSCRIPTEN_KEEPALIVE void set_fog_c(int enabled, int mode,
                                               float near_factor, float far_factor,
                                               float density) {
    if (g_app && g_app->ready) g_app->core.setFog(enabled != 0, mode, near_factor, far_factor, density);
}
extern "C" EMSCRIPTEN_KEEPALIVE void set_fog_enabled_c(int enabled) {
    if (g_app && g_app->ready) g_app->core.setFogEnabled(enabled != 0);
}
extern "C" EMSCRIPTEN_KEEPALIVE int fog_is_enabled_c() {
    return (g_app && g_app->ready && g_app->core.fogEnabled()) ? 1 : 0;
}
extern "C" EMSCRIPTEN_KEEPALIVE void toggle_fog_c() {
    if (g_app && g_app->ready) g_app->core.toggleFog();
}
// out: enabled, mode, nearFactor, farFactor, density
extern "C" EMSCRIPTEN_KEEPALIVE void get_fog_c(float* out) {
    if (!out) return;
    if (!g_app || !g_app->ready) {
        out[0] = 1.0f; out[1] = 1.0f; out[2] = 0.35f; out[3] = 2.2f; out[4] = 0.002f;
        return;
    }
    out[0] = g_app->core.fogEnabled() ? 1.0f : 0.0f;
    out[1] = float(g_app->core.fogMode());
    out[2] = g_app->core.fogNearFactor();
    out[3] = g_app->core.fogFarFactor();
    out[4] = g_app->core.fogDensity();
}
extern "C" EMSCRIPTEN_KEEPALIVE void grid_upsert_c(
    const char* id_utf8,
    double ox, double oy, double oz,
    int plane,
    float spacing, int divisions,
    float color_u_r, float color_u_g, float color_u_b,
    float color_v_r, float color_v_g, float color_v_b,
    float opacity,
    int visible) {
    if (!g_app || !g_app->ready || !id_utf8 || !*id_utf8) return;

    ViewportGridSpec spec;
    spec.id        = id_utf8;
    spec.origin    = Eigen::Vector3d(ox, oy, oz);
    spec.plane     = static_cast<ViewportGridSpec::Plane>(std::clamp(plane, 0, 2));
    spec.spacing   = spacing;
    spec.divisions = divisions;
    spec.opacity   = opacity < 0.0f ? 1.0f : std::clamp(opacity, 0.0f, 1.0f);
    spec.visible   = visible != 0;

    const bool custom_u = color_u_r >= 0.0f && color_u_g >= 0.0f && color_u_b >= 0.0f;
    const bool custom_v = color_v_r >= 0.0f && color_v_g >= 0.0f && color_v_b >= 0.0f;
    if (!custom_u || !custom_v) spec.applyDefaultAxisColors();
    if (custom_u) spec.color_u = Eigen::Vector3f(color_u_r, color_u_g, color_u_b);
    if (custom_v) spec.color_v = Eigen::Vector3f(color_v_r, color_v_g, color_v_b);

    g_app->core.upsertViewportGrid(spec);
}
extern "C" EMSCRIPTEN_KEEPALIVE int grid_remove_c(const char* id_utf8) {
    if (!g_app || !g_app->ready || !id_utf8 || !*id_utf8) return 0;
    return g_app->core.removeViewportGrid(id_utf8) ? 1 : 0;
}
extern "C" EMSCRIPTEN_KEEPALIVE void grid_clear_c() {
    if (g_app && g_app->ready) g_app->core.clearViewportGrids();
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_selection_outline_c(int on) {
    if (!g_app || !g_app->ready) return;
    g_app->core.setSelectionOutlineEnabled(on != 0);
    g_app->host.requestFrame();
}
extern "C" EMSCRIPTEN_KEEPALIVE int  ifcv_selection_outline_is_on_c() {
    return (g_app && g_app->ready && g_app->core.selectionOutlineEnabled()) ? 1 : 0;
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_backface_culling_c(int on) {
    if (g_app && g_app->ready) g_app->core.setBackfaceCulling(on != 0);
}
extern "C" EMSCRIPTEN_KEEPALIVE int  ifcv_backface_culling_is_on_c() {
    return (g_app && g_app->ready && g_app->core.backfaceCulling()) ? 1 : 0;
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_section_caps_c(int on) {
    if (g_app && g_app->ready) g_app->core.setSectionCapsEnabled(on != 0);
}
extern "C" EMSCRIPTEN_KEEPALIVE int  ifcv_section_caps_is_on_c() {
    return (g_app && g_app->ready && g_app->core.sectionCapsEnabled()) ? 1 : 0;
}
// hatch: 0 none, 1 diagonal, 2 cross. Sizes in CSS pixels; colours are sRGB
// with straight alpha, 0..1.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_section_cap_style_c(
        int hatch, float spacing_px, float line_width_px,
        float hatch_r, float hatch_g, float hatch_b, float hatch_a,
        float fill_r, float fill_g, float fill_b, float fill_a,
        float outline_width_px,
        float outline_r, float outline_g, float outline_b, float outline_a) {
    if (!g_app || !g_app->ready) return;
    SectionCapStyle s;
    s.hatch         = hatch == 0 ? SectionCapStyle::Hatch::None
                    : hatch == 2 ? SectionCapStyle::Hatch::Cross
                                 : SectionCapStyle::Hatch::Diagonal;
    s.spacing_px    = spacing_px;
    s.line_width_px = line_width_px;
    s.hatch_color[0] = hatch_r; s.hatch_color[1] = hatch_g; s.hatch_color[2] = hatch_b; s.hatch_color[3] = hatch_a;
    s.fill_color[0]  = fill_r;  s.fill_color[1]  = fill_g;  s.fill_color[2]  = fill_b;  s.fill_color[3]  = fill_a;
    s.outline_width_px = outline_width_px;
    s.outline_color[0] = outline_r; s.outline_color[1] = outline_g; s.outline_color[2] = outline_b; s.outline_color[3] = outline_a;
    g_app->core.setSectionCapStyle(s);
}

// ===========================================================================
// Scripting API (web/ifcviewer.js wraps these into the IfcViewer object)
// ===========================================================================
//
// Arrays cross the boundary as (pointer, count) into the wasm heap; JS
// allocates with _malloc, fills HEAPU32, calls, frees. The getters follow the
// "ask twice" convention: they always return the TOTAL count and fill at most
// `max` entries, so a caller can size a buffer with (null, 0) and call again.
// Ids are object_ids — globally unique across federated models. The JS layer
// maps IFC GUIDs onto them from the element table (ifcv_request_objects_c).

// Camera state, as 9 floats: target xyz, distance, yaw°, pitch°, eye xyz. Eye
// comes from the core rather than being re-derived in JS, so the orbit
// convention has exactly one definition.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_get_camera_c(float* out) {
    if (!g_app || !g_app->ready || !out) return;
    const ViewportCore::CameraState s = g_app->core.cameraState();
    const Eigen::Vector3f eye = g_app->core.cameraEye();
    out[0] = s.target.x(); out[1] = s.target.y(); out[2] = s.target.z();
    out[3] = s.distance;   out[4] = s.yaw;        out[5] = s.pitch;
    out[6] = eye.x();      out[7] = eye.y();      out[8] = eye.z();
}
// ---- Measure -------------------------------------------------------------
// The surface under a canvas point (CSS px), for the page's measure tool:
// the same async pick as the section tool (exact point and normal from the
// pick MRTs). The answer comes back through
// Module.__ifcvOnSurfacePick(token, found, objectId, x, y, z, nx, ny, nz).
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_pick_surface_c(int token, float css_x, float css_y) {
    auto answer = [token](const ViewportCore::SurfaceHit& hit) {
        EM_ASM({ if (Module.__ifcvOnSurfacePick) Module.__ifcvOnSurfacePick($0, $1, $2 >>> 0, $3, $4, $5, $6, $7, $8); },
               token, hit.found ? 1 : 0, hit.object_id,
               hit.world_pos.x(), hit.world_pos.y(), hit.world_pos.z(),
               hit.world_normal.x(), hit.world_normal.y(), hit.world_normal.z());
    };
    if (!g_app || !g_app->ready) { answer(ViewportCore::SurfaceHit{}); return; }
    const double dpr = emscripten_get_device_pixel_ratio();
    const int px = int(css_x * dpr), py = int(css_y * dpr);
    queueUserPick(g_app, [px, py, answer] {
        g_app->core.pickSurfaceAtAsync(px, py, [answer](ViewportCore::SurfaceHit hit) {
            answer(hit);
            pickDone(g_app);
        });
    });
}
// The length tool's readout of n points (xyz each) and, when `normals` is not
// null, their surface normals: measure::lengthReadout as JSON. The string
// stays valid until the next call.
extern "C" EMSCRIPTEN_KEEPALIVE const char* ifcv_measure_c(const float* points,
                                                           const float* normals, int n) {
    static std::string json;
    std::vector<measure::Vec3> pts, nrm;
    for (int i = 0; i < n; ++i) {
        pts.push_back({points[3 * i], points[3 * i + 1], points[3 * i + 2]});
        if (normals) nrm.push_back({normals[3 * i], normals[3 * i + 1], normals[3 * i + 2]});
    }
    json = measure::toJson(measure::lengthReadout(pts, nrm));
    return json.c_str();
}
// Total volume in m³ of the objects' meshes (the mesh-local volume times the
// placement's scale), as the desktop volume tool reports it.
extern "C" EMSCRIPTEN_KEEPALIVE double ifcv_volume_c(const std::uint32_t* ids, int n) {
    if (!g_app || !g_app->ready || n <= 0) return 0.0;
    return g_app->core.volumeOfObjects(std::vector<std::uint32_t>(ids, ids + n));
}

// CSS pixels of a world point on the canvas, y down. Returns 0 when the point
// is behind the camera. World (0,0,0) is the axes intersection. The survey
// point is the false origin in metres, so a host pins its readout there.
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_project_world_c(float x, float y, float z,
                                                         float* out) {
    if (!g_app || !g_app->ready || !out) return 0;
    float css_x = 0.0f, css_y = 0.0f;
    if (!g_app->core.projectWorldToCss(x, y, z, css_x, css_y)) return 0;
    out[0] = css_x;
    out[1] = css_y;
    return 1;
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_camera_c(float tx, float ty, float tz,
                                                       float dist, float yaw, float pitch) {
    if (!g_app || !g_app->ready) return;
    g_app->core.setCamera(tx, ty, tz, dist, yaw, pitch);
}
// Vertical field of view in degrees; see ViewportCore::setCameraFovY.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_fov_c(float fov_deg) {
    if (!g_app || !g_app->ready) return;
    g_app->core.setCameraFovY(fov_deg);
}
extern "C" EMSCRIPTEN_KEEPALIVE float ifcv_get_fov_c() {
    if (!g_app || !g_app->ready) return 45.0f;
    return g_app->core.cameraFovY();
}
// toggleProjection is the only projection mutator in the core; drive it to the
// requested state so JS doesn't have to read-then-toggle.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_ortho_c(int on) {
    if (!g_app || !g_app->ready) return;
    if (bool(on) != g_app->core.projectionOrtho()) g_app->core.toggleProjection();
}

// Background colour, RGBA in [0..1]. Alpha 0 clears the canvas to nothing, so
// whatever the host page has stacked behind it shows through. See
// ViewportCore::setBackgroundColor.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_background_c(float r, float g,
                                                           float b, float a) {
    if (!g_app || !g_app->ready) return;
    g_app->core.setBackgroundColor(r, g, b, a);
}

// ---- Render modes, shading, edges, ambient occlusion ----------------------
// See ViewportCore::setRenderMode. Settings cross as flat float arrays so a
// partial update can be merged on the JS side (get, patch, set):
//   shading: [surface, base r, g, b, linear, exposure, tone_map,
//             key dir x, y, z, fill dir x, y, z,
//             key, fill, ambient intensity, sky r, g, b, ground r, g, b]  (22)
//   edges:   [enabled, mode, r, g, b, opacity, width_px, crease_deg,
//             antialias]                                                     (9)
//   ao:      [enabled, radius, intensity, bias]                            (4)
// Mode: 0 shaded, 1 shaded + edges, 2 technical, 3 clay, 4 x-ray.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_render_mode_c(int mode) {
    if (!g_app || !g_app->ready || mode < 0 || mode > 4) return;
    g_app->core.setRenderMode(ViewportCore::RenderMode(mode));
}
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_get_render_mode_c() {
    return (g_app && g_app->ready) ? int(g_app->core.renderMode()) : 0;
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_get_shading_c(float* out) {
    if (!g_app || !g_app->ready) return;
    const ViewportCore::ShadingSettings& s = g_app->core.shading();
    const float v[23] = {
        float(int(s.surface)), s.base_color[0], s.base_color[1], s.base_color[2],
        s.linear ? 1.0f : 0.0f, s.exposure, float(int(s.tone_map)),
        s.key_dir[0], s.key_dir[1], s.key_dir[2],
        s.fill_dir[0], s.fill_dir[1], s.fill_dir[2],
        s.key_intensity, s.fill_intensity, s.ambient_intensity,
        s.sky_color[0], s.sky_color[1], s.sky_color[2],
        s.ground_color[0], s.ground_color[1], s.ground_color[2],
        s.smooth_normals ? 1.0f : 0.0f,
    };
    std::memcpy(out, v, sizeof(v));
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_shading_c(const float* v) {
    if (!g_app || !g_app->ready) return;
    ViewportCore::ShadingSettings s;
    s.surface = ViewportCore::SurfaceStyle(std::clamp(int(v[0]), 0, 2));
    for (int i = 0; i < 3; ++i) {
        s.base_color[i]   = v[1 + i];
        s.key_dir[i]      = v[7 + i];
        s.fill_dir[i]     = v[10 + i];
        s.sky_color[i]    = v[16 + i];
        s.ground_color[i] = v[19 + i];
    }
    s.linear   = v[4] != 0.0f;
    s.exposure = v[5];
    s.tone_map = ViewportCore::ToneMap(std::clamp(int(v[6]), 0, 2));
    s.key_intensity     = v[13];
    s.fill_intensity    = v[14];
    s.ambient_intensity = v[15];
    s.smooth_normals    = v[22] != 0.0f;
    g_app->core.setShading(s);
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_get_edges_c(float* out) {
    if (!g_app || !g_app->ready) return;
    const ViewportCore::EdgeSettings& e = g_app->core.edges();
    const float v[9] = { e.enabled ? 1.0f : 0.0f, float(int(e.mode)),
                         e.color[0], e.color[1], e.color[2],
                         e.opacity, e.width_px, e.crease_deg,
                         e.antialias ? 1.0f : 0.0f };
    std::memcpy(out, v, sizeof(v));
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_edges_c(const float* v) {
    if (!g_app || !g_app->ready) return;
    ViewportCore::EdgeSettings e;
    e.enabled = v[0] != 0.0f;
    e.mode    = ViewportCore::EdgeMode(std::clamp(int(v[1]), 0, 1));
    for (int i = 0; i < 3; ++i) e.color[i] = v[2 + i];
    e.opacity    = v[5];
    e.width_px   = v[6];
    e.crease_deg = v[7];
    e.antialias  = v[8] != 0.0f;
    g_app->core.setEdges(e);
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_get_ao_c(float* out) {
    if (!g_app || !g_app->ready) return;
    const ViewportCore::AoSettings& a = g_app->core.ambientOcclusion();
    const float v[4] = { a.enabled ? 1.0f : 0.0f, a.radius, a.intensity, a.bias };
    std::memcpy(out, v, sizeof(v));
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_ao_c(const float* v) {
    if (!g_app || !g_app->ready) return;
    ViewportCore::AoSettings a;
    a.enabled   = v[0] != 0.0f;
    a.radius    = v[1];
    a.intensity = v[2];
    a.bias      = v[3];
    g_app->core.setAmbientOcclusion(a);
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_get_shadows_c(float* out) {
    if (!g_app || !g_app->ready) return;
    const ViewportCore::ShadowSettings& sh = g_app->core.shadows();
    const float v[8] = { sh.enabled ? 1.0f : 0.0f, float(sh.resolution), sh.strength,
                         sh.softness, sh.normal_bias, sh.view_extent, sh.view_min, sh.view_depth };
    std::memcpy(out, v, sizeof(v));
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_oit_c(int on) {
    if (g_app && g_app->ready) g_app->core.setOrderIndependentTransparency(on != 0);
}
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_get_oit_c() {
    return (g_app && g_app->ready && g_app->core.orderIndependentTransparency()) ? 1 : 0;
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_get_sky_c(float* out) {
    if (!g_app || !g_app->ready) return;
    const ViewportCore::SkySettings& s = g_app->core.sky();
    const float v[10] = { s.enabled ? 1.0f : 0.0f,
                          s.zenith[0], s.zenith[1], s.zenith[2],
                          s.horizon[0], s.horizon[1], s.horizon[2],
                          s.nadir[0], s.nadir[1], s.nadir[2] };
    std::memcpy(out, v, sizeof(v));
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_sky_c(const float* v) {
    if (!g_app || !g_app->ready) return;
    ViewportCore::SkySettings s;
    s.enabled = v[0] != 0.0f;
    for (int i = 0; i < 3; ++i) {
        s.zenith[i]  = v[1 + i];
        s.horizon[i] = v[4 + i];
        s.nadir[i]   = v[7 + i];
    }
    g_app->core.setSky(s);
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_get_ground_c(float* out) {
    if (!g_app || !g_app->ready) return;
    const ViewportCore::GroundSettings& g = g_app->core.ground();
    const float v[4] = { g.enabled ? 1.0f : 0.0f, g.height, g.extent, g.opacity };
    std::memcpy(out, v, sizeof(v));
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_ground_c(const float* v) {
    if (!g_app || !g_app->ready) return;
    ViewportCore::GroundSettings g;
    g.enabled = v[0] != 0.0f;
    g.height  = v[1];
    g.extent  = v[2];
    g.opacity = v[3];
    g_app->core.setGround(g);
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_shadows_c(const float* v) {
    if (!g_app || !g_app->ready) return;
    ViewportCore::ShadowSettings sh;
    sh.enabled     = v[0] != 0.0f;
    sh.resolution  = int(v[1]);
    sh.strength    = v[2];
    sh.softness    = v[3];
    sh.normal_bias = v[4];
    sh.view_extent = v[5];
    sh.view_min    = v[6];
    sh.view_depth  = v[7];
    g_app->core.setShadows(sh);
}

// Offscreen snapshot at width × height device pixels. use_view_background 0
// clears with (r, g, b, a) instead (sRGB in [0..1]; a = 0 is transparent).
// Rows and completion come back through Module.__ifcvOnSnapshotRows /
// __ifcvOnSnapshotDone, keyed by `token`. See ViewportCore::requestSnapshot.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_snapshot_c(int token, int width, int height,
                                                     int use_view_background,
                                                     float r, float g, float b, float a,
                                                     int timeout_ms, int samples) {
    if (!g_app || !g_app->ready) {
        EM_ASM({
            if (Module.__ifcvOnSnapshotDone) Module.__ifcvOnSnapshotDone($0, 0, $1, $2);
        }, token, width, height);
        return;
    }
    ViewportCore::SnapshotRequest req;
    req.token  = token;
    req.width  = width;
    req.height = height;
    req.use_view_background = use_view_background != 0;
    req.background[0] = r;
    req.background[1] = g;
    req.background[2] = b;
    req.background[3] = a;
    if (timeout_ms > 0) req.timeout_ms = timeout_ms;
    req.samples = std::clamp(samples, 1, 64);
    g_app->core.requestSnapshot(req);
}

// Mouse navigation scheme: "blender" | "rhino" | "revit" | "web". The preset
// only rewrites the button/modifier table classifyPress reads, so unlike the
// rest of the scripting API it does not need the GPU app to be live — a host
// page can pick its scheme the moment the module resolves. Unknown names fall
// back to blender inside the core; web/ifcviewer.js rejects them before they
// get here so a typo is an error rather than a silent scheme change.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_nav_preset_c(const char* name) {
    if (!g_app || !name) return;
    g_app->core.setNavPreset(name);
}

// Selection.
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_get_selection_c(std::uint32_t* out, int max) {
    if (!g_app || !g_app->ready) return 0;
    return fillIdsAscending(g_app->core.selection().selectionIds(), out, max);
}
extern "C" EMSCRIPTEN_KEEPALIVE std::uint32_t ifcv_get_active_object_c() {
    return (g_app && g_app->ready) ? g_app->core.selection().activeId() : 0u;
}

// Assemblies for the click / Shift+click selection, per key (a source id).
// Group i has parent parents[i] (-1 = root) and counts[i] object ids, taken
// in order from `ids`. n_groups == 0 clears the key.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_selection_groups_c(int key, int n_groups,
                                                                 const int* parents,
                                                                 const std::uint32_t* counts,
                                                                 const std::uint32_t* ids,
                                                                 int n_ids) {
    if (!g_app || !g_app->ready) return;
    std::vector<SelectionGroups::Group> groups(std::size_t(std::max(0, n_groups)));
    const std::size_t total = std::size_t(std::max(0, n_ids));
    std::size_t at = 0;
    for (std::size_t i = 0; i < groups.size(); ++i) {
        groups[i].parent = parents ? parents[i] : -1;
        const std::size_t n = counts ? counts[i] : 0;
        for (std::size_t k = 0; k < n && at < total; ++k)
            groups[i].objects.push_back(ids[at++]);
    }
    g_app->core.setSelectionGroups(key, std::move(groups));
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_clear_selection_groups_c(int key) {
    if (!g_app || !g_app->ready) return;
    g_app->core.clearSelectionGroups(key);
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_assembly_selection_c(int on) {
    if (!g_app || !g_app->ready) return;
    g_app->core.setAssemblySelection(on != 0);
}
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_get_assembly_selection_c() {
    return (g_app && g_app->ready && g_app->core.assemblySelection()) ? 1 : 0;
}
// The levels under `object_id`, outermost first, flattened as
// [n, ids..., n, ids..., ...]. Returns the total u32 count (ask twice).
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_selection_levels_c(std::uint32_t object_id,
                                                            std::uint32_t* out, int max) {
    if (!g_app || !g_app->ready) return 0;
    std::vector<std::uint32_t> flat;
    for (const auto& level : g_app->core.selectionLevels(object_id)) {
        flat.push_back(std::uint32_t(level->size()));
        flat.insert(flat.end(), level->begin(), level->end());
    }
    const int n = std::min(int(flat.size()), std::max(0, max));
    if (out && n > 0) std::copy_n(flat.begin(), n, out);
    return int(flat.size());
}
// mode: 0 replace (n == 0 clears), 1 add, 2 remove. applyMarqueeToSelection is
// the core's selection primitive and already means exactly this.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_apply_selection_c(const std::uint32_t* ids,
                                                            int n, int mode) {
    if (!g_app || !g_app->ready) return;
    g_app->core.applyMarqueeToSelection(idsFrom(ids, n), mode == 1, mode == 2);
}

// Per-object visibility. show_all_c / hide_all_c above cover the bulk cases.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_visible_c(const std::uint32_t* ids,
                                                        int n, int visible) {
    if (!g_app || !g_app->ready) return;
    g_app->core.setObjectsVisible(idsFrom(ids, n), visible != 0);
}
// Take objects out of the scene for good (see ViewportCore::removeObjects).
// Returns how many models that left empty were dropped with their GPU memory.
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_remove_objects_c(const std::uint32_t* ids, int n) {
    if (!g_app || !g_app->ready) return 0;
    const std::vector<std::uint32_t> emptied = g_app->core.removeObjects(idsFrom(ids, n));
    for (std::uint32_t session_model_id : emptied) g_app->federation.forgetModel(session_model_id);
    return int(emptied.size());
}
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_get_hidden_c(std::uint32_t* out, int max) {
    if (!g_app || !g_app->ready) return 0;
    return fillIdsAscending(g_app->core.hiddenIds(), out, max);
}

// Colour override. rgba8 is packed 0xAABBGGRR; 0 restores the baked colour.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_color_c(const std::uint32_t* ids, int n,
                                                      std::uint32_t rgba8) {
    if (!g_app || !g_app->ready) return;
    g_app->core.setObjectsColor(idsFrom(ids, n), rgba8);
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_clear_colors_c() {
    if (g_app && g_app->ready) g_app->core.clearObjectColors();
}
// Packed surface finish; see ViewportCore::setObjectsMaterial.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_material_c(const std::uint32_t* ids, int n,
                                                         std::uint32_t material) {
    if (!g_app || !g_app->ready) return;
    g_app->core.setObjectsMaterial(idsFrom(ids, n), material);
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_clear_materials_c() {
    if (g_app && g_app->ready) g_app->core.clearObjectMaterials();
}
// World offset in metres; see ViewportCore::setObjectsOffset.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_offset_c(const std::uint32_t* ids, int n,
                                                       float dx, float dy, float dz) {
    if (!g_app || !g_app->ready) return;
    g_app->core.setObjectsOffset(idsFrom(ids, n), dx, dy, dz);
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_clear_offsets_c() {
    if (g_app && g_app->ready) g_app->core.clearObjectOffsets();
}
// A turn about an axis through a world point, angle in radians; see
// ViewportCore::setObjectsRotation.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_rotation_c(const std::uint32_t* ids, int n,
                                                         float ox, float oy, float oz,
                                                         float ax, float ay, float az,
                                                         float angle_rad) {
    if (!g_app || !g_app->ready) return;
    const float origin[3] = {ox, oy, oz};
    const float axis[3]   = {ax, ay, az};
    g_app->core.setObjectsRotation(idsFrom(ids, n), origin, axis, angle_rad);
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_clear_rotations_c() {
    if (g_app && g_app->ready) g_app->core.clearObjectRotations();
}
// 4D schedule: `count` records of five 32-bit words each:
//   object id (u32), start (f32), finish (f32), kind | effect << 4 (u32),
//   colour (rgba8 u32).
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_schedule_c(const std::uint32_t* words, int count) {
    if (!g_app || !g_app->ready) return;
    std::vector<ViewportCore::ScheduleEntry> entries(std::size_t(std::max(count, 0)));
    for (int i = 0; i < count; ++i) {
        const std::uint32_t* w = words + std::size_t(i) * 5;
        ViewportCore::ScheduleEntry& e = entries[std::size_t(i)];
        e.object_id = w[0];
        std::memcpy(&e.start, &w[1], 4);
        std::memcpy(&e.finish, &w[2], 4);
        e.kind   = ViewportCore::ScheduleKind(std::min<std::uint32_t>(w[3] & 0xFu, 3u));
        e.effect = ViewportCore::ScheduleEffect(std::min<std::uint32_t>((w[3] >> 4) & 0xFu, 2u));
        e.color  = w[4];
    }
    g_app->core.setSchedule(entries);
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_schedule_time_c(float t) {
    if (g_app && g_app->ready) g_app->core.setScheduleTime(t);
}
// A negative value keeps that option as it is.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_schedule_options_c(float ghost_alpha, float drop_height) {
    if (!g_app || !g_app->ready) return;
    ViewportCore::ScheduleOptions o = g_app->core.scheduleOptions();
    if (ghost_alpha >= 0.0f) o.ghost_alpha = ghost_alpha;
    if (drop_height >= 0.0f) o.drop_height = drop_height;
    g_app->core.setScheduleOptions(o);
}

// ---- Federation ---------------------------------------------------------
//
// The concepts an .ifcfed carries, minus the file format: a federation unit, a
// false origin, and a per-model transform + display name. A host page that
// wants to read .ifcfed JSON (or a cloud manifest) parses it in JS and drives
// these. Models are addressed by the JS source id — the value registered
// before loading — so a transform can be set before the model has streamed.
//
// Angles are degrees, xyz/b/pivot are in the federation unit and `a` is in the
// model's project or map unit depending on a_frame, matching the desktop
// authoring model exactly (see FederationMath.h).

// Federation unit, e.g. ("METRE","") or ("foot",""), or ("METRE","MILLI").
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_federation_unit_c(const char* name,
                                                                const char* prefix) {
    if (!g_app || !name) return;
    FederationConfig cfg;
    cfg.unit_name   = name;
    cfg.unit_prefix = prefix ? prefix : "";
    g_app->federation.setConfig(cfg);
}

// Nominate xyz (federation unit) as the origin, with an optional grid-north
// heading. Setting this suppresses the automatic first-model guess.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_false_origin_c(double x, double y, double z,
                                                             double rz_deg) {
    if (!g_app) return;
    FederatedFalseOrigin origin;
    origin.xyz    = Eigen::Vector3d(x, y, z);
    origin.rz_deg = rz_deg;
    g_app->federation.setFalseOrigin(origin);
}

// Reads back the active origin — including one the guess produced — as
// [x, y, z, rz_deg, explicit]. `explicit` is 1 when a host set it.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_get_false_origin_c(double* out) {
    if (!g_app || !out) return;
    const FederatedFalseOrigin& o = g_app->federation.falseOrigin();
    out[0] = o.xyz.x(); out[1] = o.xyz.y(); out[2] = o.xyz.z();
    out[3] = o.rz_deg;
    out[4] = g_app->federation.falseOriginIsExplicit() ? 1.0 : 0.0;
}

// Back to the automatic origin; see WebFederation::clearFalseOrigin.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_clear_false_origin_c() {
    if (g_app) g_app->federation.clearFalseOrigin();
}

// Where world 0, 0, 0 is drawn, in viewer metres: [x, y, z].
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_world_origin_c(double* out) {
    if (!g_app || !out) return;
    const Eigen::Vector3d p = g_app->federation.worldOriginInViewer();
    out[0] = p.x(); out[1] = p.y(); out[2] = p.z();
}

// "Rotate about pivot, then translate so point a lands on point b."
// a_frame: 0 = ModelLocal (a is pre-CoordinateOperation, project units),
//          1 = ModelGlobal (a is post-CoordinateOperation, map units).
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_model_transform_c(
        int source_id, int a_frame,
        double ax, double ay, double az,
        double bx, double by, double bz,
        double rx, double ry, double rz,
        double px, double py, double pz) {
    if (!g_app) return;
    ModelTransformation xf;
    xf.a_frame  = (a_frame == 0) ? AFrame::ModelLocal : AFrame::ModelGlobal;
    xf.a        = Eigen::Vector3d(ax, ay, az);
    xf.b        = Eigen::Vector3d(bx, by, bz);
    xf.rxyz_deg = Eigen::Vector3d(rx, ry, rz);
    xf.pivot    = Eigen::Vector3d(px, py, pz);
    g_app->federation.setModelTransformation(source_id, xf);
}

extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_clear_model_transform_c(int source_id) {
    if (g_app) g_app->federation.clearModelTransformation(source_id);
}

extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_model_name_c(int source_id, const char* name) {
    if (g_app && name) g_app->federation.setModelName(source_id, name);
}

// The model's CoordinateOperation as baked into its .ifcview, so a host can see
// what georeferencing a model actually carries: out[0] is 1 when the model has
// one, out[1..16] the 4x4 in metres (column-major), out[17] the project length
// unit scale and out[18] the map unit scale. Returns 0 when the source has not
// finished loading.
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_get_model_georef_c(int source_id, double* out) {
    if (!g_app || !out) return 0;
    const std::uint32_t session_model_id = g_app->federation.sessionModelId(source_id);
    if (session_model_id == 0) return 0;
    ModelGeoref georef;
    if (!g_app->core.modelGeoref(session_model_id, georef)) return 0;
    out[0] = georef.has_coordinate_operation ? 1.0 : 0.0;
    const Eigen::Matrix4d& m = georef.coordinate_operation_meters;
    for (int i = 0; i < 16; ++i) out[1 + i] = m.data()[i];
    out[17] = georef.units.project_length_to_meters;
    out[18] = georef.units.map_unit_to_meters;
    return 1;
}

// Every object in the scene, as JSON. Asynchronous: the element tables are
// fetched lazily per model on web (first paint must not wait on them), so this
// makes sure they are all resident and only then hands the page its array via
// Module.__ifcvOnObjects(token, json). `token` correlates the reply with the
// Promise the JS layer is holding.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_request_objects_c(int token) {
    if (!g_app || !g_app->ready) {
        EM_ASM({ if (Module.__ifcvOnObjectsDone) Module.__ifcvOnObjectsDone($0); }, token);
        return;
    }
    g_app->core.loadAllElementMetadataWeb([token](bool) {
        // Partial failures are not fatal: a model whose element block failed to
        // fetch simply contributes no rows, and the rest still resolve.
        //
        // Serialised one model per batch, straight from string-table slices.
        // The whole-scene single-string version materialised three string
        // copies per element plus a scene-sized JSON blob simultaneously —
        // a 400+ MB transient at ~600k elements, and the wasm heap never
        // returns pages, so that peak became the session's floor. Peak is
        // now one model's JSON; the string keeps its capacity across models
        // so it reallocates only up to the largest one.
        std::string json;
        const int model_count = g_app->core.streamingModelCount();
        for (int model_index = 0; model_index < model_count; ++model_index) {
            json.clear();
            json += '[';
            bool first = true;
            g_app->core.visitModelElements(model_index,
                [&](const ViewportCore::ElementSlices& e) {
                    if (!first) json += ',';
                    first = false;
                    json += "{\"objectId\":";
                    json += std::to_string(e.object_id);
                    json += ",\"model\":";
                    json += std::to_string(model_index);
                    json += ",\"sourceId\":";
                    json += std::to_string(e.source_id);
                    json += ",\"guid\":";
                    appendJsonString(json, e.guid, e.guid_len);
                    json += ",\"name\":";
                    appendJsonString(json, e.name, e.name_len);
                    json += ",\"type\":";
                    appendJsonString(json, e.type, e.type_len);
                    json += '}';
                });
            json += ']';
            EM_ASM({ if (Module.__ifcvOnObjectsBatch) Module.__ifcvOnObjectsBatch($0, UTF8ToString($1)); },
                   token, json.c_str());
        }
        EM_ASM({ if (Module.__ifcvOnObjectsDone) Module.__ifcvOnObjectsDone($0); }, token);
    });
}

// Section-cut tool: toggle the drop-a-plane mode, clear all planes, query state.
extern "C" EMSCRIPTEN_KEEPALIVE void toggle_section_c() {
    if (!g_app || !g_app->ready) return;
    g_app->section_tool_active = !g_app->section_tool_active;
    Log::info() << "[section] tool "
                << (g_app->section_tool_active ? "active — click a surface to cut" : "off");
    g_app->host.requestFrame();
}
extern "C" EMSCRIPTEN_KEEPALIVE void clear_section_c() {
    if (g_app && g_app->ready) { g_app->core.clearSectionPlanes(); g_app->host.requestFrame(); }
}
// `count` planes of four floats (nx, ny, nz, d): each cuts away where
// dot(n, p) + d > 0. See ViewportCore::setSectionPlanes.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_section_planes_c(const float* v, int count,
                                                               int show_gizmo) {
    if (!g_app || !g_app->ready) return;
    std::vector<SectionPlane> planes(std::size_t(std::max(count, 0)));
    for (int i = 0; i < count; ++i) {
        planes[std::size_t(i)].n = Eigen::Vector3f(v[i * 4], v[i * 4 + 1], v[i * 4 + 2]);
        planes[std::size_t(i)].d = v[i * 4 + 3];
    }
    g_app->core.setSectionPlanes(planes, show_gizmo != 0);
    g_app->host.requestFrame();
}
// Up to six planes as (nx, ny, nz, d) into `out`; returns the count.
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_get_section_planes_c(float* out) {
    if (!g_app || !g_app->ready) return 0;
    const auto& planes = g_app->core.sectionPlanes();
    const int n = std::min<int>(int(planes.size()), kMaxSectionPlanes);
    for (int i = 0; i < n; ++i) {
        out[i * 4]     = planes[std::size_t(i)].n.x();
        out[i * 4 + 1] = planes[std::size_t(i)].n.y();
        out[i * 4 + 2] = planes[std::size_t(i)].n.z();
        out[i * 4 + 3] = planes[std::size_t(i)].d;
    }
    return n;
}
extern "C" EMSCRIPTEN_KEEPALIVE int section_is_active_c() {
    return (g_app && g_app->ready && g_app->section_tool_active) ? 1 : 0;
}

// id: 0 Front, 1 Back, 2 Left, 3 Right, 4 Top, 5 Bottom.
extern "C" EMSCRIPTEN_KEEPALIVE void standard_view_c(int id) {
    if (!g_app || !g_app->ready || id < 0 || id > 5) return;
    using SV = ViewportCore::StandardView;
    static const SV map[6] = { SV::Front, SV::Back, SV::Left, SV::Right, SV::Top, SV::Bottom };
    g_app->core.setStandardView(map[id]);
    g_app->host.requestFrame();
}

// Streaming progress for the loading bar (the host page (web/ifcviewer.js) polls these each frame).
// total == 0 while still fetching metadata; resident climbs to total as
// geometry chunks arrive.
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_chunks_resident_c() {
    if (!g_app) return 0;
    int resident_chunks = 0, total_chunks = 0;
    g_app->core.streamingProgress(resident_chunks, total_chunks);
    return resident_chunks;
}
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_chunks_total_c() {
    if (!g_app) return 0;
    int resident_chunks = 0, total_chunks = 0;
    g_app->core.streamingProgress(resident_chunks, total_chunks);
    return total_chunks;
}

// Per-model progress for the federation loading panel: how many models are in
// the scene, and the idx-th model's resident/total chunks (idx ordered by load).
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_model_count_c() {
    return g_app ? g_app->core.streamingModelCount() : 0;
}
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_model_resident_c(int idx) {
    if (!g_app) return 0;
    int resident_chunks = 0, total_chunks = 0;
    g_app->core.streamingModelProgress(idx, resident_chunks, total_chunks);
    return resident_chunks;
}
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_model_total_c(int idx) {
    if (!g_app) return 0;
    int resident_chunks = 0, total_chunks = 0;
    g_app->core.streamingModelProgress(idx, resident_chunks, total_chunks);
    return total_chunks;
}

// Combined byte progress for the loading bar: total geometry, bytes the current
// view needs (contribution-culled), and how much of that is loaded. Doubles so
// JS gets exact byte counts well past 2 GB.
extern "C" EMSCRIPTEN_KEEPALIVE double ifcv_bytes_total_c() {
    if (!g_app) return 0.0;
    std::uint64_t total_bytes = 0, needed_bytes = 0, loaded_bytes = 0;
    g_app->core.streamingByteProgress(total_bytes, needed_bytes, loaded_bytes);
    return double(total_bytes);
}
extern "C" EMSCRIPTEN_KEEPALIVE double ifcv_bytes_needed_c() {
    if (!g_app) return 0.0;
    std::uint64_t total_bytes = 0, needed_bytes = 0, loaded_bytes = 0;
    g_app->core.streamingByteProgress(total_bytes, needed_bytes, loaded_bytes);
    return double(needed_bytes);
}
extern "C" EMSCRIPTEN_KEEPALIVE double ifcv_bytes_loaded_c() {
    if (!g_app) return 0.0;
    std::uint64_t total_bytes = 0, needed_bytes = 0, loaded_bytes = 0;
    g_app->core.streamingByteProgress(total_bytes, needed_bytes, loaded_bytes);
    return double(loaded_bytes);
}

// ---- Frame stats + GPU residency ------------------------------------------

// The latest FrameStats as doubles, in this order (see FrameStats.h):
//  0 fps, 1 frame_time_ms, 2 total_objects, 3 visible_objects,
//  4 total_triangles, 5 visible_triangles, 6 draw_calls,
//  7 vram_used_bytes, 8 vram_capacity_bytes, 9 vram_budget_bytes,
// 10 chunks_wanted, 11 chunks_wanted_missing, 12 wanted_missing_bytes.
// Device-wide VRAM is not included: there is no query for it on web.
// Returns the number of values written (0 before the first frame).
constexpr int kFrameStatsValues = 13;
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_get_frame_stats_c(double* out, int capacity) {
    if (!g_app || !out || capacity < kFrameStatsValues) return 0;
    const FrameStats& s = g_app->host.lastFrameStats();
    out[0]  = s.fps;
    out[1]  = s.frame_time_ms;
    out[2]  = s.total_objects;
    out[3]  = s.visible_objects;
    out[4]  = s.total_triangles;
    out[5]  = s.visible_triangles;
    out[6]  = s.gl_draw_calls;
    out[7]  = double(s.vram_used_bytes);
    out[8]  = double(s.vram_capacity_bytes);
    out[9]  = double(s.vram_budget_bytes);
    out[10] = s.chunks_wanted;
    out[11] = s.chunks_wanted_missing;
    out[12] = double(s.wanted_missing_bytes);
    return kFrameStatsValues;
}

// Per-model GPU residency, keyed by source id like the other per-model
// exports. Unload frees everything the model holds on the GPU while it stays
// in the scene; load brings it back (0 if the device cannot fit its buffers).
// Neither touches visibility.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_unload_model_c(int source_id) {
    if (!g_app) return;
    for (std::uint32_t session_model_id : g_app->federation.sessionModelIds(source_id)) {
        g_app->core.unloadModel(session_model_id);
    }
}
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_load_model_c(int source_id) {
    if (!g_app) return 0;
    bool ok = true;
    const auto ids = g_app->federation.sessionModelIds(source_id);
    if (ids.empty()) return 0;
    for (std::uint32_t session_model_id : ids) {
        ok = g_app->core.loadModel(session_model_id) && ok;
    }
    return ok ? 1 : 0;
}
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_model_unloaded_c(int source_id) {
    if (!g_app) return 0;
    const auto ids = g_app->federation.sessionModelIds(source_id);
    if (ids.empty()) return 0;
    for (std::uint32_t session_model_id : ids) {
        if (!g_app->core.isModelUnloaded(session_model_id)) return 0;
    }
    return 1;
}
extern "C" EMSCRIPTEN_KEEPALIVE double ifcv_model_vram_bytes_c(int source_id) {
    if (!g_app) return 0.0;
    double bytes = 0.0;
    for (std::uint32_t session_model_id : g_app->federation.sessionModelIds(source_id)) {
        bytes += double(g_app->core.modelVramBytes(session_model_id));
    }
    return bytes;
}

// Show or hide every session model of a source (it stays loaded).
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_model_hidden_c(int source_id, int hidden) {
    if (!g_app) return;
    for (std::uint32_t session_model_id : g_app->federation.sessionModelIds(source_id)) {
        if (hidden) g_app->core.hideModel(session_model_id);
        else        g_app->core.showModel(session_model_id);
    }
}
// While hidden, stream all of a source's chunks (see ViewportCore::setModelPrefetch).
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_model_prefetch_c(int source_id, int on) {
    if (!g_app) return;
    for (std::uint32_t session_model_id : g_app->federation.sessionModelIds(source_id))
        g_app->core.setModelPrefetch(session_model_id, on != 0);
}
// Chunks of a source on the GPU: out = [resident, total]. total 0: not loaded.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_source_chunks_c(int source_id, int* out) {
    if (!out) return;
    out[0] = out[1] = 0;
    if (!g_app) return;
    for (std::uint32_t session_model_id : g_app->federation.sessionModelIds(source_id)) {
        int r = 0, t = 0;
        g_app->core.modelChunkProgress(session_model_id, r, t);
        out[0] += r; out[1] += t;
    }
}
// Take a source's models out of the scene and free their memory. Returns the
// number of session models removed; 0 while the source is still loading.
extern "C" EMSCRIPTEN_KEEPALIVE int ifcv_remove_model_c(int source_id) {
    if (!g_app) return 0;
    const auto ids = g_app->federation.sessionModelIds(source_id);
    for (std::uint32_t session_model_id : ids) {
        g_app->streams.erase(session_model_id);
        g_app->core.removeModel(session_model_id);
        g_app->federation.forgetModel(session_model_id);
    }
    return int(ids.size());
}
// Column-major 4x4 matrices (16 doubles, metres), see WebFederation.
// A null model matrix clears it.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_model_matrix_c(int source_id, const double* m) {
    if (!g_app) return;
    if (!m) { g_app->federation.clearModelTransformation(source_id); return; }
    g_app->federation.setModelMatrix(source_id, Eigen::Map<const Eigen::Matrix4d>(m));
}
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_false_origin_matrix_c(const double* m) {
    if (!g_app || !m) return;
    g_app->federation.setFalseOriginMatrix(Eigen::Map<const Eigen::Matrix4d>(m));
}
// Draw a share (0..1) of a source's pixels in a dither pattern; other_half
// takes the other pixels. share < 0: drawn in full (ViewportCore::setModelFade).
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_model_fade_c(int source_id, float share, int other_half) {
    if (!g_app) return;
    for (std::uint32_t session_model_id : g_app->federation.sessionModelIds(source_id))
        g_app->core.setModelFade(session_model_id, share, other_half != 0);
}
// Planet rim glow and haze: v = [cx, cy, cz, radius, thickness, strength,
// r, g, b] (centre in viewer coordinates, metres; colour sRGB 0..1).
// radius 0 turns it off.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcv_set_atmosphere_c(const float* v) {
    if (!g_app || !v) return;
    ViewportCore::AtmosphereSettings a;
    for (int i = 0; i < 3; ++i) { a.center[i] = v[i]; a.color[i] = v[6 + i]; }
    a.radius = v[3]; a.thickness = v[4]; a.strength = v[5];
    g_app->core.setAtmosphere(a);
}

// ---- Tile world -------------------------------------------------------------
// A 2D grid-locked adventure layer drawn instead of the 3D scene while enabled.
// See src/ifcviewer/TileWorld.h for the model; web/tileworld.js wraps these.

extern "C" EMSCRIPTEN_KEEPALIVE void tw_enable_c(int on) {
    if (!g_app) return;
    g_app->core.tileWorld().setEnabled(on != 0);
    g_app->core.tileWorld().setButtons(0);
    g_app->host.requestFrame();
}
extern "C" EMSCRIPTEN_KEEPALIVE void tw_set_screen_c(int w, int h, int tile_px) {
    if (!g_app) return;
    g_app->core.tileWorld().setTileSize(tile_px);
    g_app->core.tileWorld().setScreen(w, h);
}
extern "C" EMSCRIPTEN_KEEPALIVE void tw_set_atlas_c(const std::uint8_t* rgba, int w, int h) {
    if (!g_app || !g_app->ready) return;
    g_app->core.tileWorldRenderer().setAtlas(rgba, w, h);
    g_app->core.tileWorld().setAtlasSize(w, h);
}
extern "C" EMSCRIPTEN_KEEPALIVE void tw_set_map_c(int w, int h, const std::uint16_t* ground,
                                                  const std::uint16_t* fg, const std::uint8_t* flags,
                                                  int border_tile) {
    if (!g_app) return;
    g_app->core.tileWorld().setMap(w, h, ground, fg, flags, std::uint16_t(border_tile));
}
extern "C" EMSCRIPTEN_KEEPALIVE void tw_set_cell_c(int x, int y, int ground, int fg, int flags) {
    if (!g_app) return;
    g_app->core.tileWorld().setCell(x, y, std::uint16_t(ground), std::uint16_t(fg), std::uint8_t(flags));
}
extern "C" EMSCRIPTEN_KEEPALIVE void tw_set_region_c(int x, int y, int w, int h, int border_tile) {
    if (g_app) g_app->core.tileWorld().setRegion(x, y, w, h, std::uint16_t(border_tile));
}
extern "C" EMSCRIPTEN_KEEPALIVE void tw_set_tile_anim_c(int base, int frames, int period) {
    if (!g_app) return;
    g_app->core.tileWorld().setTileAnimation(std::uint16_t(base), frames, period);
}
extern "C" EMSCRIPTEN_KEEPALIVE int tw_spawn_actor_c(int x, int y, int sprite_base, int facing, int behavior) {
    if (!g_app) return -1;
    return g_app->core.tileWorld().spawnActor(x, y, sprite_base, tw::Dir(facing & 3),
                                              tw::Behavior(std::clamp(behavior, 0, 2)));
}
extern "C" EMSCRIPTEN_KEEPALIVE void tw_clear_actors_c() {
    if (g_app) g_app->core.tileWorld().clearActors();
}
extern "C" EMSCRIPTEN_KEEPALIVE void tw_add_warp_c(int sx, int sy, int dx, int dy, int facing) {
    if (g_app) g_app->core.tileWorld().addWarp(tw::Warp{sx, sy, dx, dy, tw::Dir(facing & 3)});
}
extern "C" EMSCRIPTEN_KEEPALIVE void tw_clear_warps_c() {
    if (g_app) g_app->core.tileWorld().clearWarps();
}
extern "C" EMSCRIPTEN_KEEPALIVE void tw_teleport_c(int x, int y, int facing) {
    if (g_app) g_app->core.tileWorld().teleportPlayer(x, y, tw::Dir(facing & 3));
}
extern "C" EMSCRIPTEN_KEEPALIVE void tw_set_buttons_c(int buttons) {
    if (g_app) g_app->core.tileWorld().setButtons(std::uint32_t(buttons));
}
// opts: 0 camera mode (0 follow, 1 snap), 1 clamp, 2 palette (0 original,
// 1 green, 2 grey), 3 LCD grid, 4 collision debug, 5 sprite lift px, 6 shadow
// tile, 7 paused, 8 native keyboard (window-wide keys), 9 fixed zoom scale
// (0 = fit 160x144, and the screen goes back to 160x144)
extern "C" EMSCRIPTEN_KEEPALIVE void tw_set_option_c(int key, int value) {
    if (!g_app) return;
    tw::TileWorld& w = g_app->core.tileWorld();
    TileWorldRenderer& r = g_app->core.tileWorldRenderer();
    switch (key) {
        case 0: w.setCameraMode(value ? tw::CameraMode::Snap : tw::CameraMode::Follow); break;
        case 1: w.setCameraClamp(value != 0); break;
        case 2: r.setPalette(value); break;
        case 3: r.setLcdGrid(value != 0); break;
        case 4: w.setDebugCollision(value != 0); break;
        case 5: w.setSpriteLift(value); break;
        case 6: w.setShadowTile(value); break;
        case 7: w.setPaused(value != 0); break;
        case 8: g_tw_native_keys = (value != 0); if (!value) w.setButtons(0); break;
        case 9: r.setFixedScale(value); if (value <= 0) w.setScreen(160, 144); break;
        default: break;
    }
}
extern "C" EMSCRIPTEN_KEEPALIVE void tw_place_actor_c(int index, int x, int y, int facing,
                                                      int behavior, int radius) {
    if (!g_app) return;
    g_app->core.tileWorld().placeActor(index, x, y, tw::Dir(facing & 3),
                                       tw::Behavior(std::clamp(behavior, 0, 2)), radius);
}
// out[5*max]: per actor cx, cy, pixel x, pixel y, facing. Returns the count.
extern "C" EMSCRIPTEN_KEEPALIVE int tw_get_actors_c(int* out, int max) {
    if (!g_app || !out) return 0;
    const tw::TileWorld& w = g_app->core.tileWorld();
    const auto& actors = w.actors();
    const int n = std::min(int(actors.size()), max);
    for (int i = 0; i < n; ++i) {
        int px, py;
        w.actorPixelPos(i, px, py);
        out[i * 5 + 0] = actors[size_t(i)].cx;
        out[i * 5 + 1] = actors[size_t(i)].cy;
        out[i * 5 + 2] = px;
        out[i * 5 + 3] = py;
        out[i * 5 + 4] = int(actors[size_t(i)].facing);
    }
    return n;
}
// out[8]: scale, offset x, offset y (device px), native screen w, h, tile px,
// map w, map h. With the camera from tw_get_state_c, world pixel (x, y) lands
// at offset + (x - cam) * scale in canvas backing-store pixels.
extern "C" EMSCRIPTEN_KEEPALIVE void tw_get_view_c(int* out) {
    if (!g_app || !out) return;
    const tw::TileWorld& w = g_app->core.tileWorld();
    const TileWorldRenderer::View v = g_app->core.tileWorldRenderer().lastView();
    out[0] = v.scale; out[1] = v.offset_x; out[2] = v.offset_y;
    out[3] = w.screenW(); out[4] = w.screenH(); out[5] = w.tileSize();
    out[6] = w.mapW(); out[7] = w.mapH();
}

// out[10]: cx, cy, facing, moving, cam_x, cam_y, cell flags, steps taken,
// event mask (1 << tw::Event) since the previous call, last actor talked to.
extern "C" EMSCRIPTEN_KEEPALIVE void tw_get_state_c(int* out) {
    if (!g_app || !out) return;
    tw::TileWorld& w = g_app->core.tileWorld();
    const tw::PlayerState s = w.playerState();
    int talked = -1;
    const std::uint32_t events = w.takeEvents(talked);
    out[0] = s.cx; out[1] = s.cy; out[2] = s.facing; out[3] = s.moving ? 1 : 0;
    out[4] = s.cam_x; out[5] = s.cam_y; out[6] = s.cell_flags; out[7] = s.steps_taken;
    out[8] = int(events); out[9] = talked;
}

int main(int /*argc*/, char** /*argv*/) {
    Log::info() << "ifcviewer-web: starting";
    // Point the "!canvas" target (kCanvasSelector) at this instance's canvas
    // before anything looks it up.
    EM_ASM({ specialHTMLTargets["!canvas"] = Module['canvas']; });
    g_app = new AppState();
    // Default to the web mouse scheme: LMB orbit, MMB pan, RMB select/marquee.
    // Host pages override it with ifcv_set_nav_preset_c (IfcViewer.create's
    // `navPreset` option) — e.g. "blender" for MMB-orbit.
    g_app->core.setNavPreset("web");
    AppState* const app = g_app;
    g_app->core.initWgpuAsyncWeb([app](bool ok) {
        // ifcv_destroy_c ran while the device was being requested: release
        // what arrived since.
        if (g_app != app) {
            app->core.shutdown();
            return;
        }
        if (!ok) {
            Log::warn() << "ifcviewer-web: wgpu init failed";
            return;
        }
        if (!g_app->core.buildPipelines()) {
            Log::warn() << "ifcviewer-web: buildPipelines failed";
            return;
        }
        // HiZ + edge + pick pipelines: built up-front to match the
        // desktop path. ViewportCore::shutdown expects each resource
        // to be either constructed or null, so building them all here
        // keeps teardown symmetric.
        g_app->core.buildHizPipeline();
        g_app->core.buildEdgePipeline();
        g_app->core.buildPickPipeline();
        g_app->core.buildSelectionOutlinePipelines();

        g_app->ready = true;

        // Now that the camera + render path are live, start listening for
        // orbit/pan/zoom input. (Pick is still deferred — it needs the
        // async buffer-readback rewrite before it's safe on web.)
        installInputHandlers(g_app);

        // Hand the app pointer to the JS-side RAF loop (set up in
        // the host page (web/ifcviewer.js)'s onRuntimeInitialized). The loop polls for
        // Module._app_ptr before invoking _raf_tick_c.
        EM_ASM({ Module._app_ptr = $0; }, (void*)g_app);
    });
    return 0;
}
