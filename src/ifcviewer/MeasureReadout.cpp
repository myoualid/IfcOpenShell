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

#include "MeasureReadout.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <limits>

namespace measure {

namespace {

constexpr double kPi = 3.14159265358979323846;

std::string fixed(double value, int digits) {
    char buf[64];
    std::snprintf(buf, sizeof(buf), "%.*f", digits, value);
    return buf;
}

std::string metres(double value) { return fixed(value, 3) + " m"; }

Segment segment(const Vec3& a, const Vec3& b, std::string label,
                float r = 1.0f, float g = 1.0f, float bl = 1.0f, bool dashed = false) {
    Segment s;
    s.a = a;
    s.b = b;
    s.color[0] = r; s.color[1] = g; s.color[2] = bl;
    s.dashed = dashed;
    s.label = std::move(label);
    return s;
}

// Symmetric 3×3 eigendecomposition via Jacobi rotations, for the single
// polygon-planarity check. Converges in <10 sweeps for 3×3.
void jacobiEigen3(double m00, double m01, double m02,
                  double m11, double m12, double m22,
                  double eigvals[3], double eigvecs[3][3]) {
    double a[3][3] = {{m00, m01, m02},
                      {m01, m11, m12},
                      {m02, m12, m22}};
    double v[3][3] = {{1, 0, 0}, {0, 1, 0}, {0, 0, 1}};
    for (int iter = 0; iter < 50; ++iter) {
        // Pick largest off-diagonal magnitude.
        int p = 0, q = 1;
        double off = std::abs(a[0][1]);
        if (std::abs(a[0][2]) > off) { p = 0; q = 2; off = std::abs(a[0][2]); }
        if (std::abs(a[1][2]) > off) { p = 1; q = 2; off = std::abs(a[1][2]); }
        if (off < 1e-12) break;
        const double app = a[p][p], aqq = a[q][q], apq = a[p][q];
        const double theta = (aqq - app) / (2.0 * apq);
        double t = (theta >= 0.0) ? 1.0 / (theta + std::sqrt(1.0 + theta*theta))
                                  : 1.0 / (theta - std::sqrt(1.0 + theta*theta));
        const double c = 1.0 / std::sqrt(1.0 + t*t);
        const double s = t * c;
        a[p][p] = app - t * apq;
        a[q][q] = aqq + t * apq;
        a[p][q] = a[q][p] = 0.0;
        for (int k = 0; k < 3; ++k) {
            if (k == p || k == q) continue;
            const double akp = a[k][p], akq = a[k][q];
            a[k][p] = a[p][k] = c * akp - s * akq;
            a[k][q] = a[q][k] = s * akp + c * akq;
        }
        for (int k = 0; k < 3; ++k) {
            const double vkp = v[k][p], vkq = v[k][q];
            v[k][p] = c * vkp - s * vkq;
            v[k][q] = s * vkp + c * vkq;
        }
    }
    eigvals[0] = a[0][0];
    eigvals[1] = a[1][1];
    eigvals[2] = a[2][2];
    std::memcpy(eigvecs, v, sizeof(v));
}

double angleAt(const Vec3& a, const Vec3& b, const Vec3& c) {
    const double bax = double(a[0]) - b[0];
    const double bay = double(a[1]) - b[1];
    const double baz = double(a[2]) - b[2];
    const double bcx = double(c[0]) - b[0];
    const double bcy = double(c[1]) - b[1];
    const double bcz = double(c[2]) - b[2];
    const double la = std::sqrt(bax*bax + bay*bay + baz*baz);
    const double lc = std::sqrt(bcx*bcx + bcy*bcy + bcz*bcz);
    if (la <= 0.0 || lc <= 0.0) return 0.0;
    const double cosang = std::clamp(
        (bax*bcx + bay*bcy + baz*bcz) / (la * lc), -1.0, 1.0);
    return std::acos(cosang) * 180.0 / kPi;
}

void chain(Readout& out, const std::vector<Vec3>& points, bool close) {
    const size_t n = points.size();
    for (size_t i = 0; i + 1 < n; ++i)
        out.segments.push_back(segment(points[i], points[i + 1],
                                       metres(distance(points[i], points[i + 1]))));
    if (close && n > 2)
        out.segments.push_back(segment(points[n - 1], points[0],
                                       metres(distance(points[n - 1], points[0]))));
}

void appendJsonString(std::string& out, const std::string& s) {
    out += '"';
    for (const char ch : s) {
        switch (ch) {
        case '"':  out += "\\\""; break;
        case '\\': out += "\\\\"; break;
        case '\n': out += "\\n";  break;
        default:   out += ch;
        }
    }
    out += '"';
}

void appendJsonVec3(std::string& out, const Vec3& v) {
    char buf[96];
    std::snprintf(buf, sizeof(buf), "[%.9g,%.9g,%.9g]", v[0], v[1], v[2]);
    out += buf;
}

}  // namespace

double distance(const Vec3& a, const Vec3& b) {
    const double dx = double(b[0]) - a[0];
    const double dy = double(b[1]) - a[1];
    const double dz = double(b[2]) - a[2];
    return std::sqrt(dx*dx + dy*dy + dz*dz);
}

double triangleArea(const Vec3& a, const Vec3& b, const Vec3& c) {
    const double bax = double(b[0]) - a[0];
    const double bay = double(b[1]) - a[1];
    const double baz = double(b[2]) - a[2];
    const double cax = double(c[0]) - a[0];
    const double cay = double(c[1]) - a[1];
    const double caz = double(c[2]) - a[2];
    const double nx = bay * caz - baz * cay;
    const double ny = baz * cax - bax * caz;
    const double nz = bax * cay - bay * cax;
    return 0.5 * std::sqrt(nx*nx + ny*ny + nz*nz);
}

PolygonArea polygonArea(const std::vector<Vec3>& pts) {
    const size_t n = pts.size();
    if (n < 3) return {};

    // Centroid + bounding box (for the planarity threshold).
    double centroid[3] = {0, 0, 0};
    double bbox_min[3] = { std::numeric_limits<double>::infinity(),
                           std::numeric_limits<double>::infinity(),
                           std::numeric_limits<double>::infinity() };
    double bbox_max[3] = {-std::numeric_limits<double>::infinity(),
                          -std::numeric_limits<double>::infinity(),
                          -std::numeric_limits<double>::infinity() };
    for (const auto& p : pts) {
        for (int k = 0; k < 3; ++k) {
            centroid[k] += p[k];
            bbox_min[k] = std::min(bbox_min[k], double(p[k]));
            bbox_max[k] = std::max(bbox_max[k], double(p[k]));
        }
    }
    for (double& c : centroid) c /= double(n);
    const double bbx = bbox_max[0] - bbox_min[0];
    const double bby = bbox_max[1] - bbox_min[1];
    const double bbz = bbox_max[2] - bbox_min[2];
    const double bbox_diag = std::sqrt(bbx*bbx + bby*bby + bbz*bbz);

    // 3×3 symmetric covariance. Smallest eigenvector → plane normal.
    double c00 = 0, c01 = 0, c02 = 0, c11 = 0, c12 = 0, c22 = 0;
    for (const auto& p : pts) {
        const double dx = double(p[0]) - centroid[0];
        const double dy = double(p[1]) - centroid[1];
        const double dz = double(p[2]) - centroid[2];
        c00 += dx*dx; c01 += dx*dy; c02 += dx*dz;
        c11 += dy*dy; c12 += dy*dz; c22 += dz*dz;
    }
    double eigvals[3];
    double eigvecs[3][3];
    jacobiEigen3(c00, c01, c02, c11, c12, c22, eigvals, eigvecs);
    int min_i = 0;
    if (eigvals[1] < eigvals[min_i]) min_i = 1;
    if (eigvals[2] < eigvals[min_i]) min_i = 2;
    const double normal[3] = { eigvecs[0][min_i], eigvecs[1][min_i], eigvecs[2][min_i] };

    double sq_sum = 0.0;
    for (const auto& p : pts) {
        const double d = (double(p[0]) - centroid[0]) * normal[0]
                       + (double(p[1]) - centroid[1]) * normal[1]
                       + (double(p[2]) - centroid[2]) * normal[2];
        sq_sum += d * d;
    }
    const double rms = std::sqrt(sq_sum / double(n));
    const bool planar = bbox_diag > 0.0 && (rms / bbox_diag) < 1e-3;

    if (planar) {
        // In-plane orthonormal basis. Cross with whichever world axis is
        // least parallel to the normal so u doesn't collapse.
        double u[3] = { 0.0, normal[2], -normal[1] };           // normal × X
        double ul2 = u[0]*u[0] + u[1]*u[1] + u[2]*u[2];
        if (ul2 < 1e-6) {
            u[0] = -normal[2]; u[1] = 0.0; u[2] = normal[0];   // normal × Y
            ul2 = u[0]*u[0] + u[1]*u[1] + u[2]*u[2];
        }
        const double ul = std::sqrt(ul2);
        u[0] /= ul; u[1] /= ul; u[2] /= ul;
        const double v[3] = {
            normal[1]*u[2] - normal[2]*u[1],
            normal[2]*u[0] - normal[0]*u[2],
            normal[0]*u[1] - normal[1]*u[0]
        };
        // Project + shoelace.
        std::vector<std::array<double, 2>> uv(n);
        for (size_t i = 0; i < n; ++i) {
            const double dx = double(pts[i][0]) - centroid[0];
            const double dy = double(pts[i][1]) - centroid[1];
            const double dz = double(pts[i][2]) - centroid[2];
            uv[i][0] = dx*u[0] + dy*u[1] + dz*u[2];
            uv[i][1] = dx*v[0] + dy*v[1] + dz*v[2];
        }
        double s = 0.0;
        for (size_t i = 0; i < n; ++i) {
            const auto& a = uv[i];
            const auto& b = uv[(i + 1) % n];
            s += a[0] * b[1] - b[0] * a[1];
        }
        return { 0.5 * std::abs(s), "planar" };
    }

    // Fan from p0 — heuristic for non-planar / star-shaped 3D loops.
    double area = 0.0;
    for (size_t i = 1; i + 1 < n; ++i) area += triangleArea(pts[0], pts[i], pts[i + 1]);
    return { area, "fan-triangulated (non-planar)" };
}

Readout lengthReadout(const std::vector<Vec3>& points, const std::vector<Vec3>& normals) {
    Readout out;
    const size_t n = points.size();
    if (n == 0) { out.lines = { "Length tool: click first point" }; return out; }
    if (n == 1) { out.lines = { "1 point  (click another)" }; return out; }

    if (n == 2) {
        const Vec3& a = points[0];
        const Vec3& b = points[1];
        const double d  = distance(a, b);
        const double dx = std::abs(double(b[0]) - a[0]);
        const double dy = std::abs(double(b[1]) - a[1]);
        const double dz = std::abs(double(b[2]) - a[2]);
        out.segments.push_back(segment(a, b, metres(d)));
        const Vec3 kx = {b[0], a[1], a[2]};
        const Vec3 ky = {b[0], b[1], a[2]};
        if (dx > 1e-6) out.segments.push_back(segment(a,  kx, "ΔX: " + metres(dx), 1.00f, 0.30f, 0.30f));
        if (dy > 1e-6) out.segments.push_back(segment(kx, ky, "ΔY: " + metres(dy), 0.30f, 0.90f, 0.30f));
        if (dz > 1e-6) out.segments.push_back(segment(ky, b,  "ΔZ: " + metres(dz), 0.30f, 0.55f, 1.00f));

        if (normals.size() == 2) {
            const Vec3& na = normals[0];
            const Vec3& nb = normals[1];
            const double dot_nn = double(na[0])*nb[0] + double(na[1])*nb[1] + double(na[2])*nb[2];
            if (std::abs(dot_nn) > 0.95) {
                const float sign = dot_nn >= 0.0 ? 1.0f : -1.0f;
                float n_avg[3] = {
                    0.5f * (na[0] + sign * nb[0]),
                    0.5f * (na[1] + sign * nb[1]),
                    0.5f * (na[2] + sign * nb[2]),
                };
                const float len = std::sqrt(n_avg[0]*n_avg[0] + n_avg[1]*n_avg[1] + n_avg[2]*n_avg[2]);
                if (len > 1e-6f) { n_avg[0] /= len; n_avg[1] /= len; n_avg[2] /= len; }
                const double perp = (double(b[0]) - a[0]) * n_avg[0]
                                  + (double(b[1]) - a[1]) * n_avg[1]
                                  + (double(b[2]) - a[2]) * n_avg[2];
                const double abs_perp = std::abs(perp);
                constexpr double kAxisCollapseTol = 1e-3;
                const bool redundant = std::abs(abs_perp - dx) < kAxisCollapseTol
                                    || std::abs(abs_perp - dy) < kAxisCollapseTol
                                    || std::abs(abs_perp - dz) < kAxisCollapseTol;
                if (abs_perp > 1e-6 && !redundant) {
                    const Vec3 tip = { float(a[0] + perp * n_avg[0]),
                                       float(a[1] + perp * n_avg[1]),
                                       float(a[2] + perp * n_avg[2]) };
                    out.segments.push_back(segment(a, tip, "perp: " + metres(abs_perp),
                                                   1.0f, 1.0f, 1.0f, /*dashed*/ true));
                }
            }
        }
        out.lines = { "Length: " + fixed(d, 4) + " m",
                      "ΔX: " + fixed(dx, 4) + "  ΔY: " + fixed(dy, 4) + "  ΔZ: " + fixed(dz, 4) + " m" };
        return out;
    }

    if (n == 3) {
        const Vec3& a = points[0];
        const Vec3& b = points[1];
        const Vec3& c = points[2];
        chain(out, points, /*close*/ false);
        out.lines = { "Angle at pt 2: " + fixed(angleAt(a, b, c), 2) + "°",
                      "Triangle area: " + fixed(triangleArea(a, b, c), 4) + " m²",
                      "Perimeter: " + fixed(distance(a, b) + distance(b, c) + distance(c, a), 4) + " m" };
        return out;
    }

    chain(out, points, /*close*/ true);
    const PolygonArea poly = polygonArea(points);
    double perimeter = 0.0;
    for (size_t i = 0; i < n; ++i) perimeter += distance(points[i], points[(i + 1) % n]);
    out.lines = { "Polygon (" + std::to_string(n) + " pts, " + poly.method + ")",
                  "Area: " + fixed(poly.area_m2, 4) + " m²",
                  "Perimeter: " + fixed(perimeter, 4) + " m" };
    return out;
}

std::string toJson(const Readout& readout) {
    std::string out = "{\"lines\":[";
    for (size_t i = 0; i < readout.lines.size(); ++i) {
        if (i) out += ',';
        appendJsonString(out, readout.lines[i]);
    }
    out += "],\"segments\":[";
    for (size_t i = 0; i < readout.segments.size(); ++i) {
        const Segment& s = readout.segments[i];
        if (i) out += ',';
        char color[16];
        std::snprintf(color, sizeof(color), "#%02x%02x%02x",
                      int(std::lround(std::clamp(s.color[0], 0.0f, 1.0f) * 255.0f)),
                      int(std::lround(std::clamp(s.color[1], 0.0f, 1.0f) * 255.0f)),
                      int(std::lround(std::clamp(s.color[2], 0.0f, 1.0f) * 255.0f)));
        out += "{\"a\":";
        appendJsonVec3(out, s.a);
        out += ",\"b\":";
        appendJsonVec3(out, s.b);
        out += ",\"color\":\"";
        out += color;
        out += "\",\"dashed\":";
        out += s.dashed ? "true" : "false";
        out += ",\"label\":";
        appendJsonString(out, s.label);
        out += '}';
    }
    out += "]}";
    return out;
}

}  // namespace measure
