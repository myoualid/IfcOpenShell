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

#ifndef SNAPMESH_H
#define SNAPMESH_H

// What a mesh offers to snap to, and which of it is nearest to the mouse. Pure
// geometry, no GPU: ViewportCore::snapAtAsync gives it the drawn meshes and what
// the pick targets show around the mouse.

#include <Eigen/Dense>

#include <cstddef>
#include <cstdint>
#include <vector>

// The sharp edges of a mesh in its own coordinates, and the corners where they
// meet. Instances share it, so a move of an object changes nothing here.
struct SnapMesh {
    static constexpr std::size_t kBlock = 32;
    struct Point { std::uint16_t at[3], corner; };   // quantised in the box as on the GPU; corner 0 = in the middle of a straight edge
    struct Edge  { std::uint32_t a, b; };
    struct Block { std::uint16_t lo[3], hi[3]; };    // the box around kBlock edges

    Eigen::Vector3f lo = Eigen::Vector3f::Zero(), size = Eigen::Vector3f::Zero();
    std::vector<Point> points;   // the ends of the edges
    std::vector<Edge>  edges;
    std::vector<Block> blocks;

    Eigen::Vector3f at(std::uint32_t point) const {
        const std::uint16_t* q = points[point].at;
        return lo + Eigen::Vector3f(q[0], q[1], q[2]).cwiseQuotient(Eigen::Vector3f::Constant(65535.0f)).cwiseProduct(size);
    }
    std::size_t bytes() const {
        return sizeof(*this) + points.size() * sizeof(Point) + edges.size() * sizeof(Edge) + blocks.size() * sizeof(Block);
    }
};

// From vertices as the GPU has them (InstancedGeometry.h) and triangles that
// index them. `lo` and `hi` are the box of the mesh, which the positions are
// quantised in. An edge is sharp where the surface turns more than about 25
// degrees, and where it ends. The time is linear in the size of the mesh.
SnapMesh buildSnapMesh(const float lo[3], const float hi[3],
                       const std::uint8_t* vertices, std::uint32_t vertex_count,
                       const std::uint32_t* indices, std::uint32_t index_count);

// The frame that the mouse is over, in pixels of the framebuffer.
struct SnapView {
    Eigen::Matrix4f view_proj;
    Eigen::Matrix4f near_mouse;   // view_proj with the pixels around the mouse as the whole view
    Eigen::Vector4f ahead;      // dot( ahead, point ) = how far the point is in front of the eye
    float width = 0, height = 0;
    float x = 0, y = 0;         // the mouse
    float reach = 0;
    std::vector<Eigen::Vector4f> cuts;     // section planes: they cut away dot( plane, point ) > 0
    // The cap of a cut that the mouse is on, facing the eye: it covers what is behind it.
    bool            covered = false;
    Eigen::Vector4f cover = Eigen::Vector4f::Zero();
    // How far away the drawn surface is at the pixels around the mouse, infinite where there is none.
    int x0 = 0, y0 = 0, columns = 0, rows = 0;
    std::vector<float> depths;

    // Whether a point is in view: not cut away, and not behind the surface.
    bool shows(const Eigen::Vector3f& point) const;
    // Where it is on the screen. False behind the eye.
    bool project(const Eigen::Vector3f& point, Eigen::Vector2f& pixel) const;
    // How large a pixel is there.
    float pixelSize(const Eigen::Vector3f& point) const;
};

// `view_proj` of a view of `width` by `height` pixels, for only the square of `side`
// pixels from (left, top).
Eigen::Matrix4f cropped(const Eigen::Matrix4f& view_proj, float width, float height,
                        float left, float top, float side);

// A corner counts before a midpoint and that before the rest of an edge.
enum class SnapKind { None = 0, Edge = 1, Midpoint = 2, Corner = 3 };
struct SnapPoint {
    SnapKind        kind = SnapKind::None;
    std::uint32_t   object_id = 0;
    float           off = 0;   // pixels from the mouse
    Eigen::Vector3f point = Eigen::Vector3f::Zero();
    Eigen::Vector3f a = Eigen::Vector3f::Zero(), b = Eigen::Vector3f::Zero();   // the edge of a midpoint or an edge
};

// Puts in `best` what an object offers, if that is better than what is there.
// Where a section plane goes through an edge it makes a corner.
void snapTo(const SnapMesh& mesh, const Eigen::Matrix4f& transform, std::uint32_t object_id,
            const SnapView& view, SnapPoint& best);

#endif // SNAPMESH_H
