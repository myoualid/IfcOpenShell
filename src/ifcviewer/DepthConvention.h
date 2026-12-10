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

#ifndef IFCVIEWER_DEPTHCONVENTION_H
#define IFCVIEWER_DEPTHCONVENTION_H

#include <webgpu/webgpu.h>

// The scene depth buffer (and the pick buffer drawn with the same camera) is
// reversed: 1 at the near plane, 0 at the far plane. A float depth buffer then
// resolves about 1e-7 of the distance at every distance, so a street (1 m)
// and a globe (20,000 km) can share one view. A standard buffer resolves
// about 6e-8 * d * d / near, which is metres at a few kilometres.
//
// Shadow maps keep the standard order: they have their own projection and
// texture. Every pipeline that tests against the scene depth uses these
// names instead of Less / LessEqual, so the convention lives in one place.
namespace ifcviewer::depth {

constexpr float kClearFar = 0.0f;   // depth clear value: nothing drawn yet
constexpr float kNear     = 1.0f;

constexpr WGPUCompareFunction kNearer        = WGPUCompareFunction_Greater;
constexpr WGPUCompareFunction kNearerOrEqual = WGPUCompareFunction_GreaterEqual;
constexpr WGPUCompareFunction kFartherOrEqual = WGPUCompareFunction_LessEqual;

} // namespace ifcviewer::depth

#endif // IFCVIEWER_DEPTHCONVENTION_H
