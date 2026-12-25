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

#include "LengthMeasurement.h"
#include "MeasureReadout.h"

#include "OverlayRenderer.h"

#include <QDebug>
#include <QStringList>
#include <QtGlobal>
#include <QtMath>

#include <algorithm>
#include <cmath>
#include <cstring>
#include <limits>
#include <queue>
#include <unordered_map>
#include <unordered_set>

namespace {

uint64_t edgeKey(uint32_t a, uint32_t b) {
    if (a > b) std::swap(a, b);
    return (uint64_t(a) << 32) | uint64_t(b);
}

double pointTriangleDistSq(const float p[3],
                           const float a[3], const float b[3], const float c[3]) {
    auto sub = [](const float u[3], const float v[3], double r[3]) {
        r[0] = double(u[0]) - v[0];
        r[1] = double(u[1]) - v[1];
        r[2] = double(u[2]) - v[2];
    };
    auto dot = [](const double u[3], const double v[3]) {
        return u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    };
    double ab[3], ac[3], ap[3];
    sub(b, a, ab);
    sub(c, a, ac);
    sub(p, a, ap);
    const double d1 = dot(ab, ap);
    const double d2 = dot(ac, ap);
    if (d1 <= 0.0 && d2 <= 0.0) {
        return ap[0]*ap[0] + ap[1]*ap[1] + ap[2]*ap[2];
    }
    double bp[3];
    sub(p, b, bp);
    const double d3 = dot(ab, bp);
    const double d4 = dot(ac, bp);
    if (d3 >= 0.0 && d4 <= d3) {
        return bp[0]*bp[0] + bp[1]*bp[1] + bp[2]*bp[2];
    }
    const double vc = d1 * d4 - d3 * d2;
    if (vc <= 0.0 && d1 >= 0.0 && d3 <= 0.0) {
        const double v = d1 / (d1 - d3);
        const double qx = ap[0] - v * ab[0];
        const double qy = ap[1] - v * ab[1];
        const double qz = ap[2] - v * ab[2];
        return qx*qx + qy*qy + qz*qz;
    }
    double cp[3];
    sub(p, c, cp);
    const double d5 = dot(ab, cp);
    const double d6 = dot(ac, cp);
    if (d6 >= 0.0 && d5 <= d6) {
        return cp[0]*cp[0] + cp[1]*cp[1] + cp[2]*cp[2];
    }
    const double vb = d5 * d2 - d1 * d6;
    if (vb <= 0.0 && d2 >= 0.0 && d6 <= 0.0) {
        const double w = d2 / (d2 - d6);
        const double qx = ap[0] - w * ac[0];
        const double qy = ap[1] - w * ac[1];
        const double qz = ap[2] - w * ac[2];
        return qx*qx + qy*qy + qz*qz;
    }
    const double va = d3 * d6 - d5 * d4;
    if (va <= 0.0 && (d4 - d3) >= 0.0 && (d5 - d6) >= 0.0) {
        const double w = (d4 - d3) / ((d4 - d3) + (d5 - d6));
        const double qx = double(b[0]) + w * (double(c[0]) - b[0]) - p[0];
        const double qy = double(b[1]) + w * (double(c[1]) - b[1]) - p[1];
        const double qz = double(b[2]) + w * (double(c[2]) - b[2]) - p[2];
        return qx*qx + qy*qy + qz*qz;
    }
    const double denom = 1.0 / (va + vb + vc);
    const double v = vb * denom;
    const double w = vc * denom;
    const double qx = double(a[0]) + v * ab[0] + w * ac[0] - p[0];
    const double qy = double(a[1]) + v * ab[1] + w * ac[1] - p[1];
    const double qz = double(a[2]) + v * ab[2] + w * ac[2] - p[2];
    return qx*qx + qy*qy + qz*qz;
}

constexpr double kCoplanarDot = 0.9999;  // ~0.81° tolerance

// Visual style — reused across all length-tool overlay paths.
constexpr float LINE_WIDTH    = 1.5f;
constexpr float LINE_HALO     = 0.5f;
constexpr float DOT_SIZE      = 6.0f;
constexpr float DOT_HALO      = 1.0f;
constexpr float DASH_PERIOD   = 9.0f;   // px
constexpr float DASH_ON_RATIO = 0.55f;  // 5 on, 4 off

OverlayRenderer::LineGroup makeGroup(std::vector<float> xyz,
                                         float r, float g, float b,
                                         bool dashed = false) {
    OverlayRenderer::LineGroup gp;
    gp.world_xyz = std::move(xyz);
    gp.color[0] = r; gp.color[1] = g; gp.color[2] = b; gp.color[3] = 1.0f;
    gp.stroke_color[0] = 0.0f; gp.stroke_color[1] = 0.0f;
    gp.stroke_color[2] = 0.0f; gp.stroke_color[3] = 1.0f;
    gp.line_width      = LINE_WIDTH;
    gp.stroke_extra    = LINE_HALO;
    gp.dash_period_px  = dashed ? DASH_PERIOD : 0.0f;
    gp.dash_on_ratio   = DASH_ON_RATIO;
    return gp;
}

void pushDot(std::vector<float>& xyz, const std::array<float, 3>& p) {
    xyz.push_back(p[0]); xyz.push_back(p[1]); xyz.push_back(p[2]);
}

OverlayRenderer::Label makeLabel(const std::array<float, 3>& a,
                                     const std::array<float, 3>& b,
                                     const QString& text) {
    OverlayRenderer::Label lbl;
    lbl.world_pos[0] = 0.5f * (a[0] + b[0]);
    lbl.world_pos[1] = 0.5f * (a[1] + b[1]);
    lbl.world_pos[2] = 0.5f * (a[2] + b[2]);
    lbl.text = text;
    return lbl;
}

void pushDots(ViewportWindow& vp, const std::vector<float>& xyz) {
    vp.setOverlayPoints(xyz,
                        /*inner*/  1.0f, 1.0f, 1.0f, 1.0f,
                        /*size*/   DOT_SIZE,
                        /*stroke*/ 0.0f, 0.0f, 0.0f, 1.0f,
                        /*extra*/  DOT_HALO);
}

const char* dominantAxisLabel(const float v[3]) {
    const float ax = std::abs(v[0]);
    const float ay = std::abs(v[1]);
    const float az = std::abs(v[2]);
    if (az >= ax && az >= ay) return "Z";
    if (ax >= ay) return "X";
    return "Y";
}

}  // namespace

LengthMeasurement::LengthMeasurement() = default;

void LengthMeasurement::clear(ViewportWindow& vp) {
    points_.clear();
    normals_.clear();
    vp.setOverlayPoints({}, 0,0,0,0, 0, 0,0,0,0, 0);
    vp.setOverlayLines({});
    vp.setOverlayLabels({});
    vp.setHudText(std::string());
}

void LengthMeasurement::onPick(ViewportWindow& vp,
                                   int x_phys, int y_phys, bool /*alt*/) {
    ViewportWindow::MeshLocalPick pick;
    if (!vp.pickMeshLocalAt(x_phys, y_phys, pick)) return;
    points_.push_back({pick.world_pos[0], pick.world_pos[1], pick.world_pos[2]});
    normals_.push_back({pick.world_normal[0], pick.world_normal[1], pick.world_normal[2]});
    if (points_.size() == 1) {
        first_pick_ = pick;  // record info the laser BFS needs
    }
    rebuildOverlay(vp);
}

void LengthMeasurement::removeLastPoint(ViewportWindow& vp) {
    if (points_.empty()) return;
    points_.pop_back();
    if (!normals_.empty()) normals_.pop_back();
    rebuildOverlay(vp);
}

void LengthMeasurement::rebuildOverlay(ViewportWindow& vp) {
    if (points_.size() == 1 && normals_.size() == 1) {
        rebuildLaserOverlay(vp);
        return;
    }

    std::vector<float> pts_xyz;
    pts_xyz.reserve(points_.size() * 3);
    for (const auto& p : points_) pushDot(pts_xyz, p);
    pushDots(vp, pts_xyz);

    // The segments, labels and HUD lines are measure::lengthReadout's, the
    // same readout the web build gives the page.
    const measure::Readout readout = measure::lengthReadout(points_, normals_);
    std::vector<OverlayRenderer::LineGroup> groups;
    std::vector<OverlayRenderer::Label> labels;
    for (const auto& seg : readout.segments) {
        groups.push_back(makeGroup({seg.a[0], seg.a[1], seg.a[2], seg.b[0], seg.b[1], seg.b[2]},
                                   seg.color[0], seg.color[1], seg.color[2], seg.dashed));
        labels.push_back(makeLabel(seg.a, seg.b, QString::fromStdString(seg.label)));
    }
    std::string hud;
    for (const auto& line : readout.lines) {
        if (!hud.empty()) hud += '\n';
        hud += line;
    }
    vp.setOverlayLines(groups);
    vp.setOverlayLabels(labels);
    vp.setHudText(hud);
}

void LengthMeasurement::rebuildLaserOverlay(ViewportWindow& vp) {
    const auto& wp = first_pick_.world_pos;
    const auto& n  = first_pick_.world_normal;

    // Tangent basis in world space.
    constexpr float WORLD_UP[3] = {0.0f, 0.0f, 1.0f};
    const float dot_un = WORLD_UP[0]*n[0] + WORLD_UP[1]*n[1] + WORLD_UP[2]*n[2];
    float t1[3] = {
        WORLD_UP[0] - dot_un * n[0],
        WORLD_UP[1] - dot_un * n[1],
        WORLD_UP[2] - dot_un * n[2],
    };
    float t1_len = std::sqrt(t1[0]*t1[0] + t1[1]*t1[1] + t1[2]*t1[2]);
    if (t1_len < 0.1f) {
        constexpr float WORLD_X[3] = {1.0f, 0.0f, 0.0f};
        const float dot_xn = WORLD_X[0]*n[0] + WORLD_X[1]*n[1] + WORLD_X[2]*n[2];
        t1[0] = WORLD_X[0] - dot_xn * n[0];
        t1[1] = WORLD_X[1] - dot_xn * n[1];
        t1[2] = WORLD_X[2] - dot_xn * n[2];
        t1_len = std::sqrt(t1[0]*t1[0] + t1[1]*t1[1] + t1[2]*t1[2]);
    }
    if (t1_len > 1e-6f) {
        t1[0] /= t1_len; t1[1] /= t1_len; t1[2] /= t1_len;
    }
    const float t2[3] = {
        n[1]*t1[2] - n[2]*t1[1],
        n[2]*t1[0] - n[0]*t1[2],
        n[0]*t1[1] - n[1]*t1[0],
    };

    std::vector<OverlayRenderer::LineGroup> groups;
    std::vector<OverlayRenderer::Label> labels;
    QStringList hud_lines;
    hud_lines << QStringLiteral("Laser measure (click another point for distance)");
    double enh[3] = {0.0, 0.0, 0.0};
    if (vp.meshLocalToGlobal(first_pick_.object_id, first_pick_.mesh_local, enh)) {
        hud_lines << QStringLiteral("ENH: %1, %2, %3")
                         .arg(enh[0], 0, 'f', 3)
                         .arg(enh[1], 0, 'f', 3)
                         .arg(enh[2], 0, 'f', 3);
    }

    // Coplanar-patch BFS for face extent.
    ViewportWindow::MeshTriangles tris;
    bool have_extent = false;
    double min_t1 = 0.0, max_t1 = 0.0, min_t2 = 0.0, max_t2 = 0.0;
    if (vp.readbackMeshTriangles(first_pick_.session_model_id, first_pick_.mesh_id, tris)) {
        const size_t n_verts = tris.positions.size() / 3;
        const size_t n_tris  = tris.indices.size() / 3;
        if (n_tris > 0) {
            std::vector<float> wv(n_verts * 3);
            const float* M = first_pick_.composed_transform;
            for (size_t i = 0; i < n_verts; ++i) {
                const float* p = &tris.positions[i * 3];
                wv[i*3 + 0] = M[0]*p[0] + M[4]*p[1] + M[8]*p[2]  + M[12];
                wv[i*3 + 1] = M[1]*p[0] + M[5]*p[1] + M[9]*p[2]  + M[13];
                wv[i*3 + 2] = M[2]*p[0] + M[6]*p[1] + M[10]*p[2] + M[14];
            }
            std::vector<std::array<float, 3>> tri_n(n_tris);
            std::unordered_map<uint64_t, std::vector<uint32_t>> edges;
            edges.reserve(n_tris * 3);
            for (size_t t = 0; t < n_tris; ++t) {
                const uint32_t ia = tris.indices[3*t + 0];
                const uint32_t ib = tris.indices[3*t + 1];
                const uint32_t ic = tris.indices[3*t + 2];
                const float* a = &wv[3*ia];
                const float* b = &wv[3*ib];
                const float* c = &wv[3*ic];
                const float bax = b[0]-a[0], bay = b[1]-a[1], baz = b[2]-a[2];
                const float cax = c[0]-a[0], cay = c[1]-a[1], caz = c[2]-a[2];
                float nx = bay*caz - baz*cay;
                float ny = baz*cax - bax*caz;
                float nz = bax*cay - bay*cax;
                const float nl = std::sqrt(nx*nx + ny*ny + nz*nz);
                if (nl > 0.0f) { nx /= nl; ny /= nl; nz /= nl; }
                tri_n[t] = {nx, ny, nz};
                edges[edgeKey(ia, ib)].push_back(uint32_t(t));
                edges[edgeKey(ib, ic)].push_back(uint32_t(t));
                edges[edgeKey(ic, ia)].push_back(uint32_t(t));
            }
            uint32_t seed = 0;
            double best = std::numeric_limits<double>::infinity();
            for (size_t t = 0; t < n_tris; ++t) {
                const uint32_t ia = tris.indices[3*t + 0];
                const uint32_t ib = tris.indices[3*t + 1];
                const uint32_t ic = tris.indices[3*t + 2];
                const double d = pointTriangleDistSq(
                    wp, &wv[3*ia], &wv[3*ib], &wv[3*ic]);
                if (d < best) { best = d; seed = uint32_t(t); }
            }
            const auto& sn = tri_n[seed];
            std::unordered_set<uint32_t> in_patch;
            in_patch.insert(seed);
            std::queue<uint32_t> frontier;
            frontier.push(seed);
            while (!frontier.empty()) {
                const uint32_t t = frontier.front(); frontier.pop();
                for (int e = 0; e < 3; ++e) {
                    const uint32_t ia = tris.indices[3*t + e];
                    const uint32_t ib = tris.indices[3*t + (e + 1) % 3];
                    auto it = edges.find(edgeKey(ia, ib));
                    if (it == edges.end()) continue;
                    for (uint32_t nt : it->second) {
                        if (nt == t || in_patch.count(nt)) continue;
                        const auto& nn = tri_n[nt];
                        const double dot = double(sn[0])*nn[0]
                                         + double(sn[1])*nn[1]
                                         + double(sn[2])*nn[2];
                        if (dot < kCoplanarDot) continue;
                        in_patch.insert(nt);
                        frontier.push(nt);
                    }
                }
            }
            std::unordered_set<uint32_t> patch_verts;
            for (uint32_t t : in_patch) {
                patch_verts.insert(tris.indices[3*t + 0]);
                patch_verts.insert(tris.indices[3*t + 1]);
                patch_verts.insert(tris.indices[3*t + 2]);
            }
            for (uint32_t vi : patch_verts) {
                const float* v = &wv[3 * vi];
                const double dx = double(v[0]) - wp[0];
                const double dy = double(v[1]) - wp[1];
                const double dz = double(v[2]) - wp[2];
                const double a1 = dx*t1[0] + dy*t1[1] + dz*t1[2];
                const double a2 = dx*t2[0] + dy*t2[1] + dz*t2[2];
                if (!have_extent) {
                    min_t1 = max_t1 = a1;
                    min_t2 = max_t2 = a2;
                    have_extent = true;
                } else {
                    min_t1 = std::min(min_t1, a1); max_t1 = std::max(max_t1, a1);
                    min_t2 = std::min(min_t2, a2); max_t2 = std::max(max_t2, a2);
                }
            }
        }
    }

    auto pushBar = [&](const float t[3], double mn, double mx) {
        const std::array<float, 3> a = {
            float(wp[0] + mn * t[0]),
            float(wp[1] + mn * t[1]),
            float(wp[2] + mn * t[2]),
        };
        const std::array<float, 3> b = {
            float(wp[0] + mx * t[0]),
            float(wp[1] + mx * t[1]),
            float(wp[2] + mx * t[2]),
        };
        const double extent = mx - mn;
        const QString axis = QString::fromLatin1(dominantAxisLabel(t));
        groups.push_back(makeGroup({a[0],a[1],a[2], b[0],b[1],b[2]},
                                   1.0f, 1.0f, 1.0f, /*dashed*/ true));
        labels.push_back(makeLabel(a, b,
            QStringLiteral("%1 extent: %2 m").arg(axis).arg(extent, 0, 'f', 3)));
        hud_lines << QStringLiteral("%1 extent: %2 m").arg(axis).arg(extent, 0, 'f', 3);
    };
    if (have_extent && (max_t1 - min_t1) > 1e-6) pushBar(t1, min_t1, max_t1);
    if (have_extent && (max_t2 - min_t2) > 1e-6) pushBar(t2, min_t2, max_t2);

    // Hybrid vertical raycast for floors / ceilings.
    if (std::abs(n[2]) > 0.85f) {
        constexpr float NUDGE = 1e-3f;
        const float ro[3] = {
            wp[0] + NUDGE * n[0],
            wp[1] + NUDGE * n[1],
            wp[2] + NUDGE * n[2],
        };
        ViewportWindow::RaycastHit hit;
        if (vp.raycast(ro, n, hit)) {
            const double dist = double(hit.distance) + double(NUDGE);
            const std::array<float, 3> a = {wp[0], wp[1], wp[2]};
            const std::array<float, 3> b = {hit.world_pos[0],
                                             hit.world_pos[1],
                                             hit.world_pos[2]};
            const QString tag = (n[2] > 0.0f)
                ? QStringLiteral("ceiling height")
                : QStringLiteral("floor distance");
            groups.push_back(makeGroup({a[0],a[1],a[2], b[0],b[1],b[2]},
                                       1.0f, 1.0f, 1.0f, /*dashed*/ true));
            labels.push_back(makeLabel(a, b,
                QStringLiteral("%1: %2 m").arg(tag).arg(dist, 0, 'f', 3)));
            hud_lines << QStringLiteral("%1: %2 m").arg(tag).arg(dist, 0, 'f', 3);
        }
    }

    pushDots(vp, std::vector<float>(wp, wp + 3));
    vp.setOverlayLines(groups);
    vp.setOverlayLabels(labels);
    vp.setHudText(hud_lines.join('\n').toStdString());
}
