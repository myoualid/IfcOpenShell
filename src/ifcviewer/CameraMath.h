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

#ifndef CAMERAMATH_H
#define CAMERAMATH_H

// Camera-matrix helpers. Eigen ships no lookAt/perspective/ortho out of
// the box (it's a math library, not a graphics one); QMatrix4x4 used to
// supply them. These functions reproduce QMatrix4x4's behaviour for the
// cases the viewport actually uses (right-handed lookAt, GL-clip
// perspective + ortho), expressed in column-major Eigen::Matrix4f so the
// result lands directly in u.view_proj for the GPU. Note both projection
// matrices target GL clip space [-1, 1] — callers pre-multiply by a
// z-remap matrix to land WebGPU's [0, 1].

#include <Eigen/Dense>

#include <algorithm>
#include <cmath>

// pi as float. A plain constant rather than boost::math::constants so this
// header stays dependency-light and compiles under the Emscripten sysroot
// (which has no Boost) — CameraMath is shared by the desktop and web builds.
inline constexpr float kPiF = 3.14159265358979323846f;

inline Eigen::Matrix4f lookAtRH(const Eigen::Vector3f& eye,
                                const Eigen::Vector3f& target,
                                const Eigen::Vector3f& up) {
    const Eigen::Vector3f f = (target - eye).normalized();
    const Eigen::Vector3f s = f.cross(up).normalized();
    const Eigen::Vector3f u = s.cross(f);
    Eigen::Matrix4f m = Eigen::Matrix4f::Identity();
    m(0, 0) =  s.x(); m(0, 1) =  s.y(); m(0, 2) =  s.z(); m(0, 3) = -s.dot(eye);
    m(1, 0) =  u.x(); m(1, 1) =  u.y(); m(1, 2) =  u.z(); m(1, 3) = -u.dot(eye);
    m(2, 0) = -f.x(); m(2, 1) = -f.y(); m(2, 2) = -f.z(); m(2, 3) =  f.dot(eye);
    return m;
}

inline Eigen::Matrix4f perspectiveYFovGL(float fovy_deg, float aspect,
                                         float near_plane, float far_plane) {
    const float fovy_rad = fovy_deg * kPiF / 180.0f;
    const float t = std::tan(fovy_rad * 0.5f);
    Eigen::Matrix4f m = Eigen::Matrix4f::Zero();
    m(0, 0) = 1.0f / (aspect * t);
    m(1, 1) = 1.0f / t;
    m(2, 2) = -(far_plane + near_plane) / (far_plane - near_plane);
    m(2, 3) = -(2.0f * far_plane * near_plane) / (far_plane - near_plane);
    m(3, 2) = -1.0f;
    return m;
}

// Perspective straight to WebGPU clip space with reversed depth: z/w is 1 at
// the near plane and 0 at the far plane (DepthConvention.h). Written out
// rather than as a remap of perspectiveYFovGL, because the remap
// (0.5 - 0.5 * z) cancels the small values that carry the precision.
inline Eigen::Matrix4f perspectiveYFovReversedZ(float fovy_deg, float aspect,
                                                float near_plane, float far_plane) {
    const float fovy_rad = fovy_deg * kPiF / 180.0f;
    const float t = std::tan(fovy_rad * 0.5f);
    Eigen::Matrix4f m = Eigen::Matrix4f::Zero();
    m(0, 0) = 1.0f / (aspect * t);
    m(1, 1) = 1.0f / t;
    m(2, 2) = near_plane / (far_plane - near_plane);
    m(2, 3) = far_plane * near_plane / (far_plane - near_plane);
    m(3, 2) = -1.0f;
    return m;
}

inline Eigen::Matrix4f orthoGL(float left, float right,
                               float bottom, float top,
                               float near_plane, float far_plane) {
    Eigen::Matrix4f m = Eigen::Matrix4f::Identity();
    m(0, 0) =  2.0f / (right - left);
    m(1, 1) =  2.0f / (top - bottom);
    m(2, 2) = -2.0f / (far_plane - near_plane);
    m(0, 3) = -(right + left) / (right - left);
    m(1, 3) = -(top + bottom) / (top - bottom);
    m(2, 3) = -(far_plane + near_plane) / (far_plane - near_plane);
    return m;
}

// Inverse-with-invertibility-check. QMatrix4x4::inverted(bool*)
// returned identity (silently) on a singular matrix and flipped the
// `ok` out-parameter; Eigen's .inverse() always runs even on singular
// input. computeInverseWithCheck is the safe equivalent.
inline bool tryInvert4f(const Eigen::Matrix4f& M, Eigen::Matrix4f& out) {
    bool invertible = false;
    M.computeInverseWithCheck(out, invertible, /*absDetThreshold=*/0);
    return invertible;
}

// Frustum-plane extraction from a column-major view-projection matrix
// (Qt convention: element [c*4 + r] is column c, row r). Plane format
// is (a, b, c, d) with `a*x + b*y + c*z + d >= 0` meaning the point is
// inside. The clip-space convention is WebGPU's z ∈ [0, 1] (`r2`, not
// `r3 + r2`). The scene projection is reversed (z = 1 at the near plane,
// DepthConvention.h); planes 4 and 5 then are the far and near planes, and
// the volume they bound is the same, so culling does not depend on it.
inline void extractFrustumPlanes(const float vp[16], float planes[6][4]) {
    auto rowVec = [&](int row, float out[4]) {
        out[0] = vp[0 * 4 + row];
        out[1] = vp[1 * 4 + row];
        out[2] = vp[2 * 4 + row];
        out[3] = vp[3 * 4 + row];
    };
    auto normalize = [](float p[4]) {
        const float len = std::sqrt(p[0] * p[0] + p[1] * p[1] + p[2] * p[2]);
        if (len > 0.0f) {
            const float inv = 1.0f / len;
            p[0] *= inv; p[1] *= inv; p[2] *= inv; p[3] *= inv;
        }
    };
    float r0[4], r1[4], r2[4], r3[4];
    rowVec(0, r0); rowVec(1, r1); rowVec(2, r2); rowVec(3, r3);
    // left, right, bottom, top, z >= 0, z <= w
    for (int i = 0; i < 4; ++i) {
        planes[0][i] = r3[i] + r0[i];
        planes[1][i] = r3[i] - r0[i];
        planes[2][i] = r3[i] + r1[i];
        planes[3][i] = r3[i] - r1[i];
        planes[4][i] = r2[i];
        planes[5][i] = r3[i] - r2[i];
    }
    for (int p = 0; p < 6; ++p) normalize(planes[p]);
}

// Returns false iff the AABB is fully outside any one plane (early-
// rejects trivially-invisible instances). May return true for boxes
// that straddle the frustum — those still need to draw.
inline bool aabbInFrustum(const float mn[3], const float mx[3],
                          const float planes[6][4]) {
    for (int p = 0; p < 6; ++p) {
        const float a = planes[p][0], b = planes[p][1];
        const float c = planes[p][2], d = planes[p][3];
        // p-vertex: the AABB corner furthest along the plane normal.
        const float px = (a >= 0.0f) ? mx[0] : mn[0];
        const float py = (b >= 0.0f) ? mx[1] : mn[1];
        const float pz = (c >= 0.0f) ? mx[2] : mn[2];
        if (a * px + b * py + c * pz + d < 0.0f) return false;
    }
    return true;
}

// Near and far clip distances of the perspective camera, fitted to the scene
// box [mn, mx] (world, +Z up) as seen from `eye`.
//
// A 32-bit depth buffer resolves about 6e-8 * d * d / near metres at distance
// d. With the base near plane (0.1 m) that is 5 mm at 100 m, but 50 m at
// 9 km: an aerial view of a site or a city z-fights, and the depth edges draw
// the noise. So the near plane follows the camera out:
//   * to a quarter of the clear height above (or below) the scene. Nothing is
//     drawn in that gap, so this cannot clip the model, the floor grid or the
//     ground plane;
//   * to 0.2 % of the distance to the box when the eye is beside it. That is
//     below the height of the eye over the floor in any practical view, so
//     the floor grid at the feet stays;
//   * never past half the orbit distance, so the pivot stays in view.
// The plane cuts by view depth, which at the corner of the image is the
// distance times `cos_half_diagonal` (the cosine of the half angle of the
// frustum across its diagonal). The clear height is scaled by half of it, so
// a roof in the corner of a very wide view stays in front of the plane.
// Inside the box, and in every view of a small model from near by, the result
// is the base near plane. The far plane covers the whole box, with the base
// far plane as its minimum, so a large scene is not cut and a small one does
// not change.
inline void fitClipRange(const Eigen::Vector3f& eye, float pivot_distance,
                         const float mn[3], const float mx[3],
                         float base_near, float base_far,
                         float& near_out, float& far_out,
                         float cos_half_diagonal = 1.0f) {
    near_out = base_near;
    far_out  = base_far;
    float box2 = 0.0f, far2 = 0.0f;
    for (int a = 0; a < 3; ++a) {
        if (!(mn[a] <= mx[a]) || !std::isfinite(mn[a]) || !std::isfinite(mx[a])) return;
        const float outside = std::max(std::max(mn[a] - eye[a], eye[a] - mx[a]), 0.0f);
        const float reach   = std::max(std::abs(eye[a] - mn[a]), std::abs(eye[a] - mx[a]));
        box2 += outside * outside;
        far2 += reach * reach;
    }
    const float clear_z = std::max(std::max(mn[2] - eye[2], eye[2] - mx[2]), 0.0f);
    const float clear_fraction = std::min(0.25f, 0.5f * std::max(cos_half_diagonal, 0.0f));
    float fitted = std::max(clear_fraction * clear_z, 0.002f * std::sqrt(box2));
    fitted   = std::min(fitted, 0.5f * pivot_distance);
    near_out = std::max(base_near, fitted);
    far_out  = std::max(std::max(base_far, 1.05f * std::sqrt(far2)), 2.0f * pivot_distance);
}

#endif  // CAMERAMATH_H
