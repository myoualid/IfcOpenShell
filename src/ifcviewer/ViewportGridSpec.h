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

#ifndef VIEWPORTGRIDSPEC_H
#define VIEWPORTGRIDSPEC_H

#include <Eigen/Dense>

#include <string>

// Sparse RGB axis-aligned line grids for the viewport overlay.
// Each grid is a set of lines on a plane (XY, XZ, or YZ) with configurable
// spacing, division count, origin, and per-axis colors.
struct ViewportGridSpec {
    enum class Plane { XY = 0, XZ = 1, YZ = 2 };

    std::string     id;
    Eigen::Vector3f origin   = Eigen::Vector3f::Zero();
    Plane           plane    = Plane::XY;
    float           spacing  = 10.0f;
    int             divisions = 10;
    Eigen::Vector3f color_u  = Eigen::Vector3f(1.0f, 0.2f, 0.322f);
    Eigen::Vector3f color_v  = Eigen::Vector3f(0.545f, 0.863f, 0.0f);
    float           opacity  = 1.0f;
    bool            visible  = true;

    static ViewportGridSpec defaultBaseGrid() {
        ViewportGridSpec spec;
        spec.id         = "base";
        spec.plane      = Plane::XY;
        spec.spacing    = 10.0f;
        spec.divisions  = 10;
        spec.color_u    = Eigen::Vector3f(1.0f, 0.2f, 0.322f);
        spec.color_v    = Eigen::Vector3f(0.545f, 0.863f, 0.0f);
        spec.visible    = true;
        return spec;
    }

    static Eigen::Vector3f defaultAxisColor(char axis) {
        switch (axis) {
            case 'x': case 'X': return Eigen::Vector3f(1.0f, 0.2f, 0.322f);
            case 'y': case 'Y': return Eigen::Vector3f(0.545f, 0.863f, 0.0f);
            case 'z': case 'Z': return Eigen::Vector3f(0.157f, 0.565f, 1.0f);
            default:            return Eigen::Vector3f(0.8f, 0.8f, 0.8f);
        }
    }

    void applyDefaultAxisColors() {
        switch (plane) {
            case Plane::XY:
                color_u = defaultAxisColor('x');
                color_v = defaultAxisColor('y');
                break;
            case Plane::XZ:
                color_u = defaultAxisColor('x');
                color_v = defaultAxisColor('z');
                break;
            case Plane::YZ:
                color_u = defaultAxisColor('y');
                color_v = defaultAxisColor('z');
                break;
        }
    }
};

#endif  // VIEWPORTGRIDSPEC_H
