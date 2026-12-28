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

#ifndef VIEWPORTCORE_H
#define VIEWPORTCORE_H

// Platform-agnostic render core. Owns the wgpu lifecycle state +
// (eventually) scene state + per-frame render path. Talks to its
// embedder through ViewportHost (window/canvas surface, scheduling,
// notifications) — has no Qt or browser dependencies of its own.
//
// First migration target (#84-a): wgpu instance/adapter/device/queue/
// surface ownership. The next subsystems (pipelines, models, render
// path) move incrementally across subsequent commits — each leaving
// the desktop build green. ViewportWindow currently holds reference
// members pointing back at ViewportCore's storage so its body doesn't
// have to acquire a `core_.` prefix on every wgpu touch. Those
// references shrink as render methods themselves move over.

#include <webgpu/webgpu.h>

#include <Eigen/Dense>

#include <atomic>
#include <cstdint>
#include <functional>
#include <limits>
#include <memory>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <utility>
#include <vector>

#include "AxisIndicatorRenderer.h"
#include "BufferPool.h"
#include "GridHelperRenderer.h"
#include "GpuBudget.h"
#include "GpuMemory.h"
#include "ModelLookup.h"
#include "InstancedGeometry.h"
#include "ModelGpuData.h"
#include "SectionCapRenderer.h"
#include "SectionGizmoRenderer.h"
#include "SectionPlane.h"
#include "DepthConvention.h"
#include "SelectionGroups.h"
#include "SelectionState.h"
#include "SnapMesh.h"
#include "Stopwatch.h"
#include "IfcViewReader.h"
#include "StreamingThread.h"
#include "ViewportHost.h"
#include "VisibilityState.h"

// Render-loop constants shared between ViewportCore and ViewportWindow.
// Kept here (not in OverlayRenderer.h) so IfcViewerCore stays Qt-free.
// ViewportWindow.cpp asserts the section-plane cap matches
// OverlayRenderer's so the WGSL clip-plane array and the section-tool
// state vector agree by construction.
constexpr int kMaxSectionPlanes = 6;
constexpr uint32_t kViewportSampleCount = 4;

// Per-frame uniform layout. Matches the WGSL struct the main pipeline
// declares (see ViewportCore.cpp MAIN_WGSL). Both buildPipelines (in
// ViewportCore) and updateFrameUniforms (currently in ViewportWindow)
// allocate / write this; keeping the type here makes the layout the
// single source of truth.
struct FrameUniforms {
    float view_proj[16];
    float light_dir[4];     // xyz = unit dir toward light, w = contrast
    float fill_dir[4];      // xyz = secondary fill dir
    float sky_color[4];     // xyz = sky-tint ambient, w unused
    float ground_color[4];  // xyz = ground-tint ambient, w unused
    int   clip_count;       // active section-plane count (≤ kMaxSectionPlanes)
    int   _pad_clip[3];     // pad to 16-byte alignment for the array below
    float clip_planes[kMaxSectionPlanes][4]; // xyz = world-space unit normal, w = plane offset
    float xray_alpha_cap;   // X-ray mode: fragment alpha clamped to min(in.color.a, cap)
    float key_color[3];     // linear colour of the key light
    float shading[4];       // x = SurfaceStyle, y = linear (0/1), z = exposure, w = ToneMap
    float base_color[4];    // xyz = Technical / Clay surface colour (sRGB), w = smooth normals (0/1)
    float light_params[4];  // x = key, y = fill, z = ambient intensity, w = saturation
    float eye[4];           // xyz = camera position (world), w unused
    float light_view_proj[16]; // world -> shadow map clip space (depth 0..1)
    float shadow_params[4];    // x = on (0/1), y = strength, z = 1 / map size, w = softness (texels)
    float shadow_bias[4];      // x = normal offset (world units), y = depth bias,
                               // z = penumbra (map widths per unit of map depth; 0 = fixed softness),
                               // w = how far the caster search reaches (map widths)
    float ground_params[4];    // x = on (0/1), y = height (z), z = radius, w = opacity
    float ground_center[4];    // xy = centre of the ground disc, z = 1 / haze distance (0 = off)
    float inv_view_proj[16];   // clip -> world, for the sky's view rays
    float sky_zenith[4];       // rgb = linear zenith colour, w = sky on (0/1)
    float sky_horizon[4];      // rgb = linear horizon colour
    float sky_nadir[4];        // rgb = linear colour below the horizon
    float atmosphere[4];       // xyz = planet centre (world), w = radius; 0 = off
    float atmosphere_color[4]; // rgb = linear haze colour, w = thickness (m)
    float atmosphere_bg[4];    // rgb = linear background colour, w = strength
    float ground_rect[4];      // part of the ground that shadows can reach: least x and y, most x and y
};
static_assert(sizeof(FrameUniforms)
                  == 16 * sizeof(float)
                   + 4 * 4 * sizeof(float)
                   + 4 * sizeof(int)
                   + kMaxSectionPlanes * 4 * sizeof(float)
                   + 4 * sizeof(float)
                   + 4 * 4 * sizeof(float)
                   + 16 * sizeof(float)
                   + 4 * 4 * sizeof(float)
                   + 16 * sizeof(float)
                   + 3 * 4 * sizeof(float)
                   + 4 * 4 * sizeof(float),
              "FrameUniforms must match WGSL layout");

class ViewportCore {
public:
    explicit ViewportCore(ViewportHost* host);
    ~ViewportCore();

    ViewportCore(const ViewportCore&)            = delete;
    ViewportCore& operator=(const ViewportCore&) = delete;

    ViewportHost* host() const { return host_; }

    // ---- Scene-mutation methods --------------------------------------------
    //
    // composeInstanceFromPlacement composes the per-instance
    //   transform = federated_false_origin × model_transformation
    //             × coordinate_operation × placement
    // (all in metres, double precision) and rebakes the world AABB
    // from the mesh-local one. Used by the per-model recompose path
    // after any of the four federation matrices change. Pure scene
    // math — no GPU touch.
    void composeInstanceFromPlacement(InstanceInfo& inst,
                                      const ModelGpuData& m) const;

    // Cross-model object_id lookup. Delegates to
    // ModelLookup::findInstanceInModels; the wrapper exists so
    // callers don't have to know about the underlying map of models.
    bool findInstance(uint32_t object_id,
                      ModelLookup::InstanceLookup& out) const;

    // A point that actually lies on the model's first instance — used
    // by the federation false-origin guess on first geometry. Pure
    // read of models_gpu_; no GPU touch.
    bool firstGeometryPointWorldM(uint32_t session_model_id,
                                  Eigen::Vector3d& out) const;

    // The model's georef as seeded from its .ifcview by applyCachedModel.
    // Returns false when the model is unknown.
    //
    // This is the .ifcview-only equivalent of the desktop's
    // SceneLoader::modelGeoref: composeModelTransformation needs the unit
    // scales and the CoordinateOperation to lift ModelTransformation::a into
    // metres, and on web there is no ifcopenshell::file to re-read them from.
    bool modelGeoref(uint32_t session_model_id, ModelGeoref& out) const;

    // The global-id base applyCachedModel added to this model's instance
    // object_ids. Callers that hold the element table separately (the desktop
    // .ifcview path) rebase their element records by the same base so registry
    // ids match the ids pick/selection return. 0 if the model is unknown.
    uint32_t modelObjectIdBase(uint32_t session_model_id) const;

    // ---- Scene mutators -----------------------------------------------------
    //
    // All of these flip scene state (or post a recompose) and ask the
    // host to schedule another frame via host_->requestFrame(). The host
    // is responsible for coalescing those requests (Qt's requestUpdate
    // does it natively; the web host wraps requestAnimationFrame).

    void removeModel(uint32_t session_model_id);
    void resetScene();
    void hideModel(uint32_t session_model_id);
    void showModel(uint32_t session_model_id);
    // Release a model's GPU memory (every chunk + its own buffers) while
    // keeping it in the scene; loadModel recreates the buffers from the
    // CPU mirrors and lets chunks stream back. Neither touches hidden.
    // loadModel returns false when the device cannot fit the model's
    // buffers even after the cache yielded (it stays unloaded).
    void unloadModel(uint32_t session_model_id);
    bool loadModel(uint32_t session_model_id);
    bool isModelUnloaded(uint32_t session_model_id) const;
    // Bytes this model currently holds on the GPU: resident chunk
    // geometry plus its mesh/instance/cull buffers. 0 when unloaded.
    std::uint64_t modelVramBytes(uint32_t session_model_id) const;

    // Federation matrix setters. Each writes to model state and posts
    // a recompose so per-instance world matrices stay consistent with
    // the configured georef + transformation pipeline.
    void setFederatedFalseOrigin(const Eigen::Matrix4d& matrix_meters);
    void setModelCoordinateOperation(uint32_t session_model_id,
                                     const Eigen::Matrix4d& matrix_meters);
    void setModelTransformation(uint32_t session_model_id,
                                const Eigen::Matrix4d& matrix_meters);

    // Walk every instance of `session_model_id`, recompose its transform from
    // the current federation matrices, refresh per-chunk world AABBs,
    // and re-upload InstanceGpu[] into m.instance_storage. No-op if
    // the model is unknown, has no instances, or wgpu init hasn't
    // completed.
    void recomposeAndUploadModel(uint32_t session_model_id);

    // Re-pack m.instances into InstanceGpu[] and write the whole array back to
    // m.instance_storage. Reads the already-composed inst.transform, so unlike
    // recomposeAndUploadModel it does no matrix work and touches no AABB —
    // it is the upload half, shared with the colour-override path.
    void uploadInstanceRecords(ModelGpuData& m);

    // ---- Camera math --------------------------------------------------------
    //
    // buildViewProj feeds every cull, streaming, pick and render path
    // — keep it as a single helper so the projection_ortho_ toggle
    // and the near-vertical up-vector switch can't drift between
    // call sites. computeSceneAabb folds every visible model's
    // world AABBs into one — used by viewAll and the bench camera.
    // chunkScreenAreaPx projects one chunk's world AABB through a
    // VP into 2D pixels — the streaming loader's priority signal.
    void buildViewProj(Eigen::Matrix4f& view_out,
                       Eigen::Matrix4f& proj_out) const;
    // Near and far planes of the perspective projection for the camera and
    // the scene as they are now: camera_near_ / camera_far_ at least, pushed
    // out to the visible models' bounds (fitClipRange in CameraMath.h) so
    // depth precision holds at site and city scale. buildViewProj and the
    // depth-edge pass both read it, so they cannot disagree.
    void cameraClipRange(float& near_out, float& far_out) const;
    // Project a world-space point to CSS pixels of the canvas (y down).
    // World (0,0,0) is where the false origin is drawn (the survey marker).
    // The floor axes cross at world 0,0,0, which is elsewhere once a false
    // origin is set. Returns false
    // when the point is behind the camera or the surface has not been sized.
    bool projectWorldToCss(float x, float y, float z,
                           float& css_x, float& css_y) const;
    bool computeSceneAabb(float mn[3], float mx[3]) const;
    // The same union restricted to `session_model_ids`. Unknown ids contribute
    // nothing; false means none of them resolved to any geometry. Unlike
    // computeSceneAabb this does NOT skip hidden models — the caller asked for
    // these models specifically.
    bool computeModelsAabb(const std::vector<uint32_t>& session_model_ids,
                           float mn[3], float mx[3]) const;
    float chunkScreenAreaPx(const ModelGpuData::Chunk& c,
                            const Eigen::Matrix4f& vp_mat) const;

    // Camera state snapshot for save-view / restore-view round-trips.
    // Same shape as ViewportWindow::CameraState (kept as a `using` alias
    // there) so bonsai's HomeView code keeps working.
    struct CameraState {
        Eigen::Vector3f target = Eigen::Vector3f::Zero();
        float distance = 50.0f;
        float yaw      = 45.0f;
        float pitch    = 30.0f;
    };

    // ---- Camera mutators / getters ------------------------------------------

    void viewAll();
    bool initialViewApplied() const { return initial_view_applied_; }
    void markInitialViewApplied() { initial_view_applied_ = true; }
    // viewAll scoped to specific models: frame the union of their world AABBs
    // with the same 1.10 padding, so "view this model" and "view everything"
    // sit the camera the same way. Returns whether it framed anything (an
    // unloaded or empty model leaves the camera alone rather than flying it to
    // the origin).
    bool viewModels(const std::vector<uint32_t>& session_model_ids);
    void setCamera(float tx, float ty, float tz,
                   float dist, float yaw_deg, float pitch_deg);
    // Vertical field of view in degrees, clamped to [1, 120]. Orthographic
    // views size themselves by distance × tan(fov/2), so animating fov and
    // distance together gives a continuous dolly-zoom in either projection.
    void setCameraFovY(float fov_deg);
    float cameraFovY() const { return camera_fov_y_deg_; }
    void setStandardView(float yaw_deg, float pitch_deg);

    // Named axis-aligned views. Front/Back/Left/Right pin yaw at 0/180/270/90
    // (pitch 0); Top/Bottom pin pitch at ±90° and keep the current yaw. Wraps
    // setStandardView(yaw,pitch) so the mapping lives in one place (shared by
    // the desktop hotkeys and the web toolbar/keys).
    enum class StandardView { Front, Back, Left, Right, Top, Bottom };
    void setStandardView(StandardView view);

    // ---- Navigation mouse bindings (shared, preset-driven) ------------------
    //
    // Which mouse button (+ modifier) orbits / pans / selects. Owned by the core
    // as pure data so BOTH hosts and ALL presets share one source of truth — the
    // desktop maps these to Qt::MouseButton, the web to DOM button codes. Select
    // is preset-driven too (not hardcoded to LMB) so a "web" preset can move it
    // to RMB. Marquee box-select uses the same button as select (drag vs click).
    enum class MouseBtn { Left, Middle, Right };
    // Plain (not "None": X11 #defines None to 0L, which would corrupt the token).
    enum class NavMod   { Plain, Shift, Ctrl, Alt };
    struct NavBindings {
        MouseBtn orbit;  NavMod orbit_mod;
        MouseBtn pan;    NavMod pan_mod;
        MouseBtn select; NavMod select_mod;
    };
    // name: "blender" (default) | "rhino" | "revit" | "web" | "map". Unknown → blender.
    //   blender  orbit MMB,        pan Shift+MMB,  select LMB
    //   rhino    orbit RMB,        pan Shift+RMB,  select LMB
    //   revit    orbit Shift+MMB,  pan MMB,        select LMB
    //   web      orbit LMB,        pan MMB,        select RMB (LMB stays free to
    //            orbit-drag; RMB click-selects / drag-marquees, no ambiguity)
    //   map      orbit LMB drag,   pan RMB,        select LMB click (a press
    //            that moves less than the click threshold selects instead of
    //            orbiting; Ctrl / Alt + LMB toggle / remove, Shift + LMB drag
    //            draws a marquee)
    void setNavPreset(const char* name);
    const NavBindings& navBindings() const { return nav_bindings_; }

    // Toggle backface culling of opaque geometry. Off draws back faces too
    // (useful for single-sided IFC meshes). Switches the opaque pipeline at
    // draw time — no rebuild.
    void setBackfaceCulling(bool enabled);
    bool backfaceCulling() const { return backface_culling_; }

    // Background colour, RGBA in [0..1]. An alpha below 1 makes the viewport
    // composite over whatever is behind it rather than painting a colour of
    // its own: at alpha 0 it clears to nothing, so the model appears to sit
    // on top of the layer behind — another canvas, a second 3D view, plain
    // page content, anything the host stacks there. There is no depth
    // interaction; the layer behind is strictly behind.
    //
    // Honouring the alpha needs a premultiplied surface, which configureSurface
    // requests when the platform advertises it. Where it does not, the alpha is
    // ignored and the clear stays opaque. At alpha 1 — the default, and every
    // caller that leaves the background alone — the two are identical.
    void setBackgroundColor(float r, float g, float b, float a);
    const Eigen::Vector4f& backgroundColor() const { return background_color_; }

    // ---- Viewport snapshots -------------------------------------------------
    //
    // Render the current view offscreen at width × height pixels, independent
    // of the canvas size, and hand the pixels to the host as straight-alpha
    // RGBA8 rows (host_->onSnapshotRows), then host_->onSnapshotDone. The
    // output keeps the camera's vertical field of view, so a wider aspect than
    // the canvas shows more of the scene to either side.
    //
    // The image is rendered as tiles the size of the canvas, each through a
    // sub-window of the full projection, so any size up to kMaxSnapshotDim
    // costs no attachment memory beyond what the viewport already holds. Tiles
    // overlap by a margin that is cropped away, so the edge and selection
    // passes have no seams. Interaction aids (section gizmo, pivot, corner
    // axis, overlays) are left out; the grid and floor axes follow their
    // visibility. Before drawing, the job streams in what the full-resolution
    // view needs, giving up after timeout_ms or once residency stops moving.
    //
    // Requests queue and run one at a time; while a job renders, the canvas
    // keeps its last frame. Nothing blocks: readback is async on every host.
    static constexpr int kMaxSnapshotDim = 16384;
    struct SnapshotRequest {
        int   token  = 0;
        int   width  = 0;
        int   height = 0;
        // false: clear with `background` (sRGB RGBA in [0..1]; alpha 0 gives a
        // transparent image). true: use the viewport's own background colour.
        bool  use_view_background = true;
        float background[4] = { 0.0f, 0.0f, 0.0f, 0.0f };
        int   timeout_ms = 15000;
        // Sub-pixel-jittered renders averaged per tile (1..64). Above 1 every
        // per-pixel effect is supersampled together: geometry edges, lines,
        // ambient occlusion noise, shadow filtering. Costs that many renders.
        int   samples = 1;
    };
    void requestSnapshot(const SnapshotRequest& request);

    // ---- Render modes, shading and post-processing (ViewportPost.cpp) ------
    //
    // Three independent groups of settings, all plain uniforms or pass
    // toggles, so changing any of them costs nothing beyond the next frame:
    //
    //   ShadingSettings  how the main pass lights a surface: its colour
    //                    source (the model's colours, flat technical white,
    //                    or clay grey; a setColor override always wins), the
    //                    lights, and whether lighting runs in linear light
    //                    with exposure and tone mapping (ACES / AgX) or in
    //                    the legacy gamma-space formula the GL viewer used.
    //   EdgeSettings     Depth: the soft depth-crease darkening (default).
    //                    Feature: crisp lines wherever the element changes,
    //                    the surface folds past `crease_deg`, or an element
    //                    steps off its own plane (its silhouette over itself).
    //   AoSettings       screen-space ambient occlusion at half resolution,
    //                    blurred depth-aware, multiplied over the surface.
    //
    // Feature edges and AO read a G-buffer (element id, normal, position)
    // drawn by the pick pipeline into the pick attachments, which exist at
    // viewport size already; only the two half-size AO targets are added.
    // The G-buffer pass costs one extra geometry pass, and only runs while
    // feature edges or AO are on.
    //
    // setRenderMode applies a preset of all three (and X-ray); each group can
    // still be tuned afterwards.
    enum class RenderMode { Shaded = 0, ShadedEdges = 1, Technical = 2, Clay = 3, Xray = 4, Rendered = 5 };
    enum class SurfaceStyle { Color = 0, Technical = 1, Clay = 2 };
    enum class ToneMap { None = 0, Aces = 1, AgX = 2 };
    enum class EdgeMode { Depth = 0, Feature = 1 };
    struct ShadingSettings {
        SurfaceStyle surface = SurfaceStyle::Color;
        float base_color[3] = { 0.96f, 0.96f, 0.96f };  // sRGB, Technical / Clay
        bool  linear = false;          // linear light + exposure + tone map
        float exposure = 1.0f;         // linear only
        ToneMap tone_map = ToneMap::Aces;  // linear only
        float key_dir[3]  = {  0.3f,  0.5f, 0.8f };  // toward the light, world
        float fill_dir[3] = { -0.3f, -0.5f, 0.8f };
        float key_intensity  = 0.7f;
        float fill_intensity = 0.245f;
        float ambient_intensity = 1.0f;
        float sky_color[3]    = { 0.55f, 0.60f, 0.70f };  // sRGB hemisphere ambient
        float ground_color[3] = { 0.35f, 0.32f, 0.28f };
        // Light with the baked vertex normals instead of each triangle's own,
        // so curved surfaces (furniture, round columns, pipes) read smooth.
        // A mesh without them (an .ifc read in the browser) keeps its faces.
        // Lines and ambient occlusion keep the true faces.
        bool  smooth_normals = false;
        float key_color[3] = { 1.0f, 1.0f, 1.0f };  // sRGB colour of the key light
        // The look after the tone map, linear only: a power on the colour
        // (above 1 deepens the shade) and how far colours are from grey.
        float contrast   = 1.0f;
        float saturation = 1.0f;
    };
    struct EdgeSettings {
        bool     enabled = true;
        EdgeMode mode    = EdgeMode::Depth;
        float    color[3] = { 0.0f, 0.0f, 0.0f };  // sRGB, Feature only
        float    opacity  = 1.0f;                   // Feature only
        float    width_px = 1.0f;                   // CSS px, Feature only
        float    crease_deg = 30.0f;                // Feature only
        // Feature only: smooth the lines. While the view moves, FXAA over a
        // line-coverage mask; once it holds still, the masks of kLineSamples
        // sub-pixel-jittered G-buffer samples accumulate into true coverage.
        // Off draws them aliased, straight onto the image.
        bool     antialias = true;
    };
    struct AoSettings {
        bool  enabled   = false;
        float radius    = 0.0f;   // world units (metres); <= 0 follows the view distance
        float intensity = 1.0f;
        float bias      = 0.03f;  // fraction of the radius
    };
    // Feature lines are supersampled from this many jittered G-buffer samples
    // once the view holds still (EdgeSettings::antialias).
    static constexpr int kLineSamples = 16;
    void setRenderMode(RenderMode mode);
    RenderMode renderMode() const { return render_mode_; }
    void setShading(const ShadingSettings& s);
    const ShadingSettings& shading() const { return shading_; }
    void setEdges(const EdgeSettings& e);
    const EdgeSettings& edges() const { return edge_settings_; }
    void setAmbientOcclusion(const AoSettings& a);
    const AoSettings& ambientOcclusion() const { return ao_settings_; }

    // ---- Sun shadows (ViewportShadow.cpp) -----------------------------------
    //
    // One shadow map from the key light (ShadingSettings::key_dir), fitted to
    // the bounds of every loaded model. Every visible opaque instance casts,
    // whether the camera sees it or not; transparent ones (glass, ghosted
    // elements) do not. The map depends only on the scene and the light, so
    // it is drawn again only when one of them changes, not because the
    // camera moved (except with view_extent, below). Section planes cut the
    // casters too.
    struct ShadowSettings {
        bool  enabled    = false;
        int   resolution = 4096;   // texels per side, clamped to [512, 8192]
        float strength   = 0.85f;  // 0 no shadow .. 1 the key light is fully blocked
        float softness   = 1.5f;   // filter radius, in shadow-map texels
        float normal_bias = 0.0f;  // world units; <= 0 picks two texels' width
        // > 0: fit the map to the view instead of the scene, for a scene much
        // larger than the part in view (a globe with a city on it). The map
        // covers a square around the camera target, view_extent times the
        // camera distance in half-width (at least view_min metres), and is
        // drawn again when the camera moves by more than about a texel. Only
        // casters within view_depth (<= 0: 4 × the half-width, at least
        // 1000) of the target along the light cast.
        float view_extent = 0.0f;
        float view_min    = 30.0f;
        float view_depth  = 0.0f;
        // > 0: the shadow of a thing starts sharp where it touches and gets
        // softer with the distance it falls, as under a sun of this angular
        // radius in degrees (the real one is 0.27; 1 to 2 reads as a bright
        // hazy day). `softness` is then the least it is blurred. 0: the same
        // blur everywhere, which costs the fewest texture reads.
        float sun_radius  = 0.0f;
    };
    void setShadows(const ShadowSettings& s);
    const ShadowSettings& shadows() const { return shadow_settings_; }

    // How much detail is drawn, by the size on screen: the radius, in pixels,
    // of the sphere around an instance.
    struct DetailSettings {
        float min_pixel_radius        = 3.0f;   // smaller instances are not drawn
        float motion_min_pixel_radius = 15.0f;  // the same while the camera moves
        float lod1_pixel_radius       = 30.0f;  // below it LOD1 is drawn; 0 = never
        float resolution              = 1.0f;   // pixels drawn for each of the screen, 0.25 to 1 (web)
    };
    void setDetail(const DetailSettings& d);
    const DetailSettings& detail() const { return detail_settings_; }

    // A ground that shows only the shadows falling on it: a disc under the
    // scene, invisible except where the sun is blocked, fading out towards
    // its rim. It blends over any background, transparent snapshots
    // included. Drawn only while shadows are on.
    struct GroundSettings {
        bool  enabled = false;
        float height  = std::numeric_limits<float>::quiet_NaN();  // z; NaN = bottom of the scene
        float extent  = 3.0f;   // disc radius, in multiples of the scene's radius
        float opacity = 1.0f;   // multiplies the shadow strength on the ground
    };
    void setGround(const GroundSettings& g);
    const GroundSettings& ground() const { return ground_settings_; }

    // A sky behind the model instead of the flat background colour: a
    // gradient by the elevation of each view ray, from `nadir` below the
    // horizon through `horizon` to `zenith` overhead. It follows the camera,
    // so the horizon stays level as the view tilts. Snapshots asked for a
    // transparent background leave it out.
    struct SkySettings {
        bool  enabled    = false;
        float zenith[3]  = { 0.42f, 0.62f, 0.86f };  // sRGB
        float horizon[3] = { 0.86f, 0.90f, 0.94f };
        float nadir[3]   = { 0.80f, 0.78f, 0.74f };
        // Distance (metres) over which a surface fades to the horizon colour
        // by two thirds, as through air; 0 = clear. Works without the sky too,
        // in linear light only.
        float haze       = 0.0f;
    };
    void setSky(const SkySettings& s);
    const SkySettings& sky() const { return sky_settings_; }

    // A planet seen from far: a glow around its rim (drawn behind the scene,
    // with or without the sky) and haze over its surface toward the limb.
    // For a globe in a local frame (a viewer frame that follows the camera),
    // the host moves `center` with the frame. radius 0 = off.
    struct AtmosphereSettings {
        float center[3]  = { 0.0f, 0.0f, 0.0f };   // world (viewer frame)
        float radius     = 0.0f;                    // m; 0 = off
        float thickness  = 60000.0f;                // m, 1/e height of the glow
        float strength   = 1.0f;                    // 0..1
        float color[3]   = { 0.45f, 0.65f, 1.0f };  // sRGB
    };
    void setAtmosphere(const AtmosphereSettings& a);
    const AtmosphereSettings& atmosphere() const { return atmosphere_settings_; }

    // Order-independent transparency (weighted blended, McGuire & Bavoil
    // 2013). Off: translucent surfaces blend in draw order, so overlapping
    // layers (ghosted elements, X-ray) can show the wrong one in front. On:
    // every translucent fragment is accumulated with a depth weight and
    // resolved once, so the result no longer depends on order. Their depth
    // is written afterwards, so edges and the selection outline still see
    // them.
    void setOrderIndependentTransparency(bool on);
    bool orderIndependentTransparency() const { return oit_enabled_; }

    // Frame the current selection: union the selected objects' world AABBs and
    // fit the camera to them (same 1.30 padding as the desktop "F" hotkey).
    // No-op with an empty selection or no resolvable AABBs; returns whether it
    // framed anything. Uses the shared selection + computeObjectAabb/frameAabb.
    bool frameSelection();

    // ---- Incremental orbit navigation ---------------------------------------
    //
    // Pixel-delta camera moves, shared by every host (Qt desktop + web).
    // Hosts translate raw pointer/wheel events into these calls and own
    // their own UI concerns (drag promotion, cursor capture); the orbit
    // math lives here so it can't drift between platforms. Each schedules
    // a frame via the host.
    //
    // orbitBy:  drag-right yaws the world right (yaw -= dx), drag-down
    //           tilts the camera up (pitch += dy). 0.4 deg/px matches GL.
    // panBy:    shifts the target in the camera's screen plane; world
    //           units/pixel track the frustum height at the pivot so the
    //           feel is zoom-independent. Needs the viewport height.
    // dollyBy:  each wheel notch zooms ~10% (distance *= 0.9^notches);
    //           positive notches zoom in.
    void orbitBy(float dx_px, float dy_px);
    void panBy(float dx_px, float dy_px, int viewport_height_px);
    void dollyBy(float notches);

    // ---- Pivot indicator ----------------------------------------------------
    //
    // The RGB triad drawn at the orbit target while the user navigates, so it's
    // obvious what the camera is turning around. Hosts gate it: (true) when an
    // orbit / pan drag starts, (false) when it ends. `hide_after_ms` > 0 arms an
    // afterglow instead — the wheel path uses it so a zoom without a held drag
    // still shows the pivot for a moment. State lives here (not in the host) so
    // desktop and web behave identically; render() consults it each frame and
    // keeps requesting frames until an armed afterglow expires.
    void setPivotIndicatorVisible(bool visible, int hide_after_ms = 0);
    bool pivotIndicatorVisible() const;

    // Blender floor axes through world 0,0,0 along world X and Y, i.e.
    // before the false-origin shift. X and Y only, `size` metres either
    // side. They share the grid's distance fade. The survey point is a
    // separate amber survey marker at viewer (0,0,0), where the false origin
    // is drawn, and is shown with these axes. Default size 1000. Off until a
    // host turns it on.
    void setOriginAxesVisible(bool visible);
    bool originAxesVisible() const { return origin_axes_visible_; }

    // The small X/Y/Z gizmo in the corner of the view (on by default). A page
    // that presents the model rather than edits it turns it off.
    void setCornerAxisVisible(bool visible) {
        if (corner_axis_visible_ == visible) return;
        corner_axis_visible_ = visible;
        host_->requestFrame();
    }
    bool cornerAxisVisible() const { return corner_axis_visible_; }
    void toggleOriginAxes();
    void setOriginAxesSize(float size_metres);
    float originAxesSize() const { return origin_axes_size_; }

    // Floor fade for the grid and the X/Y axes. `near_factor` and `far_factor`
    // are multiples of the camera distance (0.35 starts the fade at 35% of
    // the view distance). Colour is the background, so the floor dissolves
    // into it. `mode` is 1 linear or 2 exp2; `enabled` false turns the fade off.
    void setFog(bool enabled, int mode, float near_factor, float far_factor, float density);
    void setFogEnabled(bool enabled);
    bool fogEnabled() const { return fog_enabled_; }
    void toggleFog();
    int fogMode() const { return fog_mode_; }
    float fogNearFactor() const { return fog_near_factor_; }
    float fogFarFactor() const { return fog_far_factor_; }
    float fogDensity() const { return fog_density_; }

    // ---- First-person / fly navigation --------------------------------------
    //
    // Shared fly-camera math (desktop + web). The HOST owns the fly-mode flag,
    // held-key tracking, cursor/pointer-lock, and per-frame timing; it calls
    // these each frame while flying. Behaviour is identical across platforms.
    //
    // flyMove:  WASD moves in the view plane, QE rises/falls along world +Z;
    //           forward = eye→target so it doesn't snap after orbiting. `boost`
    //           (Shift) is 5x. Speed is metres/second (flyAdjustSpeed tunes it);
    //           `dt` seconds is clamped to 0.1 so a stall can't warp the camera.
    // flyLook:  mouse-look — turn the camera in place (yaw/pitch) with the eye
    //           pinned; pixel deltas, 0.2 deg/px, pitch clamped to ±89.9.
    // flyAdjustSpeed: wheel scales the move speed (x1.25 per notch, clamped).
    void flyMove(bool fwd, bool back, bool right, bool left,
                 bool up, bool down, bool boost, float dt_seconds);
    void flyLook(float dx_px, float dy_px);
    void flyAdjustSpeed(float notches);
    float flySpeed() const { return fly_move_speed_; }

    void toggleProjection();
    bool projectionOrtho() const { return projection_ortho_; }
    std::string cameraString() const;
    CameraState cameraState() const;
    // The orbit camera's world-space eye, derived from (target, distance, yaw,
    // pitch). Exposed so hosts reporting camera position don't re-implement the
    // orbit convention — buildViewProj feeds lookAt from exactly this point.
    Eigen::Vector3f cameraEye() const;

    // Re-aim the orbit camera so [mn, mx] fits the view with `padding`
    // headroom (1.10 typical). Used by viewAll and focusOnSelectedObject.
    void frameAabb(const float mn[3], const float mx[3], float padding);

    // Per-object AABB lookup. Aggregates every instance of `object_id`
    // across every loaded model. Two overloads — float[3] for internal
    // callers; the Eigen::Vector3f overload exists so bonsai's volume
    // readout + focus paths compile unchanged.
    bool computeObjectAabb(uint32_t object_id, float mn[3], float mx[3]) const;
    bool computeObjectAabb(uint32_t object_id,
                           Eigen::Vector3f& mn, Eigen::Vector3f& mx) const;

    // The same box for many objects at once, 6 floats each: the least corner,
    // then the greatest. An object that is not there, or was removed, gets a
    // box with the least corner over the greatest.
    void computeObjectAabbs(const std::uint32_t* object_ids, std::size_t count, float* out) const;

    // Sum of mesh-local volumes (m³) of every instance whose object_id
    // is in `object_ids`. Each instance is scaled by |det(placement_3x3)|
    // to pick up mapped-item scale/mirror; signed-tetrahedra absolute
    // value means winding is ignored. Volumes are precomputed at
    // applyCachedModel — this call is just lookups + multiplies.
    double volumeOfObjects(const std::vector<uint32_t>& object_ids) const;
    // Per-object variant. Used by the Volume tool to drive both the
    // total HUD and the per-object overlay labels at AABB centres.
    std::vector<std::pair<uint32_t, double>>
        volumesPerObject(const std::vector<uint32_t>& object_ids) const;

    // ---- Pipeline construction --------------------------------------------
    //
    // buildPipelines creates the main render pipelines (opaque +
    // transparent variants), bind group layouts, the per-frame UBO,
    // and the WGSL shader module. Called once after the device + queue
    // come up + the surface format is picked.
    //
    // ensureSelectionFlagsBuffer (re)allocates the selection flags
    // storage buffer geometrically as next_object_id_ grows, and
    // (re)builds the frame bind group when its referenced buffers
    // change. uploadSelectionFlagsIfDirty flushes
    // selection_.fillFlagsArray() into the GPU when selection_'s dirty
    // flag is set — called once per frame at render time.
    bool buildPipelines();
    // Pick the shader for what the settings ask and rebuild the pipelines that
    // use it when that changes.
    void updateSceneLook();
    // The one that draws surfaces now: the main shader, or the one with the
    // "@scene" parts of MAIN_WGSL, made when a scene first asks for it.
    WGPUShaderModule surfaceModule();
    bool buildSurfacePipelines();
    bool buildOitSurfacePipeline();
    bool buildGroundPipeline();
    void ensureSelectionFlagsBuffer();
    void uploadSelectionFlagsIfDirty();

    // Build the FrameUniforms struct (view-proj + lighting + section
    // planes + xray cap) from current camera + section_planes_ +
    // xray_alpha_cap_ and upload it via the queue. Called once per
    // render() at frame start, before any draw encode.
    void updateFrameUniforms();

    // ---- wgpu lifecycle ----------------------------------------------------
    //
    // initWgpu brings up the wgpu instance, gets the platform surface
    // from host_->createSurface, requests adapter + device + queue,
    // probes the streaming pool capacity, starts the background loader
    // thread, and picks the swap-chain surface format. Does NOT build
    // pipelines — the host runs the pipeline construction after this
    // (so VW can still keep its HiZ / edge / pick / overlay builders
    // co-located).
    //
    // `web_limits` forces the WebGPU spec mandatory floor (128 MB max
    // storage binding, 256 MB max buffer) instead of the adapter's
    // actual maximum — used by --web-limits to verify chunking fits
    // through browser constraints.
    //
    // shutdown tears down everything ViewportCore owns. The host's own
    // teardown (depth/MSAA/HiZ/edge/pick attachments + overlays) must
    // run BEFORE this call so its device-owned resources release
    // against a still-live device.
    bool initWgpu(bool web_limits);
    void shutdown();

#if defined(__EMSCRIPTEN__)
    // Async-init driver for the web. The spin-wait pattern in initWgpu()
    // doesn't work on Dawn-web — RequestDevice's callback never fires
    // when the caller is parked inside an Asyncify spin loop, even with
    // AllowSpontaneous + emscripten_sleep yields. The fix is to mirror
    // the original main_web.cpp spike: nested callbacks, no spin.
    // Fires `on_complete(true)` once instance + adapter + device + queue
    // + pool + surface_format_ are all in place; on any failure, fires
    // on_complete(false). Caller is responsible for calling
    // buildPipelines + buildHiz/Edge/Pick + scene-load after on_complete.
    void initWgpuAsyncWeb(std::function<void(bool ok)> on_complete);
#endif

    // ---- Chunk residency (#84-n) ------------------------------------------
    //
    // Build the per-chunk WGPUBindGroup over its current pool slices +
    // shared model storage. Idempotent — releases any previous bind group
    // first. Called after a slice's bytes have been written via
    // applyStreamedChunk, and from buildModelBindGroup for every chunk
    // at model-load time.
    void buildChunkBindGroup(ModelGpuData& m, std::size_t chunk_idx);

    // Pool-allocate vertex + index slices for the chunk, queueWriteBuffer
    // the bytes, build the bind group, flip is_resident=true. Returns
    // false on pool OOM (caller should have made room first); on
    // failure, no slices are claimed and is_resident stays false.
    // Called from the worker-result drain (async) and from
    // loadChunkBytesAndUploadGpu (sync first-frame fallback). Fires
    // on_volume_dirty_ when this chunk filled in any mesh-local volume
    // so consumers (the Volume tool's HUD) can refresh.
    bool applyStreamedChunk(ModelGpuData& m, std::size_t chunk_idx,
                            const std::vector<std::uint8_t>& vbytes,
                            const std::vector<std::uint32_t>& idx);

    // Synchronous-fallback path: read this chunk's byte ranges from
    // the .ifcview file directly (no worker thread) and apply. Used by
    // the screenshot test on first frame, and any caller that needs a
    // chunk resident inside the same call (no deferred-state to
    // manage). Returns true on success.
    bool loadChunkBytesAndUploadGpu(ModelGpuData& m, std::size_t chunk_idx);

    // Release the chunk's pool slices + bind group, clear residency.
    // No-op if !c.is_resident.
    void unloadChunk(ModelGpuData& m, std::size_t chunk_idx);

    // Build the worker request for a chunk. Walks the chunk's mesh_ids
    // and derives scatter-gather byte/index ranges from each mesh's
    // .ifcview offsets. Pure function of model + chunk metadata; safe to
    // call from the main thread.
    static StreamingThread::Request makeChunkRequest(
        const ModelGpuData& m, std::size_t chunk_idx, std::uint32_t session_model_id);

    // Per-frame streaming driver. Called from render() after cull. Walks
    // every model's chunks once for residency bookkeeping, drains the
    // worker's completed results into the pool, then enqueues new
    // requests for visible non-resident chunks (LRU + priority eviction
    // when the pool can't fit). Triggers host_->requestFrame() while
    // residency is still settling so the render loop keeps ticking.
    void driveStreamingLoads();

    // Start as many queued web chunk loads as the in-flight cap allows. Called
    // from driveStreamingLoads and, crucially, from each load's completion —
    // which is what decouples fetching from the render loop.
    void pumpWebChunkLoads();

    // ---- .ifcview / direct load (#84-q) -----------------------------------
    //
    // Apply a parsed .ifcview's metadata + planned chunk layout to
    // models_gpu_[session_model_id]. Builds the per-chunk small buffers
    // (visible_draws / prefix_sums / per_chunk_uniform), the per-model
    // mesh + instance storage SSBOs, and the spatial chunk plan; chunk
    // vertex/index slices stay non-resident until the streaming loader
    // brings them in. Triggers an auto-viewAll on the first model (so a
    // freshly-loaded scene frames itself).
    void applyCachedModel(std::uint32_t session_model_id, StreamingIfcView metadata);
    // The model's required-tier buffers (mesh + instance storage, per-chunk
    // cull buffers) as one allocation unit — see allocateRequired. False
    // when the device cannot fit them even after the cache yielded.
    bool createModelBuffers(std::uint32_t session_model_id, ModelGpuData& m,
                            const std::vector<MeshGpu>& mesh_gpu,
                            const std::vector<InstanceGpu>& inst_gpu);

#if defined(__EMSCRIPTEN__)
    // Web byte-range load (#88). Streams a .ifcview from a JS-side source
    // WITHOUT copying the whole file into the wasm heap: head + tail metadata
    // are read via byte ranges, the streaming model is built, and it is tagged
    // web-sourced so each chunk's vertex/index ranges are pulled lazily.
    // Asynchronous — returns immediately and frames the model from the JS
    // completion callback. APPENDS the model (federation); call resetScene()
    // first to replace. `source_id` indexes the JS byte-source registry
    // (Module.__ifcvSources[source_id] — a picked File or remote URL, already
    // sized by shell.html); each federated model streams from its own source.
    // `source_label` is a log/identity tag.
    //
    // `on_loaded` (optional) fires once the model is in the scene, carrying the
    // session_model_id that was allocated for it. That id is minted inside the
    // async range-read chain, so a caller holding only a source_id has no other
    // way to learn it — which is what the federation layer needs in order to
    // bind per-model state (transform, display name) that JS may have set
    // against the source_id before the load finished.
    void loadIfcViewMetadataWeb(int source_id, std::string source_label,
                                std::function<void(std::uint32_t)> on_loaded = {});
    void setModelFederationSource(std::uint32_t session_model_id, int source_id);

    // On-demand fetch of the v15 element metadata block (elements + string
    // table) for a web-streamed model — what a UI (object tree / selected-name
    // / search) needs, fetched only when asked so first paint never waits on
    // it. Populates ModelGpuData.elements/string_table; fires done(ok). At most
    // one fetch per model.
    void loadElementMetadataWeb(std::uint32_t session_model_id,
                                std::function<void(bool)> done = {});

    // loadElementMetadataWeb fanned out over every model in the scene, firing
    // done(ok) once the last one lands (ok = every model resolved). Backs the
    // JS getObjects() API, which needs the whole federation's element tables.
    void loadAllElementMetadataWeb(std::function<void(bool)> done);

    // Demo consumer of the element metadata fetch: on pick, ensure the owning model's
    // property block is loaded (loadElementMetadataWeb — fetched once, on
    // demand), then log the picked object's IFC GUID. The first pick triggers
    // the network fetch; later picks reuse the cached element table.
    void logSelectedObjectGuidWeb(std::uint32_t object_id);

    // Kick off the async read of one chunk's vertex + index byte ranges (from
    // the active web source). applyStreamedChunk runs in the JS completion
    // callback; c.is_loading is held until then. No-op if the model/chunk
    // vanished mid-flight (e.g. a resetScene landed between issue and done).
    void beginWebChunkLoad(std::uint32_t session_model_id, std::size_t chunk_idx);
#endif

    // Streaming progress for a loading UI: resident vs total streaming chunks
    // across all models. total == 0 means no streaming model is set up yet
    // (still in the metadata phase). Cheap; safe to poll every frame.
    void streamingProgress(int& resident_chunks, int& total_chunks) const;

    // Per-model progress for a federation loading UI. count() is how many
    // models have metadata (are in the scene); progress(idx,…) gives the
    // idx-th model's resident/total chunks, ordered by session_model_id — which
    // is minted when a load is REQUESTED, so this is the order the host asked
    // for its models, not the order their reads finished. Each model keeps a
    // stable UI slot as it streams.
    int  streamingModelCount() const;
    void streamingModelProgress(int idx, int& resident_chunks,
                                int& total_chunks) const;
    // The same by session model id. total 0: unknown model or unloaded.
    void modelChunkProgress(std::uint32_t session_model_id, int& resident_chunks,
                            int& total_chunks) const;
    // While hidden, stream all of the model's chunks anyway (no view or size
    // test), so it can be shown complete. No effect on a shown model.
    void setModelPrefetch(std::uint32_t session_model_id, bool on);
    // Draw only a share of the model's pixels (0..1), in a screen dither
    // pattern; `other_half` takes the pixels the normal pattern leaves. Two
    // models at shares s (normal) and 1 - s (other half) cover each pixel
    // exactly once: a cross-fade without blending or a depth sort.
    // share < 0 draws the model in full again.
    void setModelFade(std::uint32_t session_model_id, float share, bool other_half);

    // A model's slot in that load order, i.e. the `idx` streamingModelProgress
    // wants, for a session_model_id. -1 when the model is gone. The one place
    // the session-id → UI-slot mapping is derived.
    int modelLoadIndex(std::uint32_t session_model_id) const;

    // One row of the element table: the IFC identity behind a rendered
    // object_id, plus which model it came from, said two ways.
    //
    // `model_index` is the load-order slot (modelLoadIndex) — a POSITION, so it
    // shifts if an earlier model fails to load. `source_id` is the JS byte-source
    // the model was added from (-1 when it came from somewhere else), which the
    // host minted itself and which never moves. Prefer the latter for
    // attributing an object to a file; the index is for UI slots.
    struct ElementRef {
        std::uint32_t object_id   = 0;
        int           model_index = -1;
        int           source_id   = -1;
        std::string   guid;
        std::string   name;
        std::string   type;
    };

    // Every object in the scene, across every model whose element metadata is
    // resident. On web that means calling loadAllElementMetadataWeb first —
    // models still lazily un-fetched simply contribute nothing.
    std::vector<ElementRef> elements() const;
    // One model's elements (by load-order index, same as modelProgress),
    // handed out as slices into the model's string table — valid only for
    // the duration of the visit, no per-element string copies. The web
    // objects export serialises hundreds of thousands of elements straight
    // from these; materialising ElementRefs there tripled the peak heap.
    struct ElementSlices {
        std::uint32_t object_id = 0;
        int           source_id = -1;
        const char*   guid = nullptr; std::uint32_t guid_len = 0;
        const char*   name = nullptr; std::uint32_t name_len = 0;
        const char*   type = nullptr; std::uint32_t type_len = 0;
    };
    void visitModelElements(int model_index,
                            const std::function<void(const ElementSlices&)>& visit) const;

    // The single element behind one object_id — the pick path's lookup, which
    // must not pay for materialising the whole table. Scans only the model that
    // owns the id. False when the id is unknown or its metadata isn't resident.
    bool elementForObject(std::uint32_t object_id, ElementRef& out) const;

    // Byte-level streaming progress for a combined loading bar. total = all
    // geometry bytes; needed = bytes the current view wants (contribution-
    // culled working set); loaded = the resident subset of needed. Lets the UI
    // show "loaded / needed" for this view and "needed / total" as context.
    void streamingByteProgress(std::uint64_t& total_bytes,
                               std::uint64_t& needed_bytes,
                               std::uint64_t& loaded_bytes) const;

    // Direct-load (bonsai-side) entry points. Bonsai's SceneLoader feeds
    // the viewer one mesh + one instance at a time, then calls
    // finalizeModel once everything's staged. The staging map lives on
    // ViewportCore so both halves can share it.
    void uploadStreamedMesh(const StreamedMesh& mesh);
    void uploadStreamedInstance(const StreamedInstance& instance_record);
    // The georef and element table of a staged model, for an embedder that
    // keeps them in the core (the web viewer). finalizeModel hands them to
    // applyCachedModel, which seeds them exactly as for a cached open.
    // `elements` carry model-local object ids, like the instances.
    void stageModelMetadata(std::uint32_t session_model_id,
                            const ModelGeoref& georef,
                            std::vector<ElementTableRecord> elements,
                            std::string string_table);
    void finalizeModel(std::uint32_t session_model_id);
    // A fresh session model id, for an embedder that streams a model in.
    std::uint32_t allocateSessionModelId() { return next_session_model_id_++; }

    // ---- Cross-chunk + screenshot capture (#84-v) -------------------------
    //
    // Rebuild every chunk's bind group for the supplied model. No-op
    // when the model has no GPU storage yet (empty load — the chunk
    // draw loop skips it anyway).
    void buildModelBindGroup(ModelGpuData& m);

    // Arm a one-shot screenshot capture. The next render() encodes a
    // surface-to-buffer copy alongside the main pass, maps it back to
    // RGBA8, and saves a PNG at `path`. `quit_after` requests host
    // shutdown once the capture writes — the host's quit() decides
    // when (synchronously or queued).
    void captureNextFrameToPng(const std::string& path, bool quit_after);
    bool pending_screenshot_quit_ = false;

    // Encode a surface-to-buffer copy of the swapchain texture into the
    // supplied encoder. Returns the allocated readback buffer (caller
    // releases) and writes the row-aligned bytes-per-row through
    // `padded_bpr_out`. The caller is expected to wait for queue submit
    // before calling finalizeScreenshotCapture below.
    WGPUBuffer encodeScreenshotCapture(WGPUCommandEncoder enc,
                                       WGPUTexture surface_texture,
                                       std::uint32_t& padded_bpr_out);

    // After queue submit, map the staging buffer back to host memory,
    // BGRA→RGBA-swap into a tightly-packed RGBA8 image, hand it to
    // host_->saveScreenshotRgba8, then release the staging buffer.
    // Clears pending_screenshot_path_ and (when pending_screenshot_quit_
    // was set) invokes host_->quit().
    void finalizeScreenshotCapture(WGPUBuffer capture_buffer,
                                   std::uint32_t padded_bpr);

    // ---- Section planes (#84-y) -------------------------------------------
    //
    // Append a section plane at the supplied surface hit, with a normal
    // auto-flipped toward the camera so the first click reveals the
    // surface the user just clicked, and selects it. A point on the face of
    // a cut that is there already selects that one and brings its gizmo to
    // the point, instead of a second cut in the same place. Returns false
    // when the kMaxSectionPlanes cap is already reached.
    bool addSectionPlaneAtSurface(const Eigen::Vector3f& point,
                                  const Eigen::Vector3f& normal,
                                  float visual_radius);

    // Remove a single section plane by index (no-op when out of range).
    void removeSectionPlane(int index);

    // Cut away the other side of a plane instead (no-op when out of range).
    void flipSectionPlane(int index);

    // Drop every section plane. No-op when none are active.
    void clearSectionPlanes();

    // Number of active section planes (0..kMaxSectionPlanes).
    int sectionPlaneCount() const { return int(section_planes_.size()); }
    const std::vector<SectionPlane>& sectionPlanes() const { return section_planes_; }

    // Replace every section plane at once (up to kMaxSectionPlanes), each
    // cutting away the side its normal points to. For scripted cutaways: a
    // section box is six planes with outward normals, and moving them every
    // frame animates the cut. `show_gizmo` false hides the planes' arrows,
    // which a presentation does not want; the interactive section tool turns
    // them back on.
    void setSectionPlanes(const std::vector<SectionPlane>& planes, bool show_gizmo);

    // The selected section plane (drawn highlighted; the target of a delete), or
    // -1 for none. Index is kept valid as planes are added/removed/cleared.
    void setSelectedSectionPlane(int index);
    int  selectedSectionPlane() const { return section_selected_index_; }

    // The plane under the mouse, drawn light blue, or -1.
    void setHoveredSectionPlane(int index);

    // Whether the planes' gizmos are drawn and can be hit. The cuts stay.
    void setSectionGizmoVisible(bool visible);

    // ---- Section gizmo interaction (shared desktop + web) -------------------
    //
    // All coords are LOGICAL (CSS) pixels; the core derives the logical viewport
    // from the host. hitTestSectionGizmo returns the plane index whose gizmo
    // arrow is near (x,y), and hitTestSectionPlane the one whose square is there, or
    // -1. The drag trio slides a plane along its normal: begin captures the plane
    // origin + press point, update reprojects and moves it, end finishes and
    // cancel puts it back. sectionDragMeters is how far it is from there.
    int  hitTestSectionGizmo(int x, int y, float reach_px = SectionGizmoRenderer::kArrowReachPx);
    int  hitTestSectionPlane(int x, int y);
    bool beginSectionDrag(int gizmo_index, int mouse_x, int mouse_y);
    void updateSectionDrag(int mouse_x, int mouse_y);
    void endSectionDrag() { section_drag_active_ = false; }
    void cancelSectionDrag();
    bool sectionDragActive() const { return section_drag_active_; }
    float sectionDragMeters() const;

    // ---- Render loop (#84-x) ----------------------------------------------
    //
    // Encode one frame: acquire the swapchain texture, run cull (parallel
    // when WGPU_CULL_THREADS!=0), drive streaming residency, encode the
    // two-pass main draw, edge pass, HiZ resolve, and (optionally) the
    // screenshot capture. Calls host_->encodeOverlaysInMainPass and
    // host_->encodeOverlaysPostMain for the overlay layers (still
    // Qt-bound), and host_->onFrameStats for the bench / status bar
    // listeners. Idempotent re: framebuffer size — reconfigures the
    // surface on Outdated/Lost. Returns early when the surface query
    // fails so the next frame retries cleanly.
    void render();

    // The two halves of render() that a snapshot tile reuses. cullScene runs
    // the CPU cull for `vp` (interactive: motion threshold, HiZ and the cull
    // cache; otherwise none of them, and the cache is invalidated).
    // encodeScene encodes the main pass and the passes that read its depth
    // into `view`; interactive adds the gizmos, overlays and HiZ resolve and
    // returns the HiZ slot it submitted (-1 otherwise).
    void cullScene(const Eigen::Matrix4f& vp, float focal_px, bool interactive);
    int  encodeScene(WGPUCommandEncoder enc, WGPUTextureView view,
                     const Eigen::Matrix4f& vp, const float clear_rgba[4],
                     int viewport_w_px, int viewport_h_px, bool interactive);

    // ---- Surface configuration (#84-u) ------------------------------------
    //
    // Configure the swapchain at the given physical size. Picks a present
    // mode from caps + preference order (Mailbox → Immediate → FifoRelaxed
    // → Fifo, overridable via WGPU_PRESENT_MODE), reconfigures the
    // surface, then (re)allocates the depth + MSAA color + HiZ resolve
    // textures and invalidates the HiZ + edge bind groups so they
    // rebuild against the new depth view on next encode.
    void configureSurface(int width_px, int height_px);

    // ---- HiZ + framebuffer attachments (#84-r) ----------------------------
    //
    // Build the HiZ resolve pipeline (and shader module + BGL + uniform
    // buffer). Run once during init, after buildPipelines but before the
    // first render. Returns false on pipeline creation failure.
    bool buildHizPipeline();

    // (Re)allocate the resolve depth texture + ping-pong staging buffers
    // to match a viewport_w x viewport_h surface. Idempotent when
    // dimensions match. Resets ping-pong state so any in-flight map is
    // dropped (caller already ensured the surface resize blocked).
    void ensureHizTextures(int viewport_w, int viewport_h);
    // Drop just the resolve texture + staging buffers (pipeline stays),
    // resetting the ping-pong state. ensureHizTextures recreates them.
    void releaseHizTextures();

    // Tear down every HiZ-owned wgpu resource (pipeline + textures +
    // staging buffers + pyramid). Called from shutdown() before
    // device_ is released.
    void releaseHizResources();

    // Encode the per-frame resolve pass + texture-to-buffer copy into
    // the supplied command encoder. Picks an idle ping-pong slot (or
    // returns -1 when both slots are still in flight). Returns the
    // chosen slot so the caller can later call startHizMap on it.
    int encodeHizResolve(WGPUCommandEncoder enc);

    // Queue the async map for the given slot. Records the VP the
    // resolve was rendered with so the eventual readback knows which
    // matrix produced the depth.
    void startHizMap(int slot, const Eigen::Matrix4f& vp_used);

    // Drain any mapAsync completions that fired since last frame,
    // rebuild the CPU mip pyramid from the freshly-mapped data, swap
    // it into hiz_pyramid_. Non-blocking — frames where no slot has
    // completed just leave the pyramid untouched.
    void drainHizReadbacks();

    // Per-instance HiZ occlusion test. Projects the AABB through
    // hiz_vp_ (the matrix the pyramid was rendered with), maps to mip
    // pixel coords, max-reduces across the covered area, rejects when
    // the AABB's nearest projected z is behind the pyramid coverage.
    bool aabbOccludedByHiz(const float mn[3], const float mx[3]) const;

    // Ensure the main render-pass depth attachment matches the current
    // surface size. Created with MSAA + TextureBinding usage so the HiZ
    // resolve can sample it. Idempotent when dimensions match.
    void ensureDepthTexture(int w, int h);
    void releaseDepthTexture();

    // MSAA color attachment for the main pass. Same lifecycle pattern
    // as the depth texture above.
    void ensureMsaaColorTexture(int w, int h);
    void releaseMsaaColorTexture();

    // ---- Edge silhouette post-process (#84-s) -----------------------------
    //
    // Build the edge pipeline + shader + BGL. Run after initWgpu's
    // device is up. Returns false on pipeline creation failure.
    bool buildEdgePipeline();

    // Encode the edge silhouette fullscreen pass into the supplied
    // command encoder. No-op when edges_enabled_ is false or the
    // pipeline / depth view / surface view is null. Lazily builds the
    // bind group on first call after a surface resize.
    void encodeEdgePass(WGPUCommandEncoder enc, WGPUTextureView surface_view);

    // Tear down the edge pipeline + bind group + supporting state.
    // Called from shutdown() before the device dies.
    void releaseEdgeResources();

    // ---- Selection silhouette outline -------------------------------------
    //
    // A halo drawn just outside the selected objects. The fs_main selection
    // tint mixes toward blue, which says nothing on an object that is already
    // blue; the halo is a fixed colour against the BACKGROUND instead, so it
    // reads whatever the element is painted.
    //
    // Build the mask + dilation pipelines. Run after buildPipelines(), which
    // owns the shader module and pipeline layout the mask pass reuses.
    bool buildSelectionOutlinePipelines();

    // (Re)allocate the coverage mask + dilation scratch to the surface size.
    // Idempotent when dimensions match.
    void ensureSelectionOutlineTextures(int w, int h);
    void releaseSelectionOutlineTextures();

    // Coverage pass: draws the selection into the mask, depth-tested against
    // the main pass's z so only visible surface contributes. Must be encoded
    // after the main pass and before encodeSelectionOutlinePass.
    void encodeSelectionMaskPass(WGPUCommandEncoder enc, const Eigen::Matrix4f& vp);

    // Dilate the mask and composite the halo onto the resolved surface.
    // `dpr` scales the ring widths so they hold their apparent size on a
    // HiDPI canvas. No-op when nothing is selected.
    void encodeSelectionOutlinePass(WGPUCommandEncoder enc,
                                    WGPUTextureView surface_view, float dpr);

    void setSelectionOutlineEnabled(bool on) { selection_outline_enabled_ = on; }
    bool selectionOutlineEnabled() const     { return selection_outline_enabled_; }

    // ---- Section caps ------------------------------------------------------
    //
    // Fill the cross-section where a section plane cuts through a solid (see
    // SectionCapRenderer). On by default; never drawn in x-ray, where the
    // point is to see through.
    void setSectionCapsEnabled(bool enabled);
    bool sectionCapsEnabled() const { return section_caps_enabled_; }
    void setSectionCapStyle(const SectionCapStyle& style);
    const SectionCapStyle& sectionCapStyle() const { return section_cap_style_; }

    // Build the accumulation pipeline; buildPipelines() calls it.
    bool buildSectionCapPipeline();

    // Accumulate the cap parity for this frame. Must be encoded before the
    // main pass, which composites the result. Returns false when there is
    // nothing to cap.
    bool encodeSectionCapAccumPass(WGPUCommandEncoder enc);

    // Whether caps are being drawn at all this frame.
    bool sectionCapsActive() const;

    // Whether the pixel can show a cap: caps are active and its view ray
    // enters the kept region through a section plane. Fills the point on that
    // plane and the plane's normal.
    bool sectionCapRayEntry(int x_pixels, int y_pixels,
                            Eigen::Vector3f& point_out, Eigen::Vector3f& normal_out) const;

    // ---- Pick + raycast (#84-t) -------------------------------------------
    //
    // Build the pick pipeline. Reuses the main shader module's
    // vs_pick / fs_pick entry points + pipeline_layout_ (same bindings
    // as the main draw). Single-sample target. Returns false on
    // pipeline creation failure.
    bool buildPickPipeline();

    // (Re)allocate the pick MRT attachments + readback staging buffers
    // to the supplied size. Idempotent when dimensions match. Created
    // eagerly with the other attachments in configureSurface on the desktop;
    // the pick entry points call it again only as the retry after a pressure
    // shrink, and bail when it returns false. On the web a marquee, or a frame
    // with feature edges or AO, makes them.
    bool ensurePickAttachments(int w, int h);
    // The raw (unscoped) creation ensurePickAttachments wraps.
    void createPickAttachments(int w, int h);

    // Encode the one-shot pick pass + copy the (x, y) texel into the pick
    // staging buffer(s) and submit. Caller validates bounds/attachments.
    void encodePickReadbackToStaging(int x_pixels, int y_pixels, bool want_normal);

    // Encode the pick pass + copy the (x,y,w,h) object_id sub-rect into
    // box_pick_staging_buffer_ and submit. Clamps the rect (x/y/w/h in-out) and
    // reports the padded bytes-per-row + total mapped size. Shared by the sync
    // picksInRect and async picksInRectAsync — they differ only in the map.
    // False if nothing is pickable or the rect is empty.
    bool encodeBoxPickToStaging(int& x, int& y, int& w, int& h,
                                std::uint64_t& padded_bpr_out,
                                std::uint64_t& needed_bytes_out);
    // Read the (already-mapped) box-pick staging buffer → unique non-zero ids in
    // the w×h rect (rows padded to padded_bpr). Unmaps before returning.
    std::vector<std::uint32_t> collectMappedBoxPickIds(std::uint64_t padded_bpr,
                                                       int w, int h,
                                                       std::uint64_t needed_bytes);

    // Build the two hit-bitmask pipelines: vs_pick with depth compare Always,
    // no depth write and no colour targets, so nothing culls a fragment behind
    // another and the pass's only output is a bit per object.
    //   box_pick_pipeline_  fs_boxpick sets the bit: the x-ray marquee.
    //   cap_pick_pipeline_  fs_cappick flips it: the section cap pick, which
    //                       wants the objects with an odd number of faces
    //                       along the ray (see SectionCapRenderer).
    bool buildHitFlagsPipelines();

    // Encode a hit-bitmask pass scissored to (x,y,w,h): zero the bits, draw
    // every visible chunk with `pipeline`, copy the bitmask into
    // hit_flags_staging_buffer_ and submit. Clamps the rect in place and
    // reports the byte count to map. False if nothing is pickable or the rect
    // is empty.
    bool encodeHitFlagsPassToStaging(WGPURenderPipeline pipeline,
                                     int& x, int& y, int& w, int& h,
                                     std::uint64_t& needed_bytes_out);
    // Read the (already-mapped) hit bitmask → the object ids whose bit is set.
    // Unmaps before returning.
    std::vector<std::uint32_t> collectMappedHitIds(std::uint64_t needed_bytes);

    // encodeHitFlagsPassToStaging + a blocking map → the ids. Desktop.
    std::vector<std::uint32_t> hitFlagsPick(WGPURenderPipeline pipeline,
                                            int x, int y, int w, int h);

    // The object whose section cap is drawn at the pixel, or 0. Where solids
    // overlap, any one of them. `normal_out` gets the cut plane's normal.
    std::uint32_t pickSectionCapAt(int x_pixels, int y_pixels,
                                   Eigen::Vector3f* normal_out = nullptr);

    // CPU half of pickSurfaceAt: cast the pixel's world ray against every
    // instance carrying `object_id`, returning the closest hit's world pos,
    // normal (mrt_normal if non-degenerate, else the AABB-face normal), and the
    // instance bounding-sphere radius. Shared by the sync pickSurfaceAt and the
    // async pickSurfaceAtAsync. False if no instance is hit.
    bool raycastSurfaceForObject(std::uint32_t object_id, int x_pixels, int y_pixels,
                                 const Eigen::Vector3f& mrt_normal,
                                 Eigen::Vector3f& world_pos_out,
                                 Eigen::Vector3f& world_normal_out,
                                 float& aabb_radius_out);
    // Decode the RGBA16F pick-normal from the (already-mapped) normal staging
    // buffer into a unit world normal; unmaps. False if degenerate. Shared by
    // the sync pickObjectAt and the async pickSurfaceAtAsync.
    bool decodeMappedPickNormal(Eigen::Vector3f& out);
    // Logical (CSS-px) viewport size from the host framebuffer / DPR, for the
    // section-gizmo hit-test + drag (which work in logical pixels). DPR stays
    // fractional: int(1.25) and int(1.5) would place the grab line off the arrow.
    void sectionLogicalViewport(int& w, int& h) const;
    // Decode the RGBA32F exact world position from the (already-mapped) position
    // staging buffer; unmaps. False if the texel was a miss (w == 0).
    bool decodeMappedPickPosition(Eigen::Vector3f& out);

    // Tear down every pick-owned wgpu resource (pipeline + MRTs +
    // staging buffers). Called from shutdown() before device_ dies.
    void releasePickResources();
    // Only the attachments: the pipelines and buffers stay for the next ones.
    void releasePickAttachments();

    // Encode + readback the single-pixel object_id + normal at (x, y).
    // Returns 0 on miss (or any guard failure). When `normal_out` is
    // non-null, decodes the RGBA16F normal MRT's first texel into a
    // unit world-space normal. Synchronous (interactive click path).
    std::uint32_t pickObjectAt(int x_pixels, int y_pixels,
                               Eigen::Vector3f* normal_out = nullptr);

    // Route a pick result into the selection state machine (replace / add /
    // remove / empty-click-clear), mirroring the desktop click semantics.
    // Marks selection_ dirty for the next render's flush.
    void applyPickToSelection(std::uint32_t object_id, bool add, bool remove);

    // Apply a marquee box-pick result to the selection: plain = replace with
    // `ids`, add = union, remove = subtract. Schedules a frame. Also the
    // programmatic selection primitive for host UIs (an empty `ids` with
    // add=remove=false clears).
    void applyMarqueeToSelection(const std::vector<std::uint32_t>& ids,
                                 bool add, bool remove);

    // Selection accessor. Mirrors ViewportWindow::selection() so hosts can read
    // selectionIds() / activeId(); mutation goes through the apply*ToSelection
    // paths above (they own the dirty flag + frame scheduling).
    const SelectionState& selection() const { return selection_; }

    // ---- Assembly-aware selection (SelectionGroups.h) ----------------------
    //
    // A click selects the whole outermost assembly under the pointer;
    // Shift+click selects the level below it (a nested assembly, the element:
    // all meshes of one product, or the single mesh).
    //
    // Assemblies are host-supplied per key (a source id). The element level
    // needs no host data: object_ids that share an element (same IFC id, or
    // same GlobalId) in one model's element table are one element.
    void setSelectionGroups(int key, std::vector<SelectionGroups::Group> groups);
    void clearSelectionGroups(int key);   // key < 0: all
    // Off: every click takes the single object_id, as before. On by default.
    void setAssemblySelection(bool on);
    bool assemblySelection() const { return assembly_selection_; }
    // Levels under `object_id`, outermost first, with what is resident now.
    std::vector<SelectionGroups::Level> selectionLevels(std::uint32_t object_id) const;

    enum class SelectMode { Replace, Toggle, Add, Remove };
    // Click on `object_id`. Without `deep` (Shift) it takes the outermost
    // level; with it, the level below the top.
    // 0 with Replace clears.
    // `object_id` becomes the active object.
    void selectLevelAt(std::uint32_t object_id, bool deep, SelectMode mode);
    // Grow a marquee hit list to whole outermost levels (plain marquee).
    std::vector<std::uint32_t> expandToAssemblies(const std::vector<std::uint32_t>& ids) const;

#ifdef __EMSCRIPTEN__
    // Fetch the element table of the model owning `object_id` if it is not
    // resident yet, then call `done` (at once when it is).
    void ensureElementTableFor(std::uint32_t object_id, std::function<void()> done);
#endif

    // Visibility + X-ray, shared by desktop (H / Shift+H / Alt+H / Alt+X) and
    // web. Hidden objects are skipped by the cull and xray_alpha_cap_ is read
    // by the frame uniform, both per frame — so each call just mutates state and
    // schedules a frame; no GPU buffers to rebuild.
    void hideSelected();      // hide the selected objects, then clear selection
    void isolateSelected();   // hide everything that is NOT selected
    void showAll();           // clear the hidden set
    void hideAll();           // hide every object in every loaded model
    // Explicit per-object visibility, for host UIs driving a model tree /
    // filter rather than the current selection.
    void setObjectsVisible(const std::vector<std::uint32_t>& object_ids, bool visible);
    // Take objects out of the scene: no draw, pick, bounds, element row or
    // selection, and show all does not bring them back. Object ids are never
    // reused, so a model loaded later cannot be affected. A model left with no
    // object is removed with its GPU memory; its session ids are returned.
    // In a model that keeps other objects, geometry leaves the GPU by chunk:
    // when every object of a chunk is removed.
    std::vector<std::uint32_t> removeObjects(const std::vector<std::uint32_t>& object_ids);
    bool isObjectRemoved(std::uint32_t object_id) const { return visibility_.isRemoved(object_id); }
    bool isObjectHidden(std::uint32_t object_id) const { return visibility_.isHidden(object_id); }
    const std::unordered_set<std::uint32_t>& hiddenIds() const { return visibility_.hiddenIds(); }
    size_t hiddenCount() const { return visibility_.hiddenCount(); }

    // Runtime colour override. `rgba8` is packed 0xAABBGGRR (the byte order the
    // WGSL unpacks); 0 is the sentinel for "no override — use the baked vertex
    // colour", so clearing is just setObjectsColor(ids, 0). An alpha below 255
    // routes the instance through the transparent pass on the next cull, which
    // re-reads the byte every frame — nothing else to invalidate.
    //
    // Writes the CPU instance mirror and re-uploads the touched models' instance
    // records. Cost is one buffer write per model that actually changed, so
    // colouring a whole model is one upload, not one per object.
    void setObjectsColor(const std::vector<std::uint32_t>& object_ids, std::uint32_t rgba8);
    void clearObjectColors();   // drop every override in every model

    // Surface finish per object, packed into one word: byte 0 specular
    // strength, byte 1 gloss (0 broad .. 255 tight highlight), byte 2 sky
    // reflection at grazing angles (Fresnel), 0..255 each; byte 3 the pattern
    // that breaks up a large plain surface, drawn from its world position with
    // no texture (SurfacePattern). 0 is matte and plain, the default. Glass
    // wants a high reflection, which also makes it read more opaque at grazing
    // angles; polished stone or metal a tight highlight.
    // Same upload path as setObjectsColor.
    enum class SurfacePattern { None = 0, Grass = 1, Asphalt = 2, Concrete = 3, Earth = 4, Foliage = 5, Gravel = 6 };
    void setObjectsMaterial(const std::vector<std::uint32_t>& object_ids, std::uint32_t material);
    void clearObjectMaterials();

    // Move objects by a world offset (metres) without touching their
    // placement: an animation aid (an element lowered into place, a storey
    // lifted apart). Held per object id in a GPU buffer the vertex shaders
    // add, so moving thousands of objects every frame costs one buffer
    // write, not an instance re-upload. Culling and the shadow fit follow the
    // moved bounds.
    void setObjectsOffset(const std::vector<std::uint32_t>& object_ids,
                          float dx, float dy, float dz);
    void clearObjectOffsets();

    // Turn objects about an axis through `origin` (world, metres) by
    // `angle_rad`, right-handed about `axis`; an angle of 0 puts them back.
    // For moving parts: a crane's slewing unit, a jib, a gate leaf. Held
    // beside the offset in the same GPU buffer and applied before it, so a
    // turn and a shift together give any rigid move.
    void setObjectsRotation(const std::vector<std::uint32_t>& object_ids,
                            const float origin[3], const float axis[3], float angle_rad);
    void clearObjectRotations();

    // Put each object where its own matrix says (4x4, column-major, world,
    // metres; 16 floats per object), on top of its placement and before a turn
    // or an offset. For a machine whose parts all move at once: one call and
    // one buffer write for the whole pose. The matrix may stretch (a rope, a
    // cylinder rod).
    void setObjectsPose(const std::uint32_t* object_ids, std::size_t count, const float* matrices);
    void clearObjectPoses();

    // Move objects for good: `matrix` (4x4, column-major, metres) goes before
    // the placement of each one, in the frame of its file. The mesh stays; the
    // bounds follow, so culling and picking use the new place. For an edit of
    // a placement; setObjectsOffset is the animation aid.
    void moveObjects(const std::vector<std::uint32_t>& object_ids, const double matrix[16]);

    // Global X-ray: translucent everything. Flips the frame uniform's alpha cap;
    // the cull classifier routes every instance through the transparent pass.
    void toggleXray();
    bool xrayActive() const { return xray_alpha_cap_ < 1.0f; }

    // Sparse RGB axis-aligned line grids (XY / XZ / YZ). A default "base" grid
    // is created at init. setGridVisible is the master switch; upsert replaces
    // a grid with the same id or adds a new one.

    void setGridVisible(bool visible);
    bool gridVisible() const;
    void toggleGrid();
    void upsertViewportGrid(const ViewportGridSpec& spec);
    bool removeViewportGrid(const std::string& id);
    void clearViewportGrids();
    const std::vector<ViewportGridSpec>& viewportGrids() const;

#if defined(__EMSCRIPTEN__)
    // Async object pick for the web build: the object_id of
    // pickSurfaceAtAsync, 0 for a miss.
    void pickObjectAtAsync(int x_pixels, int y_pixels,
                           std::function<void(std::uint32_t)> cb);
    // Async sibling of hitFlagsPick. Shares the marquee's in-flight state, so
    // one issued while a box pick is mapping is dropped → cb({}).
    void hitFlagsPickAsync(WGPURenderPipeline pipeline,
                           int x, int y, int w, int h,
                           std::function<void(std::vector<std::uint32_t>)> cb);
#endif

    // Marquee box select: encode the pick pass, copy the (x, y, w, h)
    // sub-rect of the object_id MRT back, return the set of unique
    // non-zero ids. Synchronous (rare interaction) — desktop only path.
    //
    // In x-ray this instead runs the depth-less box-pick pass (see
    // encodeHitFlagsPassToStaging), so the marquee selects THROUGH occluders —
    // matching what x-ray already lets you see. Outside x-ray the depth-tested
    // MRT read stands, so a marquee still takes only what is actually visible.
    std::vector<std::uint32_t> picksInRect(int x, int y, int w, int h);

#if defined(__EMSCRIPTEN__)
    // Async marquee box select for web (the sync spin-map would hang the JS
    // loop). Same pick pass + rect copy as picksInRect, mapped via a spontaneous
    // callback that delivers the unique non-zero ids to `cb`. One in flight at a
    // time (a box-pick issued while another is mapping is dropped → cb({})).
    void picksInRectAsync(int x, int y, int w, int h,
                          std::function<void(std::vector<std::uint32_t>)> cb);
#endif

    // Run pickObjectAt + raycast against every instance carrying the
    // hit object_id, then return the closest hit's world position,
    // world normal, and (optionally) the bounding-sphere radius. The
    // normal preference goes to the pick MRT's per-fragment value; the
    // AABB-face normal is a fallback.
    bool pickSurfaceAt(int x_pixels, int y_pixels,
                       std::uint32_t& object_id_out,
                       Eigen::Vector3f& world_pos_out,
                       Eigen::Vector3f& world_normal_out,
                       float* aabb_radius_out = nullptr);

#if defined(__EMSCRIPTEN__)
    // Async surface pick for web (the section tool and the page's measure
    // tool): the true surface point and its normal, as snapAtAsync with no
    // reach. One pick or snap at a time.
    struct SurfaceHit {
        bool            found        = false;
        std::uint32_t   object_id    = 0;
        Eigen::Vector3f world_pos    = Eigen::Vector3f::Zero();
        Eigen::Vector3f world_normal = Eigen::Vector3f::UnitZ();
        float           aabb_radius  = 0.0f;
    };
    void pickSurfaceAtAsync(int x_pixels, int y_pixels,
                            std::function<void(SurfaceHit)> cb);

    // The surface at a place, and the corner, midpoint or edge within `reach`
    // pixels of it (0 = the surface only). Only what is in view counts: see
    // ViewportSnap.cpp.
    struct SnapHit {
        SurfaceHit surface;
        SnapPoint  snap;
    };
    void snapAtAsync(float x_pixels, float y_pixels, float reach,
                     std::function<void(SnapHit)> cb);

    // What the path tracer reads: see ViewportTrace.cpp. The page takes the records
    // from the heap as they are, in words of 4 bytes.
    struct TraceMesh {
        std::uint32_t session_model_id, mesh_id;
        std::uint32_t vertex_count, index_count;
        WGPUBuffer    vertex_buffer, index_buffer;   // null when it is not on the GPU now
        std::uint32_t vertex_offset, index_offset;   // bytes
        float         aabb_min[3], aabb_max[3];
    };
    struct TraceInstance {
        std::uint32_t mesh, object_id, color, material;   // mesh: its place in the list
        float         transform[12];                      // mesh to world, 3 rows of 4
    };
    struct TraceScene {
        std::vector<TraceMesh>     meshes;
        std::vector<TraceInstance> instances;
    };
    struct TraceView {
        float eye[3], ortho;
        float right[3], width;
        float up[3], height;
        float forward[3], clip_count;
        float view_proj[16];
        float clip_planes[kMaxSectionPlanes][4];
    };
    // The list stays valid until the next call.
    const TraceScene& traceScene();
    TraceView traceView() const;
    // Another number when the list may have changed.
    std::uint32_t traceRevision() const { return std::uint32_t(scene_epoch_ + object_state_epoch_); }
    WGPUDevice device() const { return device_; }
    WGPUTextureFormat surfaceViewFormat() const { return surface_view_format_; }
#endif

    // Per-pick result for the Area / Length / Volume tools. The
    // composed_transform mirrors InstanceInfo::transform so callers can
    // round-trip from mesh-local back to world without re-deriving it.
    struct MeshLocalPick {
        std::uint32_t object_id   = 0;
        std::uint32_t session_model_id    = 0;
        std::uint32_t mesh_id     = 0;
        float    mesh_local  [3]  = {0, 0, 0};
        float    world_pos   [3]  = {0, 0, 0};
        float    world_normal[3]  = {0, 0, 0};
        float    composed_transform[16] = {1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1};
    };

    // pickSurfaceAt + transform back into the picked instance's mesh-
    // local space, refined against the cached CPU mesh shadow when
    // available (Möller-Trumbore per-triangle). Output sits on a real
    // triangle, not the AABB face. Returns false on miss.
    bool pickMeshLocalAt(int x, int y, MeshLocalPick& out);

    // Bonsai-side raycast helper. Walks every visible instance's
    // world-AABB, then Möller-Trumbore against the cached mesh
    // triangles. `dir` must be a unit vector — distance is the ray's
    // t parameter (= world distance only at |dir|=1).
    struct RaycastHit {
        std::uint32_t object_id    = 0;
        float         distance     = 0.0f;
        float         world_pos[3] = {0, 0, 0};
        float         world_normal[3] = {0, 0, 0};
    };
    bool raycast(const float origin[3], const float dir[3], RaycastHit& out) const;

    // ---- Cull (#84-p) -----------------------------------------------------
    //
    // Per-instance occlusion test, supplied by the caller. Wired by
    // ViewportWindow to its HiZ pyramid (still VW-side) — when the
    // function is null, occlusion is implicitly "miss" and only
    // frustum + contribution culling apply.
    using HizOccludedFn = std::function<bool(const float mn[3], const float mx[3])>;

    // Walk every instance in `m`, frustum-test, contribution-test, and
    // (when `hiz_occluded` is non-null) HiZ-test. Populates each
    // chunk's visible_draws_scratch + prefix_sums_scratch with the
    // partition the render pass will issue. Returns the number of
    // instances HiZ rejected so render() can aggregate the counter.
    // `const` because cull doesn't touch wgpu state — pure CPU work
    // over ModelGpuData scratch fields.
    std::uint32_t cullModelCpuCompute(
        ModelGpuData& m,
        const float planes[6][4],
        const float eye[3],
        const float forward[3],
        const float right[3],
        const float up[3],
        float focal_px,
        float min_radius_px,
        float lod1_threshold_px,
        const HizOccludedFn& hiz_occluded) const;

    // Upload the per-chunk visible-draw + prefix-sum partitions + the
    // per-chunk uniform (counts + the opaque/transparent split point)
    // for every chunk in `m`. Called once per visible model after
    // cullModelCpuCompute fills the scratch.
    void cullModelCpuUpload(ModelGpuData& m);

    // ---- Per-frame cull-cycle debug counters -----------------------------
    //
    // Tally how often the LOD1 pick triggered, how many triangles it
    // saved, and how many instances either had no LOD1 to pick or sat
    // above the threshold. Reset at the end of every render() cycle by
    // the bench / frame-stats path in VW. Mutable so cullModelCpuCompute
    // can stay const for the rest of its data flow.
    mutable std::uint32_t lod1_dbg_count_           = 0;
    mutable std::uint32_t lod0_dbg_eligible_count_  = 0;
    mutable std::uint32_t lod0_dbg_no_lod1_count_   = 0;
    mutable std::uint64_t lod1_dbg_tris_saved_      = 0;

private:
    bool createPool();

    // ---- Memory tiers (see GpuBudget.h) ------------------------------------
    //
    // Every allocation the frame cannot do without — the per-pixel
    // attachments, a model's metadata buffers, readback staging — is
    // "required" and goes through one of these so an out-of-memory is
    // observed and answered by shrinking the geometry cache, instead of
    // surfacing as an invalid resource that aborts in wgpuQueueSubmit.

    // Bytes every per-pixel attachment set costs (MSAA colour + depth,
    // selection mask trio, pick MRT + depth) — sizes the pressure
    // carve-out when an attachment set fails.
    static std::uint64_t attachmentBytesPerPixel();

    // Desktop: the driver's view of the adapter wgpu picked (GpuMemory.h);
    // `valid` false on web or an unsupported driver.
    ifcviewer::GpuMemoryInfo queryDeviceMemory() const;
    // Desktop, at most once a second from render(): refresh the device
    // figures for FrameStats and re-derive the live cache budget from
    // them, shrinking the pool when the device has less to give than the
    // pool holds (another process took memory).
    void pollDeviceMemory();
    // Push budget_ to the pool: the growth ceiling, and a shrink when the
    // pool is over it by at least a sub-buffer.
    void applyBudgetToPool();

    // A required allocation of `bytes` (`what` names it for the log)
    // failed. Lowers the budget, evicts and releases cache sub-buffers
    // down to it, and on desktop waits for the device to actually reclaim
    // them so an immediate retry can succeed. Returns false when the
    // cache had nothing left to give: the device is exhausted and the
    // caller degrades (skips the operation) rather than retrying.
    bool onRequiredAllocationFailed(const char* what, std::uint64_t bytes);
    // Unload every resident chunk whose slices live in pool sub-buffer
    // `sub_idx`; the evictor BufferPool::shrinkToCapacity calls before it
    // releases that sub-buffer.
    void evictChunksInSubBuffer(int sub_idx);

    // Run `create` (one or more wgpu allocations totalling ~`bytes`) under
    // an allocation scope. Desktop: verified synchronously; on failure
    // `release` undoes the attempt, the cache yields, and `create` runs
    // again, until it succeeds or the cache has nothing left to give
    // (false). Web: the resources are used
    // provisionally and true is returned; if the scope later reports a
    // failure the cache yields and `on_web_failure` (if any) corrects
    // course, since the caller has long since moved on.
    bool allocateRequired(const char* what, std::uint64_t bytes,
                          const std::function<void()>& create,
                          const std::function<void()>& release,
                          std::function<void()> on_web_failure = {});
    // allocateRequired for a single buffer: the buffer, or null when the
    // device could not fit it even after the cache yielded.
    WGPUBuffer createRequiredBuffer(const WGPUBufferDescriptor& desc,
                                    const char* what);

    // (Re)create every per-pixel attachment for a width_px × height_px
    // surface as one required allocation. False when they could not be
    // allocated even after the cache yielded; render() then skips the
    // frame rather than submitting with invalid views.
    bool ensureRenderAttachments(int width_px, int height_px);
    void releaseRenderAttachments();

    GpuBudget budget_;
    // Latch: the pool's first driver-refused growth has been answered by
    // carving the margin out of the cache (see render()).
    bool      pool_growth_refusal_handled_ = false;
    // Adapter ids, read once at init, for matching the driver's memory
    // report to the card wgpu is actually using.
    std::uint32_t adapter_vendor_id_ = 0;
    std::uint32_t adapter_device_id_ = 0;
    // Latched false by ensureRenderAttachments when the device could not
    // fit the attachments; re-evaluated on the next configureSurface.
    bool      render_attachments_ok_ = true;

    // The scene's models in load order (ascending session_model_id, minted at
    // request time — see loadIfcViewMetadataWeb). Every per-model API indexes
    // against this, so a model keeps a stable UI slot instead of hopping with
    // unordered_map iteration order.
    std::vector<std::uint32_t> modelIdsInLoadOrder() const;

public:

    // Friend access for ViewportWindow's reference proxies. As each
    // render method moves into ViewportCore it stops needing these
    // (it touches the fields directly); once everything has migrated
    // the friend declaration goes away.
    friend class ViewportWindow;

private:
    ViewportHost* host_;

    // ---- wgpu lifecycle state ------------------------------------------------
    //
    // Plain pointers (wgpu C handles); zero-init means "not yet
    // initialised". Owned by ViewportCore now; reference members in
    // ViewportWindow alias these so the existing call sites don't
    // need to change to use a `core_.` prefix.
    WGPUInstance      instance_           = nullptr;
    WGPUAdapter       adapter_            = nullptr;
    WGPUDevice        device_             = nullptr;
    WGPUQueue         queue_              = nullptr;
    WGPUSurface       surface_            = nullptr;
    WGPUTextureFormat surface_format_     = WGPUTextureFormat_Undefined;
    // Format the colour pipelines + surface view actually render through. Equals
    // surface_format_ on desktop (already sRGB); on web it's the sRGB sibling of
    // the plain-Unorm canvas format so the shader's sRGB encode-cancel works.
    WGPUTextureFormat surface_view_format_ = WGPUTextureFormat_Undefined;
    bool              surface_configured_ = false;

public:
    // Latched by the device-lost callback (web) when the GPU reclaims our
    // device — typically GPU-memory pressure from another client. render()
    // bails while set so the loop doesn't hammer a dead surface (which freezes
    // the tab). Public so the spontaneous C callback can set it.
    bool              device_lost_ = false;
private:

    // ---- Pipelines + bind-group layouts (built once after init) -------------
    //
    // Main render pipeline group: one shader module + two bind group
    // layouts (frame uniforms at group=0, per-model storages at
    // group=1) feeding both the opaque-pass pipeline and the
    // transparent-pass variant. The transparent pipeline shares the
    // shader and layout; it differs only in depthWriteEnabled=False
    // and the SrcAlpha / OneMinusSrcAlpha blend on the color target.
    WGPUShaderModule    main_shader_module_       = nullptr;
    WGPUShaderModule    scene_shader_module_      = nullptr;
    WGPUBindGroupLayout frame_bgl_                = nullptr;  // group 0
    WGPUBindGroupLayout model_bgl_                = nullptr;  // group 1
    WGPUPipelineLayout  pipeline_layout_          = nullptr;
    WGPURenderPipeline  main_pipeline_            = nullptr;
    WGPURenderPipeline  main_pipeline_no_cull_    = nullptr;  // backface culling off
    WGPURenderPipeline  main_pipeline_transparent_ = nullptr;
    bool                backface_culling_         = true;
    // Section-plane gizmo, shared by desktop + web (both render via render()).
    // Lifted out of the Qt-coupled OverlayRenderer so one identical gizmo draws
    // everywhere; the desktop's OverlayRenderer no longer draws it.
    SectionGizmoRenderer section_gizmo_;
    SectionCapRenderer   section_caps_;
    WGPURenderPipeline   section_cap_accum_pipeline_ = nullptr;
    bool                 section_caps_enabled_       = true;
    SectionCapStyle      section_cap_style_;
    // Corner axis gizmo + orbit pivot indicator, likewise shared by desktop +
    // web. Same lift out of the Qt-coupled OverlayRenderer.
    AxisIndicatorRenderer axis_indicator_;
    GridHelperRenderer    grid_helper_;
    ViewportFog           fog_;
    bool                  fog_enabled_      = true;
    int                   fog_mode_         = 1;      // 1 linear, 2 exp2
    float                 fog_near_factor_  = 0.35f;  // × camera distance
    float                 fog_far_factor_   = 2.2f;
    float                 fog_density_      = 0.002f;
    bool                  pivot_indicator_visible_ = false;
    bool                  origin_axes_visible_     = false;
    bool                  corner_axis_visible_     = true;
    float                 origin_axes_size_        = 1000.0f;
    // Only running while an afterglow is armed; a drag-held indicator leaves it
    // invalid so the triad stays up until the host clears it.
    Stopwatch             pivot_indicator_timer_;
    int                   pivot_indicator_hide_ms_ = 0;

    // HiZ occlusion-cull pipeline group. Downsamples MSAA depth into a
    // mip pyramid; consumed by next-frame cull.
    WGPUShaderModule    hiz_shader_module_   = nullptr;
    WGPUBindGroupLayout hiz_bgl_             = nullptr;
    WGPUPipelineLayout  hiz_pipeline_layout_ = nullptr;
    WGPURenderPipeline  hiz_pipeline_        = nullptr;
    WGPUBuffer          hiz_uniform_buffer_  = nullptr;
    WGPUBindGroup       hiz_bind_group_      = nullptr;

    // Downsampled HiZ depth target (single-sampled, 256-wide-by-aspect).
    // The resolve pass writes max-reduced depth into this; one frame later
    // we copy it into a CPU-mappable staging buffer and rebuild the mip
    // pyramid.
    WGPUTexture     hiz_resolve_texture_ = nullptr;
    WGPUTextureView hiz_resolve_view_    = nullptr;
    std::uint32_t   hiz_resolve_w_       = 0;
    std::uint32_t   hiz_resolve_h_       = 0;
    std::uint32_t   hiz_padded_bpr_      = 0;  // bytes per row in the staging buffer

    // Ping-pong async readback. Frame N submits a copy into slot
    // hiz_write_idx_ and calls mapAsync. Frame N+K (K >= 1) calls
    // processEvents to drain; whichever slot signalled completion is
    // mapped, read into hiz_pyramid_, and unmapped — making the pyramid
    // 1+ frames stale (the "slightly-stale depth" pattern). Two slots
    // overlap GPU write with CPU read; we never block on the readback.
    enum class HizSlotState : std::uint8_t { Idle, Mapping, Mapped };
    static constexpr int HIZ_SLOTS = 2;
    WGPUBuffer       hiz_staging_buffers_[HIZ_SLOTS] = { nullptr, nullptr };
    Eigen::Matrix4f  hiz_slot_vp_       [HIZ_SLOTS];
    HizSlotState     hiz_slot_state_    [HIZ_SLOTS] = { HizSlotState::Idle,
                                                        HizSlotState::Idle };
    int              hiz_write_idx_      = 0;

    // CPU mip pyramid (max-reduce). hiz_pyramid_[hiz_mip_offset_[L] + y*W + x].
    std::vector<float>          hiz_pyramid_;
    std::vector<std::uint32_t>  hiz_mip_offset_;
    std::vector<std::uint32_t>  hiz_mip_w_;
    std::vector<std::uint32_t>  hiz_mip_h_;
    Eigen::Matrix4f             hiz_vp_           = Eigen::Matrix4f::Identity();
    bool                        hiz_valid_        = false;
    bool                        hiz_enabled_      = false;
    std::uint32_t               hiz_reject_count_ = 0;  // per-frame stat

    // Per-frame trace budget for WGPU_HIZ_TRACE. The render() loop
    // resets it to kHizTracePerFrame at the start of each frame; the
    // parallel cull workers atomically decrement when logging a
    // rejection.
    mutable std::atomic<int> hiz_trace_budget_{0};

    // GL's HiZ default is 256 wide; we match. Height tracks viewport aspect.
    static constexpr std::uint32_t HIZ_BASE_W = 256;

    // ---- Depth + MSAA color attachments -----------------------------------
    //
    // Owned by core because both the main render pass (still VW-side) and
    // the HiZ resolve pass (now core-side) bind these. Reallocated on
    // surface resize via ensureDepthTexture / ensureMsaaColorTexture.
    WGPUTexture     depth_texture_      = nullptr;
    WGPUTextureView depth_view_         = nullptr;
    int             depth_w_            = 0;
    int             depth_h_            = 0;
    WGPUTexture     msaa_color_texture_ = nullptr;
    WGPUTextureView msaa_color_view_    = nullptr;
    int             msaa_w_             = 0;
    int             msaa_h_             = 0;

    // Edge-silhouette pipeline group. Drawn after the main pass; reads
    // the depth/normal attachments to emit dark outlines.
    WGPUShaderModule    edge_shader_module_   = nullptr;
    WGPUBindGroupLayout edge_bgl_             = nullptr;
    WGPUPipelineLayout  edge_pipeline_layout_ = nullptr;
    WGPURenderPipeline  edge_pipeline_        = nullptr;
    WGPUBindGroup       edge_bind_group_      = nullptr;
    WGPUBuffer          edge_uniform_buffer_  = nullptr;   // near, far (see EDGE_WGSL)
    bool                edges_enabled_        = true;

    // Render-mode state and the post-processing pipelines (ViewportPost.cpp).
    // One shader module and bind-group layout serve all four passes; bind
    // groups are made per frame, since they name the per-pixel attachments.
    RenderMode          render_mode_   = RenderMode::Shaded;
    ShadingSettings     shading_;
    EdgeSettings        edge_settings_;
    AoSettings          ao_settings_;
    WGPUShaderModule    post_shader_module_     = nullptr;
    WGPUBindGroupLayout post_bgl_               = nullptr;
    WGPUPipelineLayout  post_pipeline_layout_   = nullptr;
    WGPURenderPipeline  feature_edge_pipeline_  = nullptr;
    WGPURenderPipeline  edge_mask_pipeline_     = nullptr;
    WGPURenderPipeline  edge_aa_pipeline_       = nullptr;
    WGPUTexture         edge_mask_texture_      = nullptr;
    WGPUTextureView     edge_mask_view_         = nullptr;
    WGPURenderPipeline  edge_accum_pipeline_    = nullptr;
    WGPURenderPipeline  edge_resolve_pipeline_  = nullptr;
    WGPUTexture         line_accum_texture_     = nullptr;
    WGPUTextureView     line_accum_view_        = nullptr;
    WGPUBuffer          line_sample_uniforms_[kLineSamples] = {};
    // Accumulated samples, and what they were taken for: a change to either
    // restarts the accumulation.
    int                 line_accum_count_ = 0;
    std::uint64_t       line_accum_epoch_ = 0;
    FrameUniforms       line_accum_frame_ = {};
    // The frame uniforms updateFrameUniforms last wrote; line samples copy
    // them with a jittered view_proj.
    FrameUniforms       last_frame_uniforms_ = {};
    WGPURenderPipeline  ao_pipeline_            = nullptr;
    WGPURenderPipeline  ao_blur_pipeline_       = nullptr;
    WGPURenderPipeline  ao_composite_pipeline_  = nullptr;
    WGPUBuffer          post_uniform_buffer_    = nullptr;
    WGPUSampler         post_sampler_           = nullptr;
    WGPUTexture         ao_texture_[2]          = { nullptr, nullptr };
    WGPUTextureView     ao_view_[2]             = { nullptr, nullptr };
    int                 ao_w_ = 0;
    int                 ao_h_ = 0;
    bool buildPostPipelines();
    void releasePostResources();

    // Sun shadow map (ViewportShadow.cpp).
    ShadowSettings      shadow_settings_;
    WGPUTexture         shadow_texture_          = nullptr;
    WGPUTextureView     shadow_view_             = nullptr;
    int                 shadow_size_             = 0;
    WGPUSampler         shadow_sampler_          = nullptr;
    WGPUBindGroupLayout shadow_frame_bgl_        = nullptr;
    WGPUPipelineLayout  shadow_pipeline_layout_  = nullptr;
    WGPURenderPipeline  shadow_pipeline_         = nullptr;
    WGPUBindGroup       shadow_frame_bind_group_ = nullptr;
    bool                shadow_dirty_            = true;
    std::uint64_t       shadow_epoch_            = ~std::uint64_t(0);
    float               shadow_light_vp_[16]     = {};
    float               shadow_texel_world_      = 0.0f;
    float               shadow_depth_bias_       = 0.0f;
    float               shadow_scene_min_[3]     = {};
    float               shadow_scene_max_[3]     = {};
    Eigen::Vector3f     shadow_casters_min_      = Eigen::Vector3f::Zero();
    Eigen::Vector3f     shadow_casters_max_      = Eigen::Vector3f::Zero();
    GroundSettings      ground_settings_;
    SkySettings         sky_settings_;
    AtmosphereSettings  atmosphere_settings_;

    // Order-independent transparency (ViewportOit.cpp).
    bool                oit_enabled_             = false;
    WGPUTexture         oit_accum_msaa_          = nullptr;
    WGPUTextureView     oit_accum_msaa_view_     = nullptr;
    WGPUTexture         oit_accum_               = nullptr;
    WGPUTextureView     oit_accum_view_          = nullptr;
    WGPUTexture         oit_reveal_msaa_         = nullptr;
    WGPUTextureView     oit_reveal_msaa_view_    = nullptr;
    WGPUTexture         oit_reveal_              = nullptr;
    WGPUTextureView     oit_reveal_view_         = nullptr;
    int                 oit_w_ = 0;
    int                 oit_h_ = 0;
    WGPURenderPipeline  oit_pipeline_            = nullptr;
    WGPURenderPipeline  oit_depth_pipeline_      = nullptr;
    WGPUShaderModule    oit_composite_module_    = nullptr;
    WGPUBindGroupLayout oit_composite_bgl_       = nullptr;
    WGPUPipelineLayout  oit_composite_layout_    = nullptr;
    WGPURenderPipeline  oit_composite_pipeline_  = nullptr;
    WGPUBindGroup       oit_composite_group_     = nullptr;
    bool buildOitPipelines();
    void releaseOitResources();
    void ensureOitTextures(int w, int h);
    void releaseOitTextures();
    // True when OIT is on and some visible instance is translucent.
    bool oitWanted() const;
    // Accumulate every translucent draw (its own pass, after the main
    // pass's opaque half).
    void encodeOitAccumulate(WGPUCommandEncoder enc);
    // In the reopened main pass: blend the resolved accumulation over the
    // opaque image, then write the translucent depth.
    void encodeOitResolve(WGPURenderPassEncoder pass);
    WGPUPipelineLayout  sky_pipeline_layout_     = nullptr;
    WGPURenderPipeline  sky_pipeline_            = nullptr;
    bool buildSkyPipeline();
    void releaseSkyResources();
    // Paint the sky first in the main pass (no depth), unless `clear_rgba`
    // asks for a transparent background.
    void encodeSky(WGPURenderPassEncoder pass, const float clear_rgba[4]);
    WGPUPipelineLayout  ground_pipeline_layout_  = nullptr;
    WGPURenderPipeline  ground_pipeline_         = nullptr;
    // Draw the shadow-catching ground into the main pass (after the opaque
    // geometry, before the transparent one).
    void encodeGround(WGPURenderPassEncoder pass);
    std::vector<float>  shadow_key_;   // inputs the last map was drawn for
    bool buildShadowPipeline();
    void releaseShadowResources();
    // (Re)create the map at `size` texels; 1 gives the placeholder the frame
    // bind group samples while shadows are off.
    void ensureShadowTexture(int size);
    // Refit the light's orthographic frustum to the scene and mark the map
    // dirty when the scene, the light or the settings changed since the last
    // map. Called from updateFrameUniforms.
    void updateShadowState();
    void visibleBounds(Eigen::Vector3f& mn, Eigen::Vector3f& mx) const;   // of every visible instance
    void updateViewShadowState(const Eigen::Vector3f& light_dir, std::vector<float> key);
    bool aabbInShadowBox(const float* mn, const float* mx) const;
    bool shadow_view_fit_ = false;   // the current map is fitted to the view
    bool shadow_coarse_   = false;   // it lacks the small casters: drawn while the camera moved
    float shadow_min_radius_ = 0.0f; // casters below this radius (m) are left out of the map
    // Draw the map when the scene or the light changed since the last one.
    void encodeShadowPassIfDirty(WGPUCommandEncoder enc);
    void ensureAoTextures(int w, int h);
    void releaseAoTextures();
    // The G-buffer is drawn when feature edges or AO need it.
    bool gbufferWanted() const;
    void encodeGBufferPass(WGPUCommandEncoder enc, WGPUBindGroup frame_group);
    // The pass that both the G-buffer and snapping draw with pick_pipeline_, cleared.
    static WGPURenderPassEncoder beginPickPass(WGPUCommandEncoder enc, WGPUTextureView id, WGPUTextureView normal,
                                               WGPUTextureView position, WGPUTextureView depth, const char* name);
    // frame_bind_group_ with other uniforms, for one submission.
    WGPUBindGroup frameGroupWith(WGPUBuffer uniforms) const;
    // G-buffer, AO and feature edges into `view`, after the main pass.
    // `interactive` accumulates line samples across frames; otherwise (a
    // snapshot tile) they are all taken now.
    void encodePostPasses(WGPUCommandEncoder enc, WGPUTextureView view,
                          const Eigen::Matrix4f& vp, bool interactive);

    // Selection silhouette outline. The mask is rendered multisampled so it
    // can share the main depth attachment, then resolved; the scratch holds
    // the horizontal half of the separable dilation.
    struct SelOutlineUniforms {
        float inner_color[4];
        float outer_color[4];
        float inner_radius;   // physical px
        float outer_radius;   // physical px
        float _pad0;
        float _pad1;
    };
    float               sel_cover_[4]                = {};   // of the picture: least x and y, most x and y (clip space)
    WGPURenderPipeline  sel_mask_pipeline_           = nullptr;
    WGPUTexture         sel_mask_msaa_texture_       = nullptr;
    WGPUTextureView     sel_mask_msaa_view_          = nullptr;
    WGPUTexture         sel_mask_texture_            = nullptr;
    WGPUTextureView     sel_mask_view_               = nullptr;
    WGPUTexture         sel_scratch_texture_         = nullptr;
    WGPUTextureView     sel_scratch_view_            = nullptr;
    int                 sel_mask_w_                  = 0;
    int                 sel_mask_h_                  = 0;
    WGPUShaderModule    sel_outline_shader_module_   = nullptr;
    WGPUBindGroupLayout sel_outline_bgl_             = nullptr;
    WGPUPipelineLayout  sel_outline_pipeline_layout_ = nullptr;
    WGPUBuffer          sel_outline_uniform_buffer_  = nullptr;
    WGPURenderPipeline  sel_dilate_h_pipeline_       = nullptr;
    WGPUBindGroup       sel_dilate_bind_group_       = nullptr;
    WGPURenderPipeline  sel_outline_pipeline_        = nullptr;
    WGPUBindGroup       sel_outline_bind_group_      = nullptr;
    bool                selection_outline_enabled_   = true;

    // True when there is something to outline and the resources are live.
    bool selectionOutlineActive() const;

    // Pick pass. Reuses pipeline_layout_ — same set of bindings as the
    // main pass since the pick fragment also vertex-pulls instance data.
    WGPURenderPipeline  pick_pipeline_ = nullptr;

    // Pick render targets + readback staging. Single-sample, surface-
    // sized R32UInt for object_id + RGBA16F for the packed world-space
    // normal (the section tool drops perpendicular cuts at the picked
    // pixel). picksInRect grows box_pick_staging_buffer_ on demand for
    // marquee selection.
    WGPUTexture        pick_color_texture_         = nullptr;
    WGPUTextureView    pick_color_view_            = nullptr;
    WGPUTexture        pick_normal_texture_        = nullptr;
    WGPUTextureView    pick_normal_view_           = nullptr;
    WGPUTexture        pick_position_texture_      = nullptr;  // RGBA32F exact world pos
    WGPUTextureView    pick_position_view_         = nullptr;
    WGPUTexture        pick_depth_texture_         = nullptr;
    WGPUTextureView    pick_depth_view_            = nullptr;
    WGPUBuffer         pick_staging_buffer_        = nullptr;
    WGPUBuffer         pick_normal_staging_buffer_ = nullptr;
    WGPUBuffer         pick_position_staging_buffer_ = nullptr;
    int                pick_w_                     = 0;
    int                pick_h_                     = 0;
    WGPUBuffer         box_pick_staging_buffer_    = nullptr;
    std::uint64_t      box_pick_staging_capacity_  = 0;
    // Readback target for the x-ray marquee's hit bits. Separate from the
    // rect staging buffer above: that one holds an image, this one a bitmask.
    WGPUBuffer         hit_flags_staging_buffer_   = nullptr;
    std::uint64_t      hit_flags_staging_capacity_ = 0;
    WGPURenderPipeline box_pick_pipeline_          = nullptr;
    WGPURenderPipeline cap_pick_pipeline_          = nullptr;
#if defined(__EMSCRIPTEN__)
    // Async box-pick (marquee) state (web). Rect dims are stashed so the
    // spontaneous map callback knows how to walk the padded staging rows.
    bool                              box_pick_async_in_flight_ = false;
    std::function<void(std::vector<std::uint32_t>)> box_pick_async_cb_;
    int                               box_pick_async_w_ = 0;
    int                               box_pick_async_h_ = 0;
    std::uint64_t                     box_pick_async_padded_bpr_ = 0;
    std::uint64_t                     box_pick_async_bytes_      = 0;
    // Which staging buffer the in-flight map belongs to: the x-ray bitmask or
    // the object_id rect. Both share box_pick_async_in_flight_ so only one box
    // pick can be outstanding either way.
    bool                              box_pick_async_xray_       = false;
    // Snapping: what is drawn around the mouse, in pick targets of that size.
    struct SnapTarget {
        int             side = 0;
        WGPUTexture     id = nullptr, normal = nullptr, position = nullptr, depth = nullptr;
        WGPUTextureView id_view = nullptr, normal_view = nullptr, position_view = nullptr, depth_view = nullptr;
        WGPUBuffer      uniforms = nullptr, staging = nullptr;
        std::uint64_t   staging_bytes = 0;
        void release();
    } snap_target_;
    void ensureSnapTarget(int side, std::uint64_t staging_bytes);
    // The part of a chunk's draw that is one or more objects near the mouse.
    struct NearDraw { WGPUBindGroup chunk; std::uint32_t first, count; };
    std::vector<NearDraw> drawsNear(const Eigen::Matrix4f& near_mouse) const;
    // The edges of the meshes that the mouse came near, by model and mesh.
    std::unordered_map<std::uint64_t, SnapMesh> snap_meshes_;
    std::size_t                       snap_mesh_bytes_ = 0;
    struct SnapInstance {
        const ModelGpuData* model = nullptr;   // null when the object is gone
        std::size_t         index = 0;
        std::uint64_t       mesh  = 0;         // its key in snap_meshes_
    };
    SnapInstance snapInstance(std::uint32_t object_id) const;
    void withSnapMeshes(const std::vector<std::uint32_t>& object_ids, std::function<void()> done);
#endif

    // ---- Frame uniforms + selection bind ----------------------------------
    //
    // The per-frame UBO (view-proj + lighting + section planes + xray
    // params) and the frame bind group it lives in alongside the
    // selection flags storage buffer at group=0 binding=1.
    // ensureSelectionFlagsBuffer is the only writer for the buffer +
    // bind group; uploadSelectionFlagsIfDirty repopulates the flags
    // from selection_ when it changes.
    WGPUBuffer    frame_uniform_buffer_     = nullptr;
    WGPUBindGroup frame_bind_group_         = nullptr;
    // Builds frame_bind_group_ from the uniform, selection, hit-flag and
    // shadow-map resources; called whenever one of them is replaced.
    void buildFrameBindGroup();
    WGPUBuffer    selection_flags_buffer_   = nullptr;
    uint32_t      selection_flags_capacity_ = 0;  // u32 entries

    // Per-object animation state, indexed by object id like the selection
    // flags and sized with them. Must match the WGSL ObjectState: the first
    // three rows of the object's motion less the identity, so that zeros mean
    // "at rest".
    struct ObjectStateGpu {
        float         rows[12];
    };
    static_assert(sizeof(ObjectStateGpu) == 48, "ObjectStateGpu must match the WGSL ObjectState");

    // What an object's motion is made of: pose, then turn, then offset. Only
    // objects that are not at rest have one.
    struct ObjectMotion {
        Eigen::Matrix4f pose   = Eigen::Matrix4f::Identity();
        Eigen::Vector3f pivot  = Eigen::Vector3f::Zero();
        Eigen::Vector3f axis   = Eigen::Vector3f::Zero();
        float           angle  = 0.0f;
        Eigen::Vector3f offset = Eigen::Vector3f::Zero();
    };
    std::unordered_map<std::uint32_t, ObjectMotion> object_motion_;
    bool scene_look_ = false;   // the surfaces are drawn with scene_shader_module_
    bool patterned_  = false;   // an object has a SurfacePattern
    // Writes one object's motion into object_state_; drops it when at rest.
    // False when nothing changed.
    bool applyMotion(std::uint32_t object_id);
    // After applyMotion changed something: what has to be drawn again.
    void motionChanged();
    // Takes one part of every motion back to rest.
    void clearMotions(const std::function<void(ObjectMotion&)>& reset);
    bool isMoved(std::uint32_t object_id) const {
        return object_id < object_moved_.size() && object_moved_[object_id] != 0;
    }
    // The object's motion as a matrix; identity at rest.
    Eigen::Matrix4f motionOf(std::uint32_t object_id) const;
    // World bounds after the object's motion.
    void movedBounds(std::uint32_t object_id, const float mn[3], const float mx[3],
                     float out_mn[3], float out_mx[3]) const;

    WGPUBuffer                  object_state_buffer_ = nullptr;
    std::vector<ObjectStateGpu> object_state_;
    std::vector<std::uint8_t>   object_moved_;   // 1 = not at rest; sized with object_state_
    // Counts the changes of the motions.
    std::uint64_t               object_state_epoch_ = 0;
    std::uint64_t               last_cull_motion_epoch_ = 0;
#if defined(__EMSCRIPTEN__)
    TraceScene                  trace_scene_;
#endif
    // The part of object_state_ the GPU does not have yet: [first, last).
    std::size_t                 object_state_dirty_first_ = 0;
    std::size_t                 object_state_dirty_last_  = 0;
    void flushObjectState();
    std::vector<uint32_t> selection_flags_scratch_;

    // X-ray marquee hit bits: one bit per object_id, written by fs_boxpick and
    // read back to decide the selection. Allocated and bound alongside the
    // selection flags (ensureSelectionFlagsBuffer) so the two never disagree
    // about how many object ids exist.
    WGPUBuffer    hit_flags_buffer_  = nullptr;
    uint32_t      hit_flags_words_   = 0;   // u32 words = ceil(capacity / 32)

    // Active world-space section planes (up to kMaxSectionPlanes); packed
    // into the per-frame uniform every render and consumed by the WGSL
    // is_section_clipped fragment gate. The section tool in
    // ViewportWindow mutates this through addSectionPlaneAtSurface /
    // removeSectionPlane (still Qt-bound — they wire into the input
    // path). Reading happens here.
    std::vector<SectionPlane> section_planes_;
    bool                      section_gizmo_visible_ = true;
    // Section-gizmo drag state (shared): which plane, its press-time origin, and
    // the press point (logical px) so update can slide it along the normal.
    bool            section_drag_active_       = false;
    int             section_drag_index_        = -1;
    int             section_selected_index_    = -1;
    int             section_hovered_index_     = -1;
    Eigen::Vector3f section_drag_start_origin_ = Eigen::Vector3f::Zero();
    int             section_drag_start_mx_     = 0;
    int             section_drag_start_my_     = 0;

    // X-ray mode alpha clamp: when < 1.0 every instance routes through
    // the transparent pass with fragment.a clamped to min(in.color.a, cap).
    // Toggled by ViewportWindow::toggleXray; consumed by cull
    // (transparent-pass classifier) and updateFrameUniforms.
    float xray_alpha_cap_ = 1.0f;

    // Selection + per-element visibility state machines. Pure CPU
    // bookkeeping today (no GPU touch beyond the readback uploaded via
    // selection_flags_buffer_). Mutated on the main thread between
    // renders; cull workers read concurrently which is safe as long
    // as no concurrent writes.
    SelectionState  selection_;
    SelectionGroups selection_groups_;
    bool            assembly_selection_ = true;
    // Per model: object_id -> the object_ids of its element, for elements
    // drawn as more than one object. Rebuilt when the element table changes.
    struct ElementGroups {
        std::size_t element_count = std::size_t(-1);
        std::unordered_map<std::uint32_t, std::uint32_t> group_of;   // object -> index
        std::vector<std::vector<std::uint32_t>>          groups;
    };
    mutable std::unordered_map<std::uint32_t, ElementGroups> element_groups_;
    std::vector<std::uint32_t> elementObjects(std::uint32_t object_id) const;
    VisibilityState visibility_;
    // Instances of removed objects still in a model; frame stats leave them out.
    std::uint32_t removed_instance_count_ = 0;

    // ---- Scene state ---------------------------------------------------------
    //
    // Sub-allocator for chunk vertex + index buffers. All per-chunk
    // pool slices come from here; nothing else uses it. Replaces the
    // old hand-picked streaming_vram_budget_bytes_ knob entirely.
    BufferPool pool_;

    // Background worker that does scatter-gather chunk reads off the
    // render thread. driveStreamingLoads enqueues requests for visible
    // non-resident chunks and drains completed results into the pool
    // on subsequent frames.
    StreamingThread streaming_thread_;

    // Per-model GPU + CPU state, keyed by viewport-assigned session_model_id.
    std::unordered_map<uint32_t, ModelGpuData> models_gpu_;
    uint32_t next_session_model_id_  = 1;
    // Globally-unique object_id allocator. Each applyCachedModel rebases
    // the .ifcview's local object_ids by base_object_id_so_far so picks
    // are unambiguous across models.
    uint32_t next_object_id_ = 1;

    // Monotonic streaming-residency clock. Bumped at the top of
    // driveStreamingLoads; applyStreamedChunk stamps loaded_frame_idx
    // with it for the new-chunk grace period; the LRU evictor reads
    // last_visible_frame_idx against it. Lifetime matches models_gpu_
    // (resets only at shutdown).
    std::uint64_t streaming_frame_idx_ = 0;

    // Per-frame streaming activity. Written by driveStreamingLoads,
    // consumed by the benchmark warm-gate (`loads_this_frame == 0 AND
    // worker idle == settled`). `more_pending` is a soft hint — true
    // means residency hasn't converged and the loop should keep ticking.
    int  streaming_loads_this_frame_ = 0;
    bool streaming_more_pending_     = false;

    // Frames a chunk that couldn't fit (or whose async load failed) is held off
    // the candidate list before retrying. Shared by the sync evictor and the
    // web async-failure path so a saturated pool backs off instead of thrashing.
    static constexpr std::uint64_t kBlockedCooldownFrames = 180;
    // Short backoff when a web load couldn't fit but the pool can still grow
    // (provisional sub-buffer validating) — retry soon, don't long-cooldown.
    static constexpr std::uint64_t kGrowBackoffFrames = 8;

    // Web only: bytes reserved by in-flight async chunk loads. A web load only
    // consumes pool space when it COMPLETES (async), so without reserving here
    // the per-frame issuance over-commits the pool — chunks get fetched, then
    // applyStreamedChunk fails on a full pool and re-fetches (observed: a 531 MB
    // model re-fetched 4× over the network). Incremented at issue, decremented
    // when the load resolves (success or failure); driveStreamingLoads blocks
    // candidates that won't fit total_free - this.
    std::uint64_t streaming_web_inflight_bytes_ = 0;

    // Web only: number of chunk loads in flight, and the cap. The browser
    // multiplexes all in-flight Range requests over one HTTP/2 connection, so
    // an unbounded count splits the bandwidth N ways and nothing finishes (so
    // nothing paints) until ~the whole model has downloaded. A cap lets the
    // highest-priority chunks finish + paint first, then the next —
    // progressive streaming. Tune for first-paint vs latency-hiding.
    //
    // Raised from 2 once fetching stopped being frame-driven (see
    // pumpWebChunkLoads). While a completion could only issue its successor on
    // the NEXT render, the effective rate was 2 x frames-per-second and the cap
    // was doing double duty as a pacing mechanism; with the pump it means only
    // what it says. Six keeps a small multiplexed pipeline full without
    // splitting bandwidth so far that nothing paints early.
    static constexpr int kMaxWebInflightChunks = 6;
    int streaming_web_inflight_count_ = 0;

    // Chunks the last driveStreamingLoads wanted but could not start, in
    // priority order, so a completing load can start the next one immediately
    // instead of waiting for a frame. Rebuilt every frame — this is a snapshot
    // of the view's priorities, and every entry is re-checked before it is
    // issued because the camera may have moved since.
    struct PendingWebChunk { std::uint32_t session_model_id; std::size_t ci; };
    std::vector<PendingWebChunk> web_pending_;
    std::size_t                  web_pending_head_ = 0;
    std::unordered_map<std::uint32_t, std::vector<std::function<void(bool)>>> element_metadata_waiters_;

    // Settle burst: keep the render loop alive for a few frames after any
    // streaming activity so the cull→load→display latency (the draw + cull
    // precede driveStreamingLoads, so a freshly-resident chunk paints a frame
    // later) flushes even under an on-demand render loop (web). Bounded, so
    // the loop still quiesces when streaming is done. See driveStreamingLoads.
    static constexpr int kStreamingSettleFrames = 4;
    int streaming_settle_frames_ = 0;

    // Per-frame breakdown counters consumed by the WGPU_STREAM_DEBUG
    // log. All reset at the top of driveStreamingLoads.
    int  streaming_candidates_this_frame_      = 0;
    // Per-frame wgpuQueueWriteBuffer count and payload from the cull upload.
    // On Dawn-web every one of these is an IPC message to the GPU process, so
    // the COUNT matters at least as much as the bytes.
    // Cumulative decompress + GPU-apply cost for streamed chunks. This runs in
    // the JS completion callback, OUTSIDE render(), so none of it appears in
    // the frame timings — which is exactly why a load can take 18s while the
    // frames only account for 5.
    double        chunk_apply_ms_total_        = 0.0;
    std::uint64_t chunk_apply_raw_bytes_       = 0;
    int           chunk_apply_count_           = 0;
    int           cull_writes_this_frame_      = 0;
    std::uint64_t cull_write_bytes_this_frame_ = 0;
    int  streaming_evictions_lru_this_frame_   = 0;
    int  streaming_evictions_pri_this_frame_   = 0;
    int  streaming_drained_this_frame_         = 0;
    int  streaming_blocked_oom_this_frame_     = 0;
    bool streaming_debug_                      = false;  // WGPU_STREAM_DEBUG=1

    // Click-and-track diagnostic. Set by the pick handler when an
    // object is selected; driveStreamingLoads dumps priority + pool
    // state every time that chunk transitions resident→evicted so
    // we can pinpoint WHY a piece of geometry disappeared.
    std::uint32_t tracked_object_id_  = 0;
    std::uint32_t tracked_chunk_mid_  = 0;
    std::size_t   tracked_chunk_idx_  = SIZE_MAX;
    bool          tracked_was_resident_ = false;

    // When non-empty, a screenshot capture is pending and the streaming
    // loader switches to the synchronous-fetch fallback so the
    // first-frame capture isn't an empty buffer. Cleared after capture
    // completes.
    std::string pending_screenshot_path_;

    // Bonsai direct-load staging map. uploadStreamedMesh +
    // uploadStreamedInstance append into entries keyed by session_model_id; the
    // finalizeModel call moves the entry out, hands it to
    // applyCachedModel, and uploads the chunk slices synchronously.
    std::unordered_map<std::uint32_t, std::unique_ptr<IfcViewData>>
        pending_direct_loads_;

    // Chunks of a direct-load model that the pool could not take at
    // finalizeModel: on the web the pool grows one frame later. A direct
    // model has no file to read a chunk back from, so the bytes stay here
    // and driveStreamingLoads tries them again each frame.
    struct PendingDirectChunk {
        std::uint32_t              session_model_id;
        std::size_t                chunk_idx;
        std::vector<std::uint8_t>  vbytes;
        std::vector<std::uint32_t> idx;
    };
    std::vector<PendingDirectChunk> pending_direct_chunks_;

    // ---- Render-loop state (#84-x) ---------------------------------------

    DetailSettings detail_settings_;
    // WGPU_CULL_THREADS=0 forces sequential cull (one model after another)
    // for parallel-vs-serial benchmarking. Default ON.
    bool  cull_threads_enabled_    = true;

    // ---- Cull-input tracking -------------------------------------------
    //
    // The CPU cull is the single largest per-frame cost (the whole frame on
    // the single-threaded web build), and most requested frames do not
    // change its inputs — overlay redraws, pick feedback, streaming frames
    // where no chunk actually landed. scene_epoch_ is bumped by everything
    // that can alter a cull's outcome besides the camera (residency,
    // visibility, colours, transforms, model set, HiZ pyramid updates);
    // render() re-culls only when the epoch, the camera, or a cull-relevant
    // setting changed, and otherwise draws from the buffers the last cull
    // uploaded.
    std::uint64_t scene_epoch_ = 0;
    void markCullInputsChanged() { ++scene_epoch_; }
    bool          has_last_cull_       = false;
    Eigen::Matrix4f last_cull_vp_      = Eigen::Matrix4f::Zero();
    std::uint64_t last_cull_epoch_     = 0;
    float         last_cull_min_px_    = -1.0f;
    float         last_cull_lod_px_    = -1.0f;
    float         last_cull_xray_      = -1.0f;
    bool          last_cull_hiz_       = false;

    // Per-frame stats latched by render() for FrameStats emission +
    // the interactive heartbeat / bench per-frame line.
    std::uint32_t last_visible_objects_   = 0;
    std::uint32_t last_visible_triangles_ = 0;
    std::uint32_t last_sub_draws_         = 0;
    // Device-wide VRAM readout for FrameStats and the live cache budget
    // (pollDeviceMemory). The driver query is too slow for per-frame use,
    // so it is re-polled at most once a second and the last answer is
    // repeated in between.
    std::uint64_t device_vram_used_bytes_  = 0;
    std::uint64_t device_vram_total_bytes_ = 0;
    Stopwatch     device_vram_poll_timer_;
    std::size_t   polled_sub_buffer_count_ = 0;
    double last_cull_ms_                  = 0.0;
    double last_cull_compute_ms_          = 0.0;
    double last_cull_upload_ms_           = 0.0;
    double last_stream_ms_                = 0.0;
    // Motion-cull latch. The coarse motion threshold used to follow the
    // per-frame "did the camera move" test directly, which flip-flops
    // during a slow low-fps drag: coalesced mouse events leave frames
    // where the camera happens not to change, so the cull alternated
    // between the 3 px and 15 px thresholds — most of the scene vanishing
    // and reappearing every few frames, with a full visible-set re-upload
    // at each flip. The latch holds the coarse threshold until the camera
    // has been still for kMotionHoldMs, so a drag degrades once at its
    // start and restores once, shortly after it ends.
    static constexpr int kMotionHoldMs = 250;
    bool      cameraMoved() const;   // since the last frame
    bool      motion_cull_latched_ = false;
    Stopwatch motion_hold_timer_;

    // True when the cull just used motion_min_pixel_radius — render()
    // schedules one more frame so the camera-now-stopped state recomputes
    // the cull at the still threshold and previously dropped sub-pixel
    // instances pop back in.
    bool   last_cull_was_motion_          = false;

    // Previous frame's camera state for the motion-vs-still decision.
    float prev_camera_target_[3] = { 0, 0, 0 };
    float prev_camera_distance_  = 0.0f;
    float prev_camera_yaw_deg_   = 0.0f;
    float prev_camera_pitch_deg_ = 0.0f;
    bool  has_prev_camera_       = false;

    // Rolling-average FPS readout (60-frame window). frame_time_ms_sum_
    // tracks the running sum so FrameStats can divide-by-count without
    // re-summing.
    static constexpr int FRAME_TIME_WINDOW = 60;
    double frame_time_ms_window_[FRAME_TIME_WINDOW] = {};
    int    frame_time_ms_count_ = 0;
    int    frame_time_ms_head_  = 0;
    double frame_time_ms_sum_   = 0.0;

    // Benchmark-mode state. Activated by setBenchmarkFrames(n); render()
    // orbits the camera at bench_yaw_speed_ deg/frame for bench_total_
    // frames after a bench_warmup_ settle period, collects per-frame ms,
    // emits a percentile summary, and calls host_->quit().
    int   bench_total_         = 0;
    int   bench_count_         = 0;
    int   bench_warmup_        = 5;
    float bench_yaw_start_     = 0.0f;
    float bench_yaw_speed_     = 0.5f;  // degrees per frame
    std::vector<float> bench_frame_ms_;

    // Cold-load warmup gate counters. The orbit sweep waits until
    // streaming has converged for CONVERGE_FRAMES_REQUIRED consecutive
    // frames before starting the sample collection.
    int  bench_warm_streak_          = 0;
    int  bench_warm_frames_total_    = 0;
    bool bench_warm_done_            = false;

    // Per-frame timing accumulators for the bench summary. Each
    // accumulator is divided by bench_total_ when the run finishes.
    double bench_cull_ms_total_         = 0.0;
    double bench_stream_ms_total_       = 0.0;
    double bench_hiz_readback_ms_total_ = 0.0;

    // Interactive [frame] heartbeat counter. Used to rate-limit the
    // stream-health summary + WGPU_STREAM_DEEP_DEBUG dump.
    int interactive_frame_count_ = 0;

    // Auto-viewAll suppression. Flipped true by the first applyCachedModel
    // (so a fresh scene frames itself) or by any explicit setCamera (so a
    // user/bonsai-side camera write isn't overridden by the next model
    // load). Lives here so applyCachedModel can read + write it.
    bool initial_view_applied_ = false;

    // Tool-refresh callback: fired by applyStreamedChunk when a newly-
    // arrived chunk filled in a mesh-local volume. ViewportWindow wires
    // this to its Volume-tool HUD refresh in the ctor. Null by default
    // (no-op) so headless and non-Qt hosts pay nothing.
    std::function<void()> on_volume_dirty_;

    // Federation false origin (metres, double precision). Applied to
    // every instance composition so geometry rebased through a large
    // model offset doesn't lose float32 precision near the GPU origin.
    Eigen::Matrix4d federated_false_origin_meters_ = Eigen::Matrix4d::Identity();

    // Flips true once initWgpu has finished bringing up device + queue
    // (still done on the ViewportWindow side today — moves with #84-i).
    // Any method that uploads or encodes work checks this guard so a
    // queued setter that runs before init becomes a no-op rather than
    // crashing on a null device.
    bool wgpu_initialized_ = false;

    // ---- Surface geometry ----------------------------------------------------
    //
    // configured_w_/h_ track the device-pixel framebuffer size as last
    // requested through host_->framebufferSize(). depth + MSAA attachments
    // are sized against these.
    int configured_w_ = 0;
    int configured_h_ = 0;

    // ---- Orbit / fly camera state -------------------------------------------
    //
    // Mirrors the GL viewport's defaults; the orbit math lives in
    // buildViewProj (also in ViewportCore). BIM scenes are +Z up.
    float camera_target_[3]  = { 0.0f, 0.0f, 0.0f };
    float camera_distance_   = 50.0f;
    float camera_yaw_deg_    = 45.0f;
    float camera_pitch_deg_  = 30.0f;
    float camera_fov_y_deg_  = 45.0f;
    // The least near and far distances. The planes in use are fitted to the
    // scene on top of these: see cameraClipRange.
    float camera_near_       = 0.1f;
    float camera_far_        = 10000.0f;
    // Fly-camera move speed (m/s), wheel-adjustable via flyAdjustSpeed. Shared
    // by desktop + web fly mode; the mode flag itself lives in each host.
    float fly_move_speed_    = 5.0f;
    // Nav mouse bindings; default matches the historical "blender" preset.
    NavBindings nav_bindings_ = { MouseBtn::Middle, NavMod::Plain,
                                  MouseBtn::Middle, NavMod::Shift,
                                  MouseBtn::Left,   NavMod::Plain };
    // Perspective by default; toggleProjection (P key) flips this. When
    // true, buildViewProj uses an orthographic matrix sized by
    // camera_distance_ × tan(fov/2) so toggling looks like a smooth
    // swap rather than a jump in apparent size.
    bool  projection_ortho_  = false;

    // RGBA in linear-space [0..1]. The render-pass clear value applies
    // an sRGB-to-linear conversion on top so the on-screen colour
    // matches the hex value passed via setBackgroundColor.
    Eigen::Vector4f background_color_ = {0.125f, 0.137f, 0.161f, 1.0f};

    // ---- Snapshot job (ViewportSnapshot.cpp) ---------------------------------
    //
    // buildViewProj applies these while a snapshot tile is culled and drawn:
    // the output image's aspect instead of the canvas's, and a clip-space
    // crop that maps the tile's window of the image onto the whole target.
    float           aspect_override_ = 0.0f;
    Eigen::Matrix4f ndc_crop_        = Eigen::Matrix4f::Identity();

    // One row of tiles lands in one staging buffer, mapped as soon as the
    // row's last tile is submitted. The map state is heap-owned so a callback
    // that fires after the job is gone can find it orphaned and free it.
    struct SnapshotMapState {
        int  status   = 0;      // 0 pending, 1 mapped, 2 failed
        bool orphaned = false;
        ViewportCore* core = nullptr;
    };
    struct SnapshotBand {
        WGPUBuffer        buffer    = nullptr;
        SnapshotMapState* map       = nullptr;
        int               y0        = 0;
        int               rows      = 0;
        bool              delivered = false;
    };
    struct SnapshotJob {
        enum class Phase { Streaming, Rendering, Finishing };
        SnapshotRequest request;
        Phase    phase = Phase::Streaming;
        float    clear_rgba[4] = { 0, 0, 0, 0 };
        // Camera frozen at the start so input during the job cannot tear it.
        float    target[3] = { 0, 0, 0 };
        float    distance = 0, yaw = 0, pitch = 0;
        bool     ortho = false;
        Stopwatch started;
        Stopwatch since_progress;
        std::uint32_t last_missing = 0xffffffffu;
        // Tile layout, against the canvas size it was made for.
        int tile_w = 0, tile_h = 0, margin = 0;
        int inner_w = 0, inner_h = 0, cols = 0, rows = 0, next_tile = 0;
        std::uint32_t band_bpr = 0;
        WGPUTexture     color_texture = nullptr;
        WGPUTextureView color_view    = nullptr;
        // Multi-sample accumulation (request.samples > 1): linear RGBA16F sum
        // of the jittered renders, and the bind groups that read the two.
        WGPUTexture     accum_texture = nullptr;
        WGPUTextureView accum_view    = nullptr;
        WGPUBindGroup   color_group   = nullptr;
        WGPUBindGroup   accum_group   = nullptr;
        std::vector<SnapshotBand> bands;
        bool failed = false;
    };
    std::unique_ptr<SnapshotJob>  snapshot_job_;
    std::vector<SnapshotRequest>  snapshot_queue_;

    // Advance the snapshot job by one frame. Returns true when the frame was
    // spent on it (the canvas is not drawn), false to render normally.
    bool stepSnapshot();
    bool layoutSnapshotTiles(SnapshotJob& job);
    void releaseSnapshotTiles(SnapshotJob& job);
    void renderSnapshotTile(SnapshotJob& job);
    // Accumulation passes for multi-sample snapshots (ViewportSnapshot.cpp).
    WGPUShaderModule    snapshot_accum_module_   = nullptr;
    WGPUBindGroupLayout snapshot_accum_bgl_      = nullptr;
    WGPUPipelineLayout  snapshot_accum_layout_   = nullptr;
    WGPURenderPipeline  snapshot_accum_pipeline_ = nullptr;   // += sample / N
    WGPURenderPipeline  snapshot_resolve_pipeline_ = nullptr; // sum -> tile
    bool buildSnapshotAccumPipelines();
    void releaseSnapshotAccumPipelines();
    // Line samples a snapshot tile takes per render (0 = the default); a
    // multi-sample snapshot lowers it, its own jitter doing the rest.
    int snapshot_line_samples_ = 0;
    void deliverSnapshotBands(SnapshotJob& job);
    void finishSnapshot(bool ok);
    // Swap the job's frozen camera and projection overrides in (or back out).
    void enterSnapshotCamera(const SnapshotJob& job, const Eigen::Matrix4f& crop);
    void leaveSnapshotCamera();
    float saved_camera_[6] = { 0, 0, 0, 0, 0, 0 };
    bool  saved_ortho_ = false;
    // Wanted chunks (contributing to the last cull) not yet resident, and how
    // many of those are loading right now.
    void countWantedMissingChunks(std::uint32_t& missing, std::uint32_t& loading) const;

    // Whether the surface was configured with a premultiplied alpha mode, and
    // so whether background_color_'s alpha reaches the compositor at all.
    // Decided per configureSurface against the surface's advertised modes.
    bool surface_premultiplied_ = false;
};

#endif  // VIEWPORTCORE_H
