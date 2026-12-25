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

#ifndef IFCVIEWER_MEASUREREADOUT_H
#define IFCVIEWER_MEASUREREADOUT_H

// The readout of the length tool, with no viewport and no Qt: the desktop
// LengthMeasurement draws it with OverlayRenderer, and the web build gives
// it to the page as JSON (ifcv_measure_c). The readout adapts to the
// running point count:
//
//   0, 1 points → a prompt line, no segments.
//   2 points    → the distance, the ΔX/ΔY/ΔZ stair-step and, when both
//                 picks landed on near-parallel surfaces, the
//                 perpendicular distance between them (dashed).
//   3 points    → the angle at the middle point, the triangle area and
//                 the perimeter.
//   4+ points   → the polygon area (best-fit-plane shoelace when the
//                 points are near-planar, a fan otherwise) and the
//                 perimeter of the closed loop.

#include <array>
#include <string>
#include <vector>

namespace measure {

using Vec3 = std::array<float, 3>;

struct Segment {
    Vec3        a{};
    Vec3        b{};
    float       color[3] = {1.0f, 1.0f, 1.0f};
    bool        dashed   = false;
    std::string label;   // drawn at the midpoint, e.g. "ΔX: 1.250 m"
};

struct Readout {
    std::vector<Segment>     segments;
    std::vector<std::string> lines;   // the HUD, one entry per line
};

struct PolygonArea {
    double      area_m2 = 0.0;
    const char* method  = "planar";   // or "fan-triangulated (non-planar)"
};

double      distance(const Vec3& a, const Vec3& b);
double      triangleArea(const Vec3& a, const Vec3& b, const Vec3& c);
PolygonArea polygonArea(const std::vector<Vec3>& points);

// `normals` is empty or holds one surface normal per point.
Readout lengthReadout(const std::vector<Vec3>& points, const std::vector<Vec3>& normals);

// { "lines": [...], "segments": [ { "a": [x,y,z], "b": [x,y,z],
//   "color": "#rrggbb", "dashed": bool, "label": "..." } ] }
std::string toJson(const Readout& readout);

}  // namespace measure

#endif  // IFCVIEWER_MEASUREREADOUT_H
