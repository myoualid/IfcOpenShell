// Headless unit tests for ViewportCore's pure camera + visibility ops — the
// fly camera math (flyMove / flyLook / flyAdjustSpeed) and hide/x-ray, all of
// which are shared verbatim by the desktop and web hosts. ViewportCore is
// constructed with a mock ViewportHost; no GPU is created, and construction /
// teardown touch no wgpu (the GPU teardown lives in releaseWgpuModelGpuData,
// only reached with models loaded). So these run fast and deterministically.

#include <catch2/catch_test_macros.hpp>
#include <catch2/matchers/catch_matchers_floating_point.hpp>

#include "CameraMath.h"
#include "ViewportCore.h"
#include "ViewportHost.h"

#include <cmath>

using Catch::Matchers::WithinAbs;

namespace {

// Minimal host: the camera ops only ever call requestFrame().
struct MockHost : ViewportHost {
    int frames_requested = 0;
    WGPUSurface createSurface(WGPUInstance) override { return nullptr; }
    void  framebufferSize(int& w, int& h) const override { w = 800; h = 600; }
    float dpr() const override { return 1.0f; }
    void  requestFrame() override { ++frames_requested; }
    void  quit() override {}
};

// eye = orbitEye convention: target + dist * (cos p cos y, cos p sin y, sin p).
Eigen::Vector3f eyeOf(const ViewportCore& c) {
    const auto s = c.cameraState();
    const float d2r = 3.14159265358979323846f / 180.0f;
    const float y = s.yaw * d2r, p = s.pitch * d2r;
    const float cp = std::cos(p), sp = std::sin(p), cy = std::cos(y), sy = std::sin(y);
    return s.target + s.distance * Eigen::Vector3f(cp * cy, cp * sy, sp);
}

} // namespace

TEST_CASE("flyMove: W drives the eye toward the look direction", "[camera][fly]") {
    MockHost host; ViewportCore core(&host);
    // Look down -X: target at origin, eye at (+dist,0,0) → forward = (-1,0,0).
    core.setCamera(0, 0, 0, /*dist*/10, /*yaw*/0, /*pitch*/0);

    // dt is clamped to 0.1s inside flyMove, so use 0.1 for a predictable step:
    // move = forward*speed*dt = (-1,0,0)*5*0.1.
    core.flyMove(/*fwd*/true, false, false, false, false, false, /*boost*/false, /*dt*/0.1f);
    const auto s = core.cameraState();
    REQUIRE_THAT(s.target.x(), WithinAbs(-0.5f, 1e-4f));
    REQUIRE_THAT(s.target.y(), WithinAbs(0.0f, 1e-4f));
    REQUIRE_THAT(s.target.z(), WithinAbs(0.0f, 1e-4f));
}

TEST_CASE("flyMove: Shift boosts 5x, opposing keys cancel", "[camera][fly]") {
    MockHost host; ViewportCore core(&host);

    SECTION("boost") {
        core.setCamera(0, 0, 0, 10, 0, 0);
        core.flyMove(true, false, false, false, false, false, /*boost*/true, 0.1f);
        REQUIRE_THAT(core.cameraState().target.x(), WithinAbs(-2.5f, 1e-3f));  // 5 * 5 * 0.1
    }
    SECTION("W+S cancel → no move") {
        core.setCamera(1, 2, 3, 10, 0, 0);
        core.flyMove(/*fwd*/true, /*back*/true, false, false, false, false, false, 0.1f);
        const auto s = core.cameraState();
        REQUIRE_THAT(s.target.x(), WithinAbs(1.0f, 1e-5f));
        REQUIRE_THAT(s.target.y(), WithinAbs(2.0f, 1e-5f));
        REQUIRE_THAT(s.target.z(), WithinAbs(3.0f, 1e-5f));
    }
}

TEST_CASE("flyMove: dt is clamped so a stall can't warp the camera", "[camera][fly]") {
    MockHost host; ViewportCore core(&host);
    core.setCamera(0, 0, 0, 10, 0, 0);
    core.flyMove(true, false, false, false, false, false, false, /*dt*/10.0f);  // huge stall
    // dt clamps to 0.1 → move = 5 * 0.1 = 0.5, not 50.
    REQUIRE_THAT(core.cameraState().target.x(), WithinAbs(-0.5f, 1e-4f));
}

TEST_CASE("flyMove: QE move along world +Z; looking straight down stays finite",
          "[camera][fly]") {
    MockHost host; ViewportCore core(&host);
    SECTION("E rises along +Z") {
        core.setCamera(0, 0, 0, 10, 0, 0);
        core.flyMove(false, false, false, false, /*up*/true, false, false, 0.1f);
        const auto s = core.cameraState();
        REQUIRE_THAT(s.target.z(), WithinAbs(0.5f, 1e-4f));  // 5 * 0.1
    }
    SECTION("degenerate pitch (top view) doesn't NaN the right vector") {
        core.setStandardView(ViewportCore::StandardView::Top);  // pitch ~ +90
        core.flyMove(false, false, /*right*/true, false, false, false, false, 0.1f);
        const auto s = core.cameraState();
        REQUIRE(std::isfinite(s.target.x()));
        REQUIRE(std::isfinite(s.target.y()));
        REQUIRE(std::isfinite(s.target.z()));
    }
}

TEST_CASE("flyLook: turns in place — the eye stays pinned", "[camera][fly]") {
    MockHost host; ViewportCore core(&host);
    core.setCamera(5, -3, 2, 12, 30, 10);
    const Eigen::Vector3f eye_before = eyeOf(core);
    const float yaw_before   = core.cameraState().yaw;
    const float pitch_before = core.cameraState().pitch;

    core.flyLook(/*dx*/100.0f, /*dy*/40.0f);

    const Eigen::Vector3f eye_after = eyeOf(core);
    // Eye pinned (turn-in-place) to well within a millimetre.
    REQUIRE_THAT((eye_after - eye_before).norm(), WithinAbs(0.0f, 1e-3f));
    // Orientation actually changed: yaw -= dx*0.2, pitch += dy*0.2.
    REQUIRE_THAT(core.cameraState().yaw,   WithinAbs(yaw_before   - 20.0f, 1e-3f));
    REQUIRE_THAT(core.cameraState().pitch, WithinAbs(pitch_before +  8.0f, 1e-3f));
}

TEST_CASE("flyLook: pitch is clamped to +/-89.9", "[camera][fly]") {
    MockHost host; ViewportCore core(&host);
    core.setCamera(0, 0, 0, 10, 0, 0);
    core.flyLook(0.0f, /*dy*/100000.0f);
    REQUIRE(core.cameraState().pitch <= 89.9f);
    core.flyLook(0.0f, -100000.0f);
    REQUIRE(core.cameraState().pitch >= -89.9f);
}

TEST_CASE("flyAdjustSpeed: scales x1.25/notch, clamped to [0.05, 1000]", "[camera][fly]") {
    MockHost host; ViewportCore core(&host);
    REQUIRE_THAT(core.flySpeed(), WithinAbs(5.0f, 1e-5f));      // default
    core.flyAdjustSpeed(1.0f);
    REQUIRE_THAT(core.flySpeed(), WithinAbs(6.25f, 1e-4f));     // 5 * 1.25
    core.flyAdjustSpeed(1000.0f);                               // way up
    REQUIRE_THAT(core.flySpeed(), WithinAbs(1000.0f, 1e-2f));   // clamped high
    core.flyAdjustSpeed(-1000.0f);                              // way down
    REQUIRE_THAT(core.flySpeed(), WithinAbs(0.05f, 1e-4f));     // clamped low
}

TEST_CASE("toggleXray flips the active state", "[camera][xray]") {
    MockHost host; ViewportCore core(&host);
    REQUIRE_FALSE(core.xrayActive());
    core.toggleXray();
    REQUIRE(core.xrayActive());
    core.toggleXray();
    REQUIRE_FALSE(core.xrayActive());
}

TEST_CASE("section planes: one per surface, clear drops all, capped at the max",
          "[camera][section]") {
    MockHost host; ViewportCore core(&host);
    REQUIRE(core.sectionPlaneCount() == 0);

    const Eigen::Vector3f n(0, 0, 1);
    auto add = [&](float z) { return core.addSectionPlaneAtSurface({1, 2, z}, n, 1.0f); };
    REQUIRE(add(0));
    REQUIRE(add(1));
    REQUIRE(core.sectionPlaneCount() == 2);
    REQUIRE(add(1));  // the same surface again: its plane is selected
    REQUIRE(core.sectionPlaneCount() == 2);

    // Fill to the cap (kMaxSectionPlanes == 6); further adds are rejected.
    while (core.sectionPlaneCount() < 6) REQUIRE(add(float(core.sectionPlaneCount())));
    REQUIRE_FALSE(add(6));
    REQUIRE(core.sectionPlaneCount() == 6);

    core.clearSectionPlanes();
    REQUIRE(core.sectionPlaneCount() == 0);
}

TEST_CASE("setNavPreset maps names to the shared button bindings", "[camera][nav]") {
    MockHost host; ViewportCore core(&host);
    using B = ViewportCore::MouseBtn; using M = ViewportCore::NavMod;

    // Default is blender: orbit MMB, pan Shift+MMB, select LMB.
    {
        const auto& b = core.navBindings();
        REQUIRE(b.orbit == B::Middle);  REQUIRE(b.orbit_mod == M::Plain);
        REQUIRE(b.pan   == B::Middle);  REQUIRE(b.pan_mod   == M::Shift);
        REQUIRE(b.select == B::Left);   REQUIRE(b.select_mod == M::Plain);
    }
    SECTION("web: orbit LMB, pan MMB, select RMB") {
        core.setNavPreset("web");
        const auto& b = core.navBindings();
        REQUIRE(b.orbit == B::Left);    REQUIRE(b.orbit_mod == M::Plain);
        REQUIRE(b.pan   == B::Middle);  REQUIRE(b.pan_mod   == M::Plain);
        REQUIRE(b.select == B::Right);  REQUIRE(b.select_mod == M::Plain);
    }
    SECTION("rhino: orbit RMB, pan Shift+RMB") {
        core.setNavPreset("rhino");
        const auto& b = core.navBindings();
        REQUIRE(b.orbit == B::Right);   REQUIRE(b.pan == B::Right);
        REQUIRE(b.pan_mod == M::Shift); REQUIRE(b.select == B::Left);
    }
    SECTION("revit: orbit Shift+MMB, pan MMB") {
        core.setNavPreset("revit");
        const auto& b = core.navBindings();
        REQUIRE(b.orbit == B::Middle);  REQUIRE(b.orbit_mod == M::Shift);
        REQUIRE(b.pan == B::Middle);    REQUIRE(b.pan_mod == M::Plain);
    }
    SECTION("unknown name falls back to blender") {
        core.setNavPreset("web");
        core.setNavPreset("nonsense");
        const auto& b = core.navBindings();
        REQUIRE(b.orbit == B::Middle);  REQUIRE(b.select == B::Left);
    }
}

TEST_CASE("hideSelected hides the selection; showAll restores", "[camera][visibility]") {
    MockHost host; ViewportCore core(&host);
    REQUIRE(core.hiddenCount() == 0);

    core.applyPickToSelection(42, /*add*/false, /*remove*/false);  // select object 42
    core.hideSelected();
    REQUIRE(core.hiddenCount() == 1);

    // Hiding deselects, so a second hide with nothing selected is a no-op.
    core.hideSelected();
    REQUIRE(core.hiddenCount() == 1);

    core.showAll();
    REQUIRE(core.hiddenCount() == 0);
}

TEST_CASE("applyMarqueeToSelection: replace / add / remove", "[camera][selection]") {
    MockHost host; ViewportCore core(&host);
    // No public selection accessor, so verify via hideSelected → hiddenCount.
    SECTION("plain marquee replaces the selection") {
        core.applyMarqueeToSelection({1, 2, 3}, /*add*/false, /*remove*/false);
        core.hideSelected();
        REQUIRE(core.hiddenCount() == 3);
    }
    SECTION("add unions, remove subtracts") {
        core.applyMarqueeToSelection({5},    false, false);  // replace → {5}
        core.applyMarqueeToSelection({6, 7}, true,  false);  // add     → {5,6,7}
        core.applyMarqueeToSelection({6},    false, true);   // remove  → {5,7}
        core.hideSelected();
        REQUIRE(core.hiddenCount() == 2);
    }
    SECTION("id 0 is ignored") {
        core.applyMarqueeToSelection({0, 9, 0}, false, false);
        core.hideSelected();
        REQUIRE(core.hiddenCount() == 1);
    }
}

// ---- fitClipRange: near and far planes fitted to the scene -----------------

namespace {

// Metres one step of a 32-bit depth buffer is worth at distance d.
float depthStep(float d, float near_plane) { return 6e-8f * d * d / near_plane; }

} // namespace

TEST_CASE("fitClipRange: a small model seen from near keeps the base planes", "[camera][clip]") {
    const float mn[3] = { -10, -10, 0 }, mx[3] = { 10, 10, 12 };
    float n = 0, f = 0;
    SECTION("eye inside the box") {
        fitClipRange(Eigen::Vector3f(0, 0, 1.7f), 5, mn, mx, 0.1f, 10000, n, f);
        REQUIRE(n == 0.1f);
        REQUIRE(f == 10000.0f);
    }
    SECTION("eye beside the box at eye height: the floor at the feet is not clipped") {
        fitClipRange(Eigen::Vector3f(40, 0, 1.7f), 40, mn, mx, 0.1f, 10000, n, f);
        REQUIRE(n == 0.1f);
        REQUIRE(f == 10000.0f);
    }
    SECTION("no scene: an empty or inverted box") {
        const float e0[3] = { 1, 1, 1 }, e1[3] = { -1, -1, -1 };
        fitClipRange(Eigen::Vector3f(0, 0, 500), 500, e0, e1, 0.1f, 10000, n, f);
        REQUIRE(n == 0.1f);
        REQUIRE(f == 10000.0f);
    }
}

TEST_CASE("fitClipRange: the near plane stays in the gap above the scene", "[camera][clip]") {
    const float mn[3] = { -10, -10, 0 }, mx[3] = { 10, 10, 12 };
    float n = 0, f = 0;
    fitClipRange(Eigen::Vector3f(30, 30, 112), 150, mn, mx, 0.1f, 10000, n, f);
    REQUIRE_THAT(n, WithinAbs(25.0f, 1e-3f));   // a quarter of the 100 m clear height
    // The pivot holds the plane back when it is nearer than the scene.
    fitClipRange(Eigen::Vector3f(30, 30, 112), 8, mn, mx, 0.1f, 10000, n, f);
    REQUIRE_THAT(n, WithinAbs(4.0f, 1e-4f));
    // A very wide view: the plane comes in, so a roof in the corner of the
    // image (view depth = distance * cos of the half diagonal) is in front.
    fitClipRange(Eigen::Vector3f(30, 30, 112), 150, mn, mx, 0.1f, 10000, n, f, 0.2f);
    REQUIRE_THAT(n, WithinAbs(10.0f, 1e-3f));
    REQUIRE(n < 100.0f * 0.2f);
}

TEST_CASE("fitClipRange: a 22 km scene from 3, 9 and 25 km", "[camera][clip]") {
    const float mn[3] = { 0, 0, -5 }, mx[3] = { 22000, 21000, 150 };
    const float d2r = 3.14159265358979323846f / 180.0f;
    for (float dist : { 3000.0f, 9000.0f, 25000.0f }) {
        const Eigen::Vector3f target(11000, 10500, 20);
        const Eigen::Vector3f eye = target + dist * Eigen::Vector3f(
            std::cos(50 * d2r) * std::cos(20 * d2r), std::cos(50 * d2r) * std::sin(20 * d2r),
            std::sin(50 * d2r));
        float n = 0, f = 0;
        fitClipRange(eye, dist, mn, mx, 0.1f, 10000, n, f);
        // Every corner of the scene is inside the far plane ...
        float reach = 0;
        for (int i = 0; i < 8; ++i) {
            const Eigen::Vector3f c(i & 1 ? mx[0] : mn[0], i & 2 ? mx[1] : mn[1], i & 4 ? mx[2] : mn[2]);
            reach = std::max(reach, (c - eye).norm());
        }
        REQUIRE(f > reach);
        // ... the near plane is under the camera's clear height ...
        REQUIRE(n < eye.z() - mx[2]);
        // ... and layers 0.25 m apart resolve all the way to the far corner
        // (the base near plane gives 50 m steps at 9 km).
        REQUIRE(depthStep(reach, n) < 0.05f);
    }
}

TEST_CASE("section gizmo is hit where it is drawn at fractional display scaling", "[section]") {
    // An 800x600 logical window at 150% scaling. Mouse positions are logical.
    struct ScaledHost : MockHost {
        void  framebufferSize(int& w, int& h) const override { w = 1200; h = 900; }
        float dpr() const override { return 1.5f; }
    };
    ScaledHost host; ViewportCore core(&host);
    core.setCamera(0, 0, 0, /*dist*/10, /*yaw*/0, /*pitch*/30);
    // At the orbit target, so the gizmo's origin is at the window centre.
    REQUIRE(core.addSectionPlaneAtSurface({0, 0, 0}, {0, 0, 1}, 1.0f));

    REQUIRE(core.hitTestSectionGizmo(400, 300) == 0);
    // The framebuffer centre, where an integer-truncated ratio put it.
    REQUIRE(core.hitTestSectionGizmo(600, 450) == -1);
}

TEST_CASE("a section cap can only be where the view ray enters through a plane", "[section]") {
    MockHost host; ViewportCore core(&host);
    // Eye at (+10, 0, 0) looking down -X.
    core.setCamera(0, 0, 0, /*dist*/10, /*yaw*/0, /*pitch*/0);
    Eigen::Matrix4f view, proj;
    core.buildViewProj(view, proj);
    const Eigen::Matrix4f view_proj = proj * view;

    // Clips away x > 2, between the eye and the target.
    SectionPlane facing;
    facing.n = Eigen::Vector3f(1, 0, 0);
    facing.d = -2.0f;

    Eigen::Vector3f point, normal;

    SECTION("a plane between the eye and the model is entered at the plane") {
        REQUIRE(SectionCapRenderer::rayEntry(view_proj, {facing}, 0.0f, 0.0f, point, normal));
        REQUIRE_THAT(point.x(), WithinAbs(2.0f, 1e-2f));
        REQUIRE_THAT(point.y(), WithinAbs(0.0f, 1e-2f));
        REQUIRE_THAT(point.z(), WithinAbs(0.0f, 1e-2f));
        REQUIRE_THAT(normal.x(), WithinAbs(1.0f, 1e-6f));
    }
    SECTION("an eye already inside the kept region enters nothing") {
        SectionPlane behind_eye;
        behind_eye.n = Eigen::Vector3f(1, 0, 0);
        behind_eye.d = -20.0f;   // clips away x > 20
        REQUIRE_FALSE(SectionCapRenderer::rayEntry(view_proj, {behind_eye}, 0.0f, 0.0f, point, normal));
    }
    SECTION("two planes that leave nothing between them are never entered") {
        SectionPlane opposite;
        opposite.n = Eigen::Vector3f(-1, 0, 0);
        opposite.d = 5.0f;       // clips away x < 5
        REQUIRE_FALSE(SectionCapRenderer::rayEntry(view_proj, {facing, opposite}, 0.0f, 0.0f, point, normal));
    }
}
