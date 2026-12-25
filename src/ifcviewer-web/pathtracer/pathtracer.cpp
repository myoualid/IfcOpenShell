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

// The trees of the path tracer (web/pathtracer.js), a small wasm of its own that runs in
// a worker, so that the page does not wait for it. Two levels: pt_mesh makes a tree
// of the triangles of one mesh, once, and pt_top a tree of the instances, again whenever
// something is hidden or moved. The shader in pathtracer.js reads what comes out.

#include <algorithm>
#include <cfloat>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <vector>

#define PT_API extern "C" __attribute__((used, visibility("default")))

namespace {

struct Box {
    float lo[3] = {  FLT_MAX,  FLT_MAX,  FLT_MAX };
    float hi[3] = { -FLT_MAX, -FLT_MAX, -FLT_MAX };
    void grow(const Box& b) {
        for (int i = 0; i < 3; ++i) {
            lo[i] = std::min(lo[i], b.lo[i]);
            hi[i] = std::max(hi[i], b.hi[i]);
        }
    }
    float area() const {
        const float x = hi[0] - lo[0], y = hi[1] - lo[1], z = hi[2] - lo[2];
        return x < 0.0f ? 0.0f : x * y + y * z + z * x;
    }
};

// A tree over boxes. A node's first child is the next node. `leaf(first, count, box)`
// gives a leaf and `inner(box)` an inner node its place, and `second(node, child)` tells
// where the other child of an inner node is. Triangles are split where the surface area
// heuristic says, over 12 bins; deep down in the middle, which keeps the depth within
// the stack of the shader.
struct Builder {
    static constexpr int kBins = 12, kDeep = 20;
    std::vector<Box> boxes;
    std::vector<std::uint32_t> order;
    std::uint32_t most = 1;   // boxes in a leaf

    template <class Leaf, class Inner, class Second>
    void build(std::uint32_t first, std::uint32_t count, int depth, const Leaf& leaf, const Inner& inner, const Second& second) {
        const auto centre = [&](std::uint32_t i, int axis) { return boxes[i].lo[axis] + boxes[i].hi[axis]; };
        Box box, centres;
        for (std::uint32_t i = first; i < first + count; ++i) {
            box.grow(boxes[order[i]]);
            for (int a = 0; a < 3; ++a) {
                centres.lo[a] = std::min(centres.lo[a], centre(order[i], a));
                centres.hi[a] = std::max(centres.hi[a], centre(order[i], a));
            }
        }
        if (count <= most) { leaf(first, count, box); return; }

        int axis = 0;
        for (int a = 1; a < 3; ++a)
            if (centres.hi[a] - centres.lo[a] > centres.hi[axis] - centres.lo[axis]) axis = a;
        const float extent = centres.hi[axis] - centres.lo[axis];
        std::uint32_t* begin = order.data() + first;
        std::uint32_t left = 0;
        if (extent > 0.0f && depth < kDeep) {
            const auto bin = [&](std::uint32_t i) {
                return std::min(kBins - 1, int((centre(i, axis) - centres.lo[axis]) * (float(kBins) / extent)));
            };
            Box bins[kBins];
            std::uint32_t counts[kBins] = {};
            for (std::uint32_t i = 0; i < count; ++i) {
                const int b = bin(begin[i]);
                bins[b].grow(boxes[begin[i]]);
                ++counts[b];
            }
            float after[kBins] = {};   // the cost of all bins from this one on
            Box sum;
            std::uint32_t n = 0;
            for (int b = kBins - 1; b > 0; --b) {
                sum.grow(bins[b]);
                n += counts[b];
                after[b] = n ? sum.area() * float(n) : 0.0f;
            }
            sum = Box();
            n = 0;
            float best = FLT_MAX;
            int split = -1;
            for (int b = 0; b < kBins - 1; ++b) {
                sum.grow(bins[b]);
                n += counts[b];
                if (n == 0 || n == count) continue;
                const float cost = sum.area() * float(n) + after[b + 1];
                if (cost < best) { best = cost; split = b; }
            }
            if (split >= 0) left = std::uint32_t(std::partition(begin, begin + count,
                [&](std::uint32_t i) { return bin(i) <= split; }) - begin);
        }
        if (left == 0 || left == count) {
            left = count / 2;
            std::nth_element(begin, begin + left, begin + count,
                             [&](std::uint32_t a, std::uint32_t b) { return centre(a, axis) < centre(b, axis); });
        }

        const auto node = inner(box);
        build(first, left, depth + 1, leaf, inner, second);
        second(node, build_at());
        build(first + left, count - left, depth + 1, leaf, inner, second);
    }
    std::uint32_t (*build_at)() = nullptr;   // the place of the next node
};

// Three corners of 3 x 16 bits in the box of the mesh, their normals (2 x 8 bits each,
// octahedral) and the colour: just what the viewer draws.
struct Tri { std::uint32_t w[7]; };

// A box of 6 x 16 bits in that of the mesh, and in the last word the place of the
// second child, or for a leaf bit 31, the count in 4 bits and the first triangle in 27.
struct Node { std::uint32_t w[4]; };

// The tree of the instances: `count` is 1 for a leaf, and `at` its instance.
struct TopNode { float lo[3]; std::uint32_t at; float hi[3]; std::uint32_t count; };

// A ViewportCore::TraceInstance.
struct InstanceIn { std::uint32_t mesh, object_id, color, material; float transform[12]; };

// Where the page keeps a mesh: its tree and its box.
struct MeshIn { std::uint32_t root; float lo[3], hi[3]; };

struct Instance {
    float to_mesh[12];     // from the world into the 16 bits of the mesh, 3 rows of 4
    float step[3];         // metres per bit
    std::uint32_t root;
    std::uint32_t color, material, object_id, spare;
};
static_assert(sizeof(Instance) == 80, "as in the shader");

std::vector<Tri>      g_tris;
std::vector<Node>     g_nodes;
std::vector<TopNode>  g_top;
std::vector<Instance> g_instances;
std::uint32_t         g_node_base = 0;
Box                   g_bounds;

} // namespace

PT_API void* pt_alloc(std::uint32_t bytes) { return std::malloc(std::max(bytes, 1u)); }
PT_API void  pt_free(void* p) { std::free(p); }

// Start again with no meshes; the next ones go behind these numbers of triangles and nodes.
PT_API void pt_begin() { g_tris.clear(); g_nodes.clear(); }

// One mesh, as the viewer keeps it: vertices of 12 bytes and indices. Its extent only
// weighs the axes. Returns the place of its tree, or -1 when it has no triangles.
PT_API std::int32_t pt_mesh(const std::uint32_t* vertices, std::uint32_t vertex_count,
                            const std::uint32_t* indices, std::uint32_t index_count,
                            float size_x, float size_y, float size_z,
                            std::uint32_t tri_base, std::uint32_t node_base) {
    const float size[3] = { std::max(size_x, 1e-4f), std::max(size_y, 1e-4f), std::max(size_z, 1e-4f) };
    static Builder b;
    static std::vector<Tri> tris;
    b.boxes.clear();
    b.order.clear();
    b.most = 4;
    tris.clear();
    for (std::uint32_t i = 0; i + 2 < index_count; i += 3) {
        std::uint32_t p[3][3], n[3];
        bool there = true;
        for (int k = 0; k < 3; ++k) {
            const std::uint32_t v = indices[i + k];
            if (v >= vertex_count) { there = false; break; }
            const std::uint32_t* w = vertices + std::size_t(v) * 3;
            p[k][0] = w[0] & 0xffffu;
            p[k][1] = w[0] >> 16;
            p[k][2] = w[1] & 0xffffu;
            n[k]    = w[1] >> 16;
        }
        if (!there || std::memcmp(p[0], p[1], 12) == 0 || std::memcmp(p[1], p[2], 12) == 0
            || std::memcmp(p[2], p[0], 12) == 0) continue;
        Box box;
        for (int k = 0; k < 3; ++k) for (int a = 0; a < 3; ++a) {
            box.lo[a] = std::min(box.lo[a], float(p[k][a]) * size[a]);
            box.hi[a] = std::max(box.hi[a], float(p[k][a]) * size[a]);
        }
        b.order.push_back(std::uint32_t(tris.size()));
        b.boxes.push_back(box);
        tris.push_back({ { p[0][0] | p[0][1] << 16, p[0][2] | p[1][0] << 16, p[1][1] | p[1][2] << 16,
                           p[2][0] | p[2][1] << 16, p[2][2] | n[0] << 16, n[1] | n[2] << 16,
                           vertices[std::size_t(indices[i]) * 3 + 2] } });
    }
    if (tris.empty()) return -1;

    g_node_base = node_base;
    b.build_at = [] { return g_node_base + std::uint32_t(g_nodes.size()); };
    const std::uint32_t root = b.build_at(), first_tri = tri_base + std::uint32_t(g_tris.size());
    const auto pack = [&](const Box& box, std::uint32_t last) {
        std::uint32_t lo[3], hi[3];
        for (int a = 0; a < 3; ++a) {
            lo[a] = std::uint32_t(std::lround(box.lo[a] / size[a]));
            hi[a] = std::uint32_t(std::lround(box.hi[a] / size[a]));
        }
        g_nodes.push_back({ { lo[0] | lo[1] << 16, lo[2] | hi[0] << 16, hi[1] | hi[2] << 16, last } });
        return g_nodes.size() - 1;
    };
    b.build(0, std::uint32_t(tris.size()), 0,
            [&](std::uint32_t first, std::uint32_t count, const Box& box) { pack(box, 1u << 31 | count << 27 | (first_tri + first)); },
            [&](const Box& box) { return pack(box, 0); },
            [&](std::size_t node, std::uint32_t child) { g_nodes[node].w[3] = child; });
    for (std::uint32_t i : b.order) g_tris.push_back(tris[i]);
    return std::int32_t(root);
}

// All instances. One whose mesh has no tree (root ~0) is left out. Returns how many are in.
PT_API std::uint32_t pt_top(const InstanceIn* instances, std::uint32_t count, const MeshIn* meshes) {
    static Builder b;
    std::vector<Instance> all;
    all.reserve(count);
    b.boxes.clear();
    b.order.clear();
    b.most = 1;
    g_top.clear();
    g_instances.clear();
    g_bounds = Box();
    for (std::uint32_t i = 0; i < count; ++i) {
        const InstanceIn& in = instances[i];
        const MeshIn& mesh = meshes[in.mesh];
        if (mesh.root == ~0u) continue;
        const float* t = in.transform;
        const double m[3][3] = { { t[0], t[1], t[2] }, { t[4], t[5], t[6] }, { t[8], t[9], t[10] } };
        const double c0 = m[1][1] * m[2][2] - m[1][2] * m[2][1], c1 = m[1][2] * m[2][0] - m[1][0] * m[2][2],
                     c2 = m[1][0] * m[2][1] - m[1][1] * m[2][0];
        const double det = m[0][0] * c0 + m[0][1] * c1 + m[0][2] * c2;
        if (!(std::abs(det) > 1e-30)) continue;
        const double inv[3][3] = {
            { c0 / det, (m[0][2] * m[2][1] - m[0][1] * m[2][2]) / det, (m[0][1] * m[1][2] - m[0][2] * m[1][1]) / det },
            { c1 / det, (m[0][0] * m[2][2] - m[0][2] * m[2][0]) / det, (m[0][2] * m[1][0] - m[0][0] * m[1][2]) / det },
            { c2 / det, (m[0][1] * m[2][0] - m[0][0] * m[2][1]) / det, (m[0][0] * m[1][1] - m[0][1] * m[1][0]) / det } };
        Instance out = {};
        Box box;
        for (int a = 0; a < 3; ++a) {
            const double step = std::max(double(mesh.hi[a]) - mesh.lo[a], 1e-4) / 65535.0;
            out.step[a] = float(step);
            double at = -mesh.lo[a];
            for (int k = 0; k < 3; ++k) {
                out.to_mesh[a * 4 + k] = float(inv[a][k] / step);
                at -= inv[a][k] * t[k * 4 + 3];
            }
            out.to_mesh[a * 4 + 3] = float(at / step);
            // The box in the world: the centre moved, and how far the axes reach.
            double centre = t[a * 4 + 3], reach = 0.0;
            for (int k = 0; k < 3; ++k) {
                centre += m[a][k] * (double(mesh.lo[k]) + mesh.hi[k]) * 0.5;
                reach  += std::abs(m[a][k]) * (double(mesh.hi[k]) - mesh.lo[k]) * 0.5;
            }
            reach += 1e-4 + 1e-6 * std::abs(centre);   // no flat boxes, and no lost bits
            box.lo[a] = float(centre - reach);
            box.hi[a] = float(centre + reach);
        }
        out.root      = mesh.root;
        out.color     = in.color;
        out.material  = in.material;
        out.object_id = in.object_id;
        b.order.push_back(std::uint32_t(all.size()));
        b.boxes.push_back(box);
        all.push_back(out);
        g_bounds.grow(box);
    }
    if (all.empty()) return 0;

    b.build_at = [] { return std::uint32_t(g_top.size()); };
    b.build(0, std::uint32_t(all.size()), 0,
            [&](std::uint32_t first, std::uint32_t n, const Box& box) {
                g_top.push_back({ { box.lo[0], box.lo[1], box.lo[2] }, first, { box.hi[0], box.hi[1], box.hi[2] }, n });
            },
            [&](const Box& box) {
                g_top.push_back({ { box.lo[0], box.lo[1], box.lo[2] }, 0, { box.hi[0], box.hi[1], box.hi[2] }, 0 });
                return g_top.size() - 1;
            },
            [&](std::size_t node, std::uint32_t child) { g_top[node].at = child; });
    g_instances.reserve(all.size());
    for (std::uint32_t i : b.order) g_instances.push_back(all[i]);
    return std::uint32_t(g_instances.size());
}

PT_API const void*   pt_tris()       { return g_tris.data(); }
PT_API std::uint32_t pt_tri_count()  { return std::uint32_t(g_tris.size()); }
PT_API const void*   pt_nodes()      { return g_nodes.data(); }
PT_API std::uint32_t pt_node_count() { return std::uint32_t(g_nodes.size()); }
PT_API const void*   pt_top_nodes()  { return g_top.data(); }
PT_API std::uint32_t pt_top_count()  { return std::uint32_t(g_top.size()); }
PT_API const void*   pt_instances()  { return g_instances.data(); }
PT_API const Box*    pt_bounds()     { return &g_bounds; }
