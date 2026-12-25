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


// This file was generated with the assistance of an AI coding tool.

#include "SnapMesh.h"

#include "CameraMath.h"
#include "InstancedGeometry.h"

#include <algorithm>
#include <cmath>
#include <cstring>

SnapMesh buildSnapMesh(const float lo[3], const float hi[3],
                       const std::uint8_t* vertices, std::uint32_t vertex_count,
                       const std::uint32_t* indices, std::uint32_t index_count) {
    using Point = SnapMesh::Point;
    constexpr std::uint32_t kNone = UINT32_MAX, kPassed = UINT32_MAX - 1;
    SnapMesh out;
    if (!vertices || !indices || vertex_count == 0) return out;
    out.lo   = Eigen::Vector3f(lo);
    out.size = Eigen::Vector3f(hi) - out.lo;

    // The vertices of a corner have a normal each. Equal places are one point,
    // found with an open hash table.
    std::vector<Point> points;
    std::vector<std::uint32_t> point_of(vertex_count);
    {
        int bits = 4;
        while ((std::uint64_t(1) << bits) < std::uint64_t(vertex_count) * 3 / 2) ++bits;
        std::vector<std::uint32_t> table(std::size_t(1) << bits, kNone);
        for (std::uint32_t v = 0; v < vertex_count; ++v) {
            Point p = {};
            std::memcpy(p.at, vertices + std::size_t(v) * INSTANCED_VERTEX_STRIDE_BYTES, sizeof(p.at));
            const std::uint64_t place = std::uint64_t(p.at[0]) << 32 | std::uint64_t(p.at[1]) << 16 | p.at[2];
            std::size_t slot = std::size_t((place * 0x9E3779B97F4A7C15ull) >> (64 - bits));
            while (table[slot] != kNone && std::memcmp(points[table[slot]].at, p.at, sizeof(p.at)) != 0)
                slot = (slot + 1) & (table.size() - 1);
            if (table[slot] == kNone) {
                table[slot] = std::uint32_t(points.size());
                points.push_back(p);
            }
            point_of[v] = table[slot];
        }
    }

    // The sides of the triangles, by the lower of their two points.
    const std::uint32_t triangles = index_count / 3;
    auto corner = [&](std::uint32_t triangle, int i) {
        const std::uint32_t v = indices[3 * std::size_t(triangle) + i % 3];
        return v < vertex_count ? point_of[v] : kNone;
    };
    auto eachSide = [&](auto&& take) {
        for (std::uint32_t t = 0; t < triangles; ++t)
            for (int i = 0; i < 3; ++i) {
                const std::uint32_t a = corner(t, i), b = corner(t, i + 1);
                if (a != b && a != kNone && b != kNone) take(std::min(a, b), std::max(a, b), t);
            }
    };
    struct Side { std::uint32_t other, triangle; };
    std::vector<std::uint32_t> start(points.size() + 1, 0);
    eachSide([&](std::uint32_t a, std::uint32_t, std::uint32_t) { ++start[a]; });
    std::uint32_t total = 0;
    for (std::uint32_t& s : start) s = total += s;   // the ends: filling brings them back to the starts
    std::vector<Side> sides(total);
    eachSide([&](std::uint32_t a, std::uint32_t b, std::uint32_t t) { sides[--start[a]] = { b, t }; });

    const Eigen::Vector3d scale = out.size.cast<double>();
    auto place = [&](std::uint32_t p) {
        return Eigen::Vector3d(points[p].at[0] * scale.x(), points[p].at[1] * scale.y(), points[p].at[2] * scale.z());
    };
    auto normal = [&](std::uint32_t t) -> Eigen::Vector3d {
        const Eigen::Vector3d a = place(corner(t, 0));
        return (place(corner(t, 1)) - a).cross(place(corner(t, 2)) - a);
    };
    auto turns = [&](std::uint32_t t, std::uint32_t u) {   // a cosine under 0.9, without the roots
        const Eigen::Vector3d m = normal(t), n = normal(u);
        const double dot = m.dot(n);
        return !(dot > 0 && dot * dot >= 0.81 * m.squaredNorm() * n.squaredNorm());
    };
    for (std::uint32_t p = 0; p < points.size(); ++p) {
        const auto first = sides.begin() + start[p], last = sides.begin() + start[p + 1];
        std::sort(first, last, [](const Side& l, const Side& r) { return l.other < r.other; });   // a few each
        for (auto from = first, to = first; from < last; from = to) {
            bool sharp = false;
            for (to = from + 1; to < last && to->other == from->other; ++to)
                sharp = sharp || turns(from->triangle, to->triangle);
            if (sharp || to == from + 1) out.edges.push_back({ p, from->other });
        }
    }

    // Only the ends of the edges stay. A point is no corner if two edges meet there
    // and go on straight.
    std::vector<std::uint32_t> met(points.size(), kNone);
    auto meet = [&](std::uint32_t p, std::uint32_t other) {
        if (met[p] == kNone) {
            met[p] = other;
            points[p].corner = 1;
        } else if (met[p] != kPassed) {
            const Eigen::Vector3d a = place(met[p]) - place(p), b = place(other) - place(p);
            points[p].corner = a.normalized().dot(b.normalized()) > -0.999;
            met[p] = kPassed;
        } else points[p].corner = 1;
    };
    for (const SnapMesh::Edge& e : out.edges) { meet(e.a, e.b); meet(e.b, e.a); }
    for (std::uint32_t p = 0; p < points.size(); ++p) {
        if (met[p] == kNone) continue;
        met[p] = std::uint32_t(out.points.size());
        out.points.push_back(points[p]);
    }
    for (std::size_t e = 0; e < out.edges.size(); ++e) {
        SnapMesh::Edge& edge = out.edges[e];
        edge = { met[edge.a], met[edge.b] };
        if (e % SnapMesh::kBlock == 0) out.blocks.push_back({ { 65535, 65535, 65535 }, { 0, 0, 0 } });
        SnapMesh::Block& block = out.blocks.back();
        for (std::uint32_t p : { edge.a, edge.b })
            for (int axis = 0; axis < 3; ++axis) {
                block.lo[axis] = std::min(block.lo[axis], out.points[p].at[axis]);
                block.hi[axis] = std::max(block.hi[axis], out.points[p].at[axis]);
            }
    }
    out.points.shrink_to_fit();
    out.edges.shrink_to_fit();
    out.blocks.shrink_to_fit();
    return out;
}

Eigen::Matrix4f cropped(const Eigen::Matrix4f& view_proj, float width, float height,
                        float left, float top, float side) {
    Eigen::Matrix4f crop = Eigen::Matrix4f::Identity();
    crop(0, 0) = width / side;
    crop(0, 3) = (width - 2.0f * left) / side - 1.0f;
    crop(1, 1) = height / side;
    crop(1, 3) = 1.0f - (height - 2.0f * top) / side;
    return crop * view_proj;
}

bool SnapView::project(const Eigen::Vector3f& point, Eigen::Vector2f& pixel) const {
    const Eigen::Vector4f clip = view_proj * point.homogeneous();
    if (!(clip.w() > 1e-6f)) return false;
    pixel = { (clip.x() / clip.w() + 1.0f) * 0.5f * width, (1.0f - clip.y() / clip.w()) * 0.5f * height };
    return true;
}

float SnapView::pixelSize(const Eigen::Vector3f& point) const {
    return 2.0f * std::abs(view_proj.row(3).dot(point.homogeneous())) / (height * view_proj.row(1).head<3>().norm());
}

bool SnapView::shows(const Eigen::Vector3f& point) const {
    const Eigen::Vector4f p = point.homogeneous();
    const float slack = 3.0f * pixelSize(point);
    for (const Eigen::Vector4f& cut : cuts) if (cut.dot(p) > 1e-3f) return false;
    if (covered && cover.dot(p) < -slack) return false;
    Eigen::Vector2f pixel;
    if (!project(point, pixel)) return false;
    // A corner covers less than a pixel, so the ones beside it count too.
    const float depth = ahead.dot(p) - slack;
    const int column = int(std::floor(pixel.x())) - x0, row = int(std::floor(pixel.y())) - y0;
    for (int r = std::max(row - 1, 0); r <= std::min(row + 1, rows - 1); ++r)
        for (int c = std::max(column - 1, 0); c <= std::min(column + 1, columns - 1); ++c)
            if (depths[std::size_t(r) * columns + c] >= depth) return true;
    return false;
}

void snapTo(const SnapMesh& mesh, const Eigen::Matrix4f& transform, std::uint32_t object_id,
            const SnapView& view, SnapPoint& best) {
    const Eigen::Vector2f mouse(view.x, view.y);
    auto offer = [&](SnapKind kind, const Eigen::Vector3f& point, const Eigen::Vector3f& a, const Eigen::Vector3f& b) {
        if (kind < best.kind) return;
        Eigen::Vector2f pixel;
        if (!view.project(point, pixel)) return;
        const float off = (pixel - mouse).norm();
        if (off > view.reach || (kind == best.kind && off >= best.off) || !view.shows(point)) return;
        best = { kind, object_id, off, point, a, b };
    };

    // The view around the mouse, in the quantised coordinates of the mesh: what is
    // outside is passed over 32 edges at a time, then one at a time.
    Eigen::Matrix4f local = transform;
    local.col(3) = transform * mesh.lo.homogeneous();
    for (int axis = 0; axis < 3; ++axis) local.col(axis) *= mesh.size[axis] / 65535.0f;
    const Eigen::Matrix4f clip_from_local = view.near_mouse * local;
    float planes[6][4];
    extractFrustumPlanes(clip_from_local.data(), planes);
    auto outside = [&](const std::uint16_t* p, const std::uint16_t* q) {
        const float lo[3] = { float(std::min(p[0], q[0])), float(std::min(p[1], q[1])), float(std::min(p[2], q[2])) };
        const float hi[3] = { float(std::max(p[0], q[0])), float(std::max(p[1], q[1])), float(std::max(p[2], q[2])) };
        return !aabbInFrustum(lo, hi, planes);
    };

    for (std::size_t e = 0; e < mesh.edges.size(); ++e) {
        const SnapMesh::Block& block = mesh.blocks[e / SnapMesh::kBlock];
        if (e % SnapMesh::kBlock == 0 && outside(block.lo, block.hi)) { e += SnapMesh::kBlock - 1; continue; }
        const SnapMesh::Edge& edge = mesh.edges[e];
        const SnapMesh::Point& start = mesh.points[edge.a];
        const SnapMesh::Point& end   = mesh.points[edge.b];
        if (outside(start.at, end.at)) continue;
        const Eigen::Vector3f ends[2] = { (transform * mesh.at(edge.a).homogeneous()).head<3>(),
                                          (transform * mesh.at(edge.b).homogeneous()).head<3>() };
        if (start.corner) offer(SnapKind::Corner, ends[0], ends[0], ends[0]);
        if (end.corner)   offer(SnapKind::Corner, ends[1], ends[1], ends[1]);
        const Eigen::Vector3f side = ends[1] - ends[0];
        // The part that is in front of the eye and that the section planes leave.
        float from = 0.0f, to = 1.0f;
        bool cut_from = false, cut_to = false;
        auto clip = [&](const Eigen::Vector4f& plane, bool section) {   // away with dot( plane, point ) > 0
            const float at = plane.dot(ends[0].homogeneous()), by = plane.head<3>().dot(side);
            if (by == 0.0f) { if (at > 0.0f) to = -1.0f; return; }
            const float share = -at / by;
            if (by > 0.0f && share < to)   { to = share;   cut_to = section; }
            if (by < 0.0f && share > from) { from = share; cut_from = section; }
        };
        clip(Eigen::Vector4f(0, 0, 0, 1e-4f) - view.view_proj.row(3).transpose(), false);
        for (const Eigen::Vector4f& plane : view.cuts) clip(plane, true);
        if (from >= to) continue;
        const Eigen::Vector3f a = ends[0] + from * side, b = ends[0] + to * side;
        if (cut_from) offer(SnapKind::Corner, a, a, b);
        if (cut_to)   offer(SnapKind::Corner, b, a, b);
        if (best.kind == SnapKind::Corner) continue;
        if (start.corner && end.corner)
            offer(SnapKind::Midpoint, ends[0] + 0.5f * side, ends[0], ends[1]);
        if (best.kind == SnapKind::Midpoint) continue;

        // The place on the edge that is nearest to the mouse on the screen.
        Eigen::Vector2f pa, pb;
        if (!view.project(a, pa) || !view.project(b, pb)) continue;
        const Eigen::Vector2f line = pb - pa;
        const float s = std::clamp((mouse - pa).dot(line) / std::max(line.squaredNorm(), 1e-12f), 0.0f, 1.0f);
        const float wa = view.view_proj.row(3).dot(a.homogeneous()), wb = view.view_proj.row(3).dot(b.homogeneous());
        offer(SnapKind::Edge, a + s * wa / (wb + s * (wa - wb)) * (b - a), a, b);
    }
}
