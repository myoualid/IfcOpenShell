// This file was generated with the assistance of an AI coding tool.
//
// SnapMesh: the edges and corners of a mesh, and which of them the mouse gets.

#include "SnapMesh.h"

#include <catch2/catch_test_macros.hpp>

#include <algorithm>
#include <cmath>
#include <cstring>
#include <limits>

using Eigen::Matrix4f;
using Eigen::Vector3f;

namespace {

struct Mesh {
    float lo[3] = { 0, 0, 0 }, hi[3] = { 1, 1, 1 };
    std::vector<std::uint8_t>  vertices;
    std::vector<std::uint32_t> indices;

    // Each corner has a vertex of its own, as the flat faces of a building have.
    void triangle(const Vector3f& a, const Vector3f& b, const Vector3f& c) {
        for (const Vector3f& p : { a, b, c }) {
            std::uint8_t v[12] = {};
            for (int i = 0; i < 3; ++i) {
                const std::uint16_t q = std::uint16_t(std::lround((p[i] - lo[i]) / (hi[i] - lo[i]) * 65535.0f));
                std::memcpy(v + 2 * i, &q, 2);
            }
            indices.push_back(std::uint32_t(vertices.size() / 12));
            vertices.insert(vertices.end(), v, v + 12);
        }
    }
    void quad(const Vector3f& a, const Vector3f& b, const Vector3f& c, const Vector3f& d) {
        triangle(a, b, c);
        triangle(a, c, d);
    }
    SnapMesh build() const {
        return buildSnapMesh(lo, hi, vertices.data(), std::uint32_t(vertices.size() / 12),
                             indices.data(), std::uint32_t(indices.size()));
    }
};

Mesh box() {
    Mesh m;
    const Vector3f x(1, 0, 0), y(0, 1, 0), z(0, 0, 1), o(0, 0, 0);
    m.quad(o, y, x + y, x);
    m.quad(z, x + z, x + y + z, y + z);
    m.quad(o, x, x + z, z);
    m.quad(y, y + z, x + y + z, x + y);
    m.quad(o, z, y + z, y);
    m.quad(x, x + y, x + y + z, x + z);
    return m;
}

int corners(const SnapMesh& mesh) {
    int count = 0;
    for (const SnapMesh::Point& p : mesh.points) count += p.corner;
    return count;
}

// 100 by 100 pixels straight down on 2 by 2 metres around the origin, from z = 10,
// with nothing drawn around the mouse.
SnapView above(float x, float y, float reach = 5) {
    SnapView v;
    v.view_proj = Matrix4f::Identity();
    v.view_proj(2, 2) = 0.1f;
    v.ahead = { 0, 0, -1, 10 };
    v.width = v.height = 100;
    v.x = x; v.y = y; v.reach = reach;
    v.x0 = int(x) - 8; v.y0 = int(y) - 8;
    v.columns = v.rows = 17;
    v.depths.assign(17 * 17, std::numeric_limits<float>::infinity());
    v.near_mouse = cropped(v.view_proj, v.width, v.height, float(v.x0), float(v.y0), 17);
    return v;
}

SnapPoint snap(const SnapMesh& mesh, const SnapView& view) {
    SnapPoint best;
    snapTo(mesh, Matrix4f::Identity(), 7, view, best);
    return best;
}

}  // namespace

TEST_CASE("a box has 12 edges and 8 corners", "[snap]") {
    const SnapMesh mesh = box().build();
    REQUIRE(mesh.edges.size() == 12);
    REQUIRE(mesh.points.size() == 8);
    REQUIRE(corners(mesh) == 8);
}

TEST_CASE("a point in the middle of a straight edge is no corner", "[snap]") {
    Mesh m;
    m.quad({ 0, 0, 0 }, { 0.5f, 0, 0 }, { 0.5f, 1, 0 }, { 0, 1, 0 });
    m.quad({ 0.5f, 0, 0 }, { 1, 0, 0 }, { 1, 1, 0 }, { 0.5f, 1, 0 });
    const SnapMesh mesh = m.build();
    REQUIRE(mesh.edges.size() == 6);
    REQUIRE(corners(mesh) == 4);
}

TEST_CASE("a corner counts before a midpoint and that before an edge", "[snap]") {
    const SnapMesh mesh = box().build();
    // The box is right of and above the middle: x and y go from 50 to 100 and from 50 to 0.
    SnapPoint hit = snap(mesh, above(52, 47));
    REQUIRE(hit.kind == SnapKind::Corner);
    REQUIRE(hit.object_id == 7);
    REQUIRE(hit.point.head<2>().norm() < 1e-4f);
    hit = snap(mesh, above(77, 52));
    REQUIRE(hit.kind == SnapKind::Midpoint);
    REQUIRE((hit.point.head<2>() - Eigen::Vector2f(0.5f, 0)).norm() < 1e-4f);
    hit = snap(mesh, above(65, 52));
    REQUIRE(hit.kind == SnapKind::Edge);
    REQUIRE((hit.point.head<2>() - Eigen::Vector2f(0.3f, 0)).norm() < 1e-4f);
    REQUIRE(snap(mesh, above(65, 40)).kind == SnapKind::None);
}

TEST_CASE("what is behind the surface does not count", "[snap]") {
    const SnapMesh mesh = box().build();
    SnapView view = above(52, 47);
    view.depths.assign(view.depths.size(), 9.0f);   // the top of the box
    REQUIRE(snap(mesh, view).point.z() == 1.0f);
    view.depths.assign(view.depths.size(), 5.0f);   // something above it
    REQUIRE(snap(mesh, view).kind == SnapKind::None);
}

TEST_CASE("a section plane takes points away and makes corners", "[snap]") {
    const SnapMesh mesh = box().build();
    SnapView view = above(65, 52);
    view.cuts.push_back({ -1, 0, 0, 0.3f });   // away with x < 0.3
    SnapPoint hit = snap(mesh, view);
    REQUIRE(hit.kind == SnapKind::Corner);
    REQUIRE((hit.point.head<2>() - Eigen::Vector2f(0.3f, 0)).norm() < 1e-4f);
    view = above(52, 47);
    view.cuts.push_back({ -1, 0, 0, 0.3f });
    REQUIRE(snap(mesh, view).kind == SnapKind::None);
}

TEST_CASE("the boxes of edges leave nothing out", "[snap]") {
    Mesh m;
    auto at = [](int x, int y) { return Vector3f(x / 40.0f, y / 40.0f, (x * 7919 + y * 104729 + x * y * 31) % 101 / 101.0f); };
    for (int y = 0; y < 40; ++y)
        for (int x = 0; x < 40; ++x) m.quad(at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1));
    const SnapMesh mesh = m.build();
    REQUIRE(mesh.blocks.size() == (mesh.edges.size() + SnapMesh::kBlock - 1) / SnapMesh::kBlock);
    REQUIRE(mesh.blocks.size() > 50);
    SnapMesh all = mesh;
    for (SnapMesh::Block& b : all.blocks) b = { { 0, 0, 0 }, { 65535, 65535, 65535 } };
    int found = 0;
    for (float x = 48; x < 103; x += 1.7f)
        for (float y = -2; y < 53; y += 1.3f) {
            const SnapPoint hit = snap(mesh, above(x, y, 0.5f)), want = snap(all, above(x, y, 0.5f));
            REQUIRE(hit.kind == want.kind);
            REQUIRE(hit.point == want.point);
            found += hit.kind != SnapKind::None;
        }
    REQUIRE(found > 500);
}

TEST_CASE("a cap covers what is under it", "[snap]") {
    const SnapMesh mesh = box().build();
    SnapView view = above(52, 47);
    view.cuts.push_back({ 0, 0, 1, -0.5f });   // away with z > 0.5
    view.covered = true;
    view.cover = { 0, 0, 1, -0.5f };
    const SnapPoint hit = snap(mesh, view);
    REQUIRE(hit.kind == SnapKind::Corner);
    REQUIRE(std::abs(hit.point.z() - 0.5f) < 1e-4f);
}

TEST_CASE("a place on an edge is right in perspective", "[snap]") {
    Mesh m;
    m.triangle({ 0, 0, 0 }, { 1, 0, 0 }, { 0, 1, 0 });
    const SnapMesh mesh = m.build();
    SnapView view = above(0, 0);
    // An eye at y = -1 that looks along y: x / (y + 1), so (0, 1) is at half the size of (1, 0).
    view.view_proj << 1, 0, 0, 0,  0, 0, 1, 0,  0, 0, 0, 0.1f,  0, 1, 0, 1;
    view.ahead = view.view_proj.row(3);
    // The place (0.5, 0.5) of the long side: 0.5 / 1.5 to the right.
    view.x = (0.5f / 1.5f + 1) * 50; view.y = 50;
    view.x0 = int(view.x) - 8; view.y0 = 42;
    view.near_mouse = cropped(view.view_proj, 100, 100, float(view.x0), 42, 17);
    view.reach = 1;
    SnapPoint best;
    SnapMesh side = mesh;
    for (SnapMesh::Point& p : side.points) p.corner = 0;   // so that no edge has a midpoint
    side.edges.erase(std::remove_if(side.edges.begin(), side.edges.end(), [&](const SnapMesh::Edge& e) {
        return side.at(e.a).norm() < 0.5f || side.at(e.b).norm() < 0.5f; }), side.edges.end());
    REQUIRE(side.edges.size() == 1);
    snapTo(side, Matrix4f::Identity(), 1, view, best);
    REQUIRE(best.kind == SnapKind::Edge);
    REQUIRE((best.point - Vector3f(0.5f, 0.5f, 0)).norm() < 1e-4f);
    REQUIRE(mesh.edges.size() == 3);
}
