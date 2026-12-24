#include "manifold_kernel.h"

#include "../../../ifcparse/logger.h"

#include <Eigen/Dense>
#include <manifold/polygon.h>

#include <algorithm>
#include <array>
#include <cmath>
#include <iomanip>
#include <limits>
#include <optional>
#include <sstream>
#include <unordered_map>

using namespace ifcopenshell::geom;
using namespace ifcopenshell::geom::kernels;

namespace {
	using mesh_type = manifold::MeshGL64;
	using part = ifcopenshell::geom::manifold_part;

	// Call this after collecting every operand of a boolean operation. Manifold
	// 3.2.1 corrupts memory when its disjoint-composition path receives mixed
	// property counts, so normalise them before evaluating the operation.
	template <typename Vec>
	bool unify_parameter_count(const Vec& operands, Vec& unified, ifcopenshell::logger& logger) {
		if (operands.size() < 2) {
			return false;
		}
		std::size_t min_num_prop = operands.front().NumProp();
		std::size_t max_num_prop = min_num_prop;
		for (const auto& operand : operands) {
			const std::size_t num_prop = operand.NumProp();
			min_num_prop = std::min(min_num_prop, num_prop);
			max_num_prop = std::max(max_num_prop, num_prop);
		}
		if (min_num_prop == max_num_prop) {
			return false;
		}
		logger.notice(
			"Manifold kernel: boolean operands have mixed property counts; normalizing to " +
			std::to_string(min_num_prop));
		unified = operands;
		for (auto& operand : unified) {
			if (operand.NumProp() != min_num_prop) {
				operand = operand.SetProperties(
					static_cast<int>(min_num_prop),
					[min_num_prop](double* new_properties, manifold::vec3, const double* old_properties) {
						std::copy(old_properties, old_properties + min_num_prop, new_properties);
					});
			}
		}
		return true;
	}

	std::string manifold_error_string(manifold::Manifold::Error error) {
		switch (error) {
		case manifold::Manifold::Error::NoError:
			return "no error";
		case manifold::Manifold::Error::NonFiniteVertex:
			return "non-finite vertex";
		case manifold::Manifold::Error::NotManifold:
			return "not manifold";
		case manifold::Manifold::Error::VertexOutOfBounds:
			return "vertex out of bounds";
		case manifold::Manifold::Error::PropertiesWrongLength:
			return "properties wrong length";
		case manifold::Manifold::Error::MissingPositionProperties:
			return "missing position properties";
		case manifold::Manifold::Error::MergeVectorsDifferentLengths:
			return "merge vectors different lengths";
		case manifold::Manifold::Error::MergeIndexOutOfBounds:
			return "merge index out of bounds";
		case manifold::Manifold::Error::TransformWrongLength:
			return "transform wrong length";
		case manifold::Manifold::Error::RunIndexWrongLength:
			return "run index wrong length";
		case manifold::Manifold::Error::FaceIDWrongLength:
			return "face id wrong length";
		case manifold::Manifold::Error::InvalidConstruction:
			return "invalid construction";
		case manifold::Manifold::Error::ResultTooLarge:
			return "result too large";
		}
		return "unknown error";
	}

	struct vertex_key {
		long long x;
		long long y;
		long long z;

		bool operator==(const vertex_key& other) const {
			return x == other.x && y == other.y && z == other.z;
		}
	};

	struct vertex_key_hash {
		size_t operator()(const vertex_key& key) const {
			auto h = std::hash<long long>()(key.x);
			h ^= std::hash<long long>()(key.y) + 0x9e3779b97f4a7c15ull + (h << 6) + (h >> 2);
			h ^= std::hash<long long>()(key.z) + 0x9e3779b97f4a7c15ull + (h << 6) + (h >> 2);
			return h;
		}
	};

	struct mesh_builder {
		double precision;
        double dilation = 0.;
		std::vector<Eigen::Vector3d> vertices;
		std::unordered_map<vertex_key, uint64_t, vertex_key_hash> vertex_map;
		std::vector<uint64_t> tri_verts;
		std::vector<uint64_t> face_ids;
		// Triangles left out because two of their vertices are the same vertex.
		size_t dropped_triangles = 0;
		// Triangles thinner than the precision. A kernel that merges vertices
		// within the precision removes such a triangle.
		size_t sliver_triangles = 0;

		explicit mesh_builder(double p) : precision(p > 0. ? p : 1.e-9) {}

		vertex_key key(const Eigen::Vector3d& p) const {
			return {
				(long long)std::llround(p(0) / precision),
				(long long)std::llround(p(1) / precision),
				(long long)std::llround(p(2) / precision)
			};
		}

		uint64_t add_vertex(const Eigen::Vector3d& p) {
			auto entry = vertex_map.find(key(p));
			if (entry != vertex_map.end()) {
				return entry->second;
			}
			auto idx = (uint64_t)vertices.size();
			vertices.push_back(p);
			vertex_map.insert({ key(p), idx });
			return idx;
		}

		bool is_sliver(uint64_t a, uint64_t b, uint64_t c) const {
			const Eigen::Vector3d ab = vertices[b] - vertices[a];
			const Eigen::Vector3d ac = vertices[c] - vertices[a];
			const Eigen::Vector3d bc = vertices[c] - vertices[b];
			const double longest = std::sqrt((std::max)({ ab.squaredNorm(), ac.squaredNorm(), bc.squaredNorm() }));
			// twice the area over the longest edge is the height on that edge
			return ab.cross(ac).norm() < precision * longest;
		}

		void add_triangle(uint64_t a, uint64_t b, uint64_t c, uint64_t face_id) {
			if (a == b || b == c || c == a) {
				++dropped_triangles;
				return;
			}
			if (is_sliver(a, b, c)) {
				++sliver_triangles;
			}
			tri_verts.push_back(a);
			tri_verts.push_back(b);
			tri_verts.push_back(c);
			face_ids.push_back(face_id);
		}

		mesh_type build() const {
			mesh_type mesh;
			mesh.numProp = 3;

			// Each vertex moves so that all faces around it move outwards by the
			// dilation: the least squares solution of n . d = dilation for the
			// normals n of these faces. The direction of the mean normal is not
			// enough: at a sharp edge it moves the smaller face inwards, and a film
			// of the host then stays across the opening. The damping limits the
			// movement at very sharp edges.
			std::vector<Eigen::Vector3d> movements(vertices.size(), Eigen::Vector3d::Zero());
			if (dilation != 0.) {
				std::vector<Eigen::Matrix3d> products(vertices.size(), Eigen::Matrix3d::Identity() * 1.e-3);
				for (size_t i = 0; i < tri_verts.size(); i += 3) {
					if (is_sliver(tri_verts[i], tri_verts[i + 1], tri_verts[i + 2])) {
						continue; // its normal is noise
					}
					const auto& a = vertices[tri_verts[i]];
					const Eigen::Vector3d normal = (vertices[tri_verts[i + 1]] - a).cross(vertices[tri_verts[i + 2]] - a).normalized();
					for (size_t j = 0; j < 3; ++j) {
						products[tri_verts[i + j]] += normal * normal.transpose();
						movements[tri_verts[i + j]] += normal * dilation;
					}
				}
				for (size_t i = 0; i < vertices.size(); ++i) {
					movements[i] = products[i].ldlt().solve(movements[i]).eval();
				}
			}

			mesh.vertProperties.reserve(vertices.size() * 3);

			for (size_t i = 0; i < vertices.size(); ++i) {
				const Eigen::Vector3d moved = vertices[i] + movements[i];
				mesh.vertProperties.push_back(moved(0));
				mesh.vertProperties.push_back(moved(1));
				mesh.vertProperties.push_back(moved(2));
			}

			mesh.triVerts = tri_verts;
			mesh.faceID = face_ids;
			mesh.tolerance = precision;
			return mesh;
		}
	};

	struct loop_point {
		Eigen::Vector3d xyz;
		manifold::vec2 uv;
	};

	using loop_polygon = std::vector<loop_point>;

	struct edge_key {
		uint64_t a;
		uint64_t b;

		bool operator==(const edge_key& other) const {
			return a == other.a && b == other.b;
		}
	};

	struct edge_key_hash {
		size_t operator()(const edge_key& key) const {
			auto h = std::hash<uint64_t>()(key.a);
			h ^= std::hash<uint64_t>()(key.b) + 0x9e3779b97f4a7c15ull + (h << 6) + (h >> 2);
			return h;
		}
	};

	struct face_key {
		uint64_t a;
		uint64_t b;
		uint64_t c;

		bool operator==(const face_key& other) const {
			return a == other.a && b == other.b && c == other.c;
		}
	};

	struct face_key_hash {
		size_t operator()(const face_key& key) const {
			auto h = std::hash<uint64_t>()(key.a);
			h ^= std::hash<uint64_t>()(key.b) + 0x9e3779b97f4a7c15ull + (h << 6) + (h >> 2);
			h ^= std::hash<uint64_t>()(key.c) + 0x9e3779b97f4a7c15ull + (h << 6) + (h >> 2);
			return h;
		}
	};

	struct edge_use_count {
		size_t forward = 0;
		size_t reverse = 0;
	};

	struct mesh_diagnostics {
		size_t vertices = 0;
		size_t triangles = 0;
		size_t unique_edges = 0;
		size_t invalid_indices = 0;
		size_t nonfinite_vertices = 0;
		size_t degenerate_triangles = 0;
		size_t zero_area_triangles = 0;
		size_t duplicate_faces = 0;
		size_t boundary_edges = 0;
		size_t nonmanifold_edges = 0;
		size_t orientation_conflicts = 0;
		long long euler_characteristic = 0;
		bool has_bounds = false;
		Eigen::Vector3d bounds_min = Eigen::Vector3d::Zero();
		Eigen::Vector3d bounds_max = Eigen::Vector3d::Zero();
		double min_edge = std::numeric_limits<double>::infinity();
		double max_edge = 0.;
		double min_area = std::numeric_limits<double>::infinity();
		double max_area = 0.;
	};

	struct shell_diagnostics {
		size_t faces = 0;
		size_t loops = 0;
		size_t edges = 0;
		size_t faces_with_inner_loops = 0;
		size_t max_loops_per_face = 0;
		size_t non_planar_faces = 0;
		size_t non_polygonal_edges = 0;
		size_t implicit_vertices = 0;
	};

	std::optional<Eigen::Vector3d> explicit_point(const taxonomy::edge::ptr& edge) {
		if (edge->start.index() != 1) {
			return std::nullopt;
		}
		return std::get<taxonomy::point3::ptr>(edge->start)->ccomponents();
	}

	taxonomy::item::ptr effective_curve_basis(const taxonomy::edge::ptr& edge) {
		auto basis = edge ? edge->basis : nullptr;
		while (basis && basis->kind() == taxonomy::EDGE) {
			auto nested = taxonomy::dcast<taxonomy::edge>(basis);
			if (!nested || nested == edge) {
				break;
			}
			basis = nested->basis;
		}
		return basis;
	}

	bool basis_from_points(const std::vector<Eigen::Vector3d>& points, Eigen::Vector3d& origin, Eigen::Vector3d& x, Eigen::Vector3d& y) {
		if (points.size() < 3) {
			return false;
		}
		Eigen::Vector3d normal = Eigen::Vector3d::Zero();
		for (size_t i = 0; i < points.size(); ++i) {
			const auto& a = points[i];
			const auto& b = points[(i + 1) % points.size()];
			normal(0) += (a(1) - b(1)) * (a(2) + b(2));
			normal(1) += (a(2) - b(2)) * (a(0) + b(0));
			normal(2) += (a(0) - b(0)) * (a(1) + b(1));
		}
		if (normal.norm() < 1.e-12) {
			return false;
		}
		origin = points.front();
		x = points[1] - points.front();
		x -= normal.normalized() * x.dot(normal.normalized());
		if (x.norm() < 1.e-12) {
			return false;
		}
		x.normalize();
		y = normal.normalized().cross(x).normalized();
		return true;
	}

	bool edge_supported(const taxonomy::edge::ptr& edge) {
		return edge && (!edge->basis || edge->basis->kind() == taxonomy::LINE) && edge->start.index() == 1;
	}

	bool extrusion_edge_supported(const taxonomy::edge::ptr& edge) {
		if (!edge) {
			return false;
		}
		if (!edge->basis) {
			return edge->start.index() == 1 && edge->end.index() == 1;
		}
		auto basis = effective_curve_basis(edge);
		if (!basis) {
			return false;
		}
		if (basis->kind() != taxonomy::LINE && basis->kind() != taxonomy::CIRCLE && basis->kind() != taxonomy::ELLIPSE) {
			return false;
		}
		const bool full_curve = edge->start.index() == 0 && edge->end.index() == 0 && (basis->kind() == taxonomy::CIRCLE || basis->kind() == taxonomy::ELLIPSE);
		if (full_curve) {
			return true;
		}
		return edge->start.index() != 0 && edge->end.index() != 0;
	}

	bool loop_supported(const taxonomy::loop::ptr& loop) {
		if (!loop || loop->children.size() < 3 || !loop->is_polyhedron()) {
			return false;
		}
		for (const auto& edge : loop->children) {
			if (!edge_supported(edge)) {
				return false;
			}
		}
		return true;
	}

	bool face_supported(const taxonomy::face::ptr& face) {
		if (!face || face->children.empty()) {
			return false;
		}
		if (face->basis && face->basis->kind() != taxonomy::PLANE) {
			return false;
		}
		for (const auto& loop : face->children) {
			if (!loop_supported(loop)) {
				return false;
			}
		}
		return true;
	}

	bool extrusion_face_supported(const taxonomy::face::ptr& face) {
		if (!face || face->children.empty()) {
			return false;
		}
		if (face->basis && face->basis->kind() != taxonomy::PLANE) {
			return false;
		}
		for (const auto& loop : face->children) {
			if (!loop || loop->children.empty()) {
				return false;
			}
			for (const auto& edge : loop->children) {
				if (!extrusion_edge_supported(edge)) {
					return false;
				}
			}
		}
		return true;
	}

	bool append_extrusion_loop_points(const taxonomy::loop::ptr& loop, const settings& polygon_settings, double precision, std::vector<Eigen::Vector3d>& points);
	bool loop_polygon_from_points(const std::vector<Eigen::Vector3d>& points, const Eigen::Vector3d& origin, const Eigen::Vector3d& x, const Eigen::Vector3d& y, double precision, loop_polygon& polygon);
	double signed_area(const loop_polygon& polygon);

	bool extrusion_face_polygons(const taxonomy::face::ptr& face, const settings& polygon_settings, double precision, Eigen::Vector3d& origin, Eigen::Vector3d& x, Eigen::Vector3d& y, std::vector<loop_polygon>& polygons, size_t& outer_index) {
		polygons.clear();
		outer_index = 0;
		if (!extrusion_face_supported(face)) {
			return false;
		}
		std::vector<Eigen::Vector3d> basis_points;
		double basis_area = 0.;
		std::vector<std::vector<Eigen::Vector3d>> loops;
		loops.reserve(face->children.size());
		for (const auto& loop : face->children) {
			std::vector<Eigen::Vector3d> points;
			if (!append_extrusion_loop_points(loop, polygon_settings, precision, points)) {
				return false;
			}
			Eigen::Vector3d loop_origin;
			Eigen::Vector3d loop_x;
			Eigen::Vector3d loop_y;
			if (!basis_from_points(points, loop_origin, loop_x, loop_y)) {
				return false;
			}
			loop_polygon polygon;
			if (!loop_polygon_from_points(points, loop_origin, loop_x, loop_y, precision, polygon)) {
				return false;
			}
			const auto area = std::fabs(signed_area(polygon));
			if (area > basis_area) {
				basis_area = area;
				basis_points = points;
			}
			loops.push_back(std::move(points));
		}
		if (!basis_from_points(basis_points, origin, x, y)) {
			return false;
		}
		double outer_area = 0.;
		polygons.reserve(loops.size());
		for (const auto& points : loops) {
			loop_polygon polygon;
			if (!loop_polygon_from_points(points, origin, x, y, precision, polygon)) {
				return false;
			}
			const auto area = signed_area(polygon);
			if (std::fabs(area) > std::fabs(outer_area)) {
				outer_area = area;
				outer_index = polygons.size();
			}
			polygons.push_back(std::move(polygon));
		}
		if (polygons.empty() || std::fabs(outer_area) <= precision * precision) {
			return false;
		}
		return true;
	}

	bool shell_supported(const taxonomy::shell::ptr& shell) {
		if (!shell || shell->children.empty()) {
			return false;
		}
		for (const auto& face : shell->children) {
			if (!face_supported(face)) {
				return false;
			}
		}
		return true;
	}

	bool face_basis(const taxonomy::face::ptr& face, Eigen::Vector3d& origin, Eigen::Vector3d& x, Eigen::Vector3d& y) {
		double best_score = -1.;
		std::vector<Eigen::Vector3d> best_points;
		for (const auto& loop : face->children) {
			std::vector<Eigen::Vector3d> points;
			points.reserve(loop->children.size());
			for (const auto& edge : loop->children) {
				auto point = explicit_point(edge);
				if (!point) {
					return false;
				}
				if (!points.empty()) {
					const auto d = points.back() - *point;
					if (d.squaredNorm() <= 1.e-24) {
						continue;
					}
				}
				points.push_back(*point);
			}
			if (points.size() > 1) {
				const auto d = points.front() - points.back();
				if (d.squaredNorm() <= 1.e-24) {
					points.pop_back();
				}
			}
			if (points.size() < 3) {
				continue;
			}
			Eigen::Vector3d normal = Eigen::Vector3d::Zero();
			for (size_t i = 0; i < points.size(); ++i) {
				const auto& a = points[i];
				const auto& b = points[(i + 1) % points.size()];
				normal(0) += (a(1) - b(1)) * (a(2) + b(2));
				normal(1) += (a(2) - b(2)) * (a(0) + b(0));
				normal(2) += (a(0) - b(0)) * (a(1) + b(1));
			}
			const auto score = normal.squaredNorm();
			if (score <= 1.e-24 || score <= best_score) {
				continue;
			}
			best_score = score;
			best_points = std::move(points);
		}
		return basis_from_points(best_points, origin, x, y);
	}

	double signed_area(const manifold::SimplePolygonIdx& polygon) {
		double area = 0.;
		for (size_t i = 0; i < polygon.size(); ++i) {
			const auto& a = polygon[i].pos;
			const auto& b = polygon[(i + 1) % polygon.size()].pos;
			area += a[0] * b[1] - b[0] * a[1];
		}
		return 0.5 * area;
	}

	Eigen::Vector3d mesh_vertex(const mesh_type& mesh, size_t index) {
		return Eigen::Vector3d(
			mesh.vertProperties[index * mesh.numProp + 0],
			mesh.vertProperties[index * mesh.numProp + 1],
			mesh.vertProperties[index * mesh.numProp + 2]);
	}

	std::string format_number(double value) {
		std::ostringstream ss;
		ss << std::setprecision(std::numeric_limits<double>::max_digits10) << value;
		return ss.str();
	}

	std::string format_vector(const Eigen::Vector3d& value) {
		return "(" + format_number(value(0)) + ", " + format_number(value(1)) + ", " + format_number(value(2)) + ")";
	}

	mesh_diagnostics diagnose_mesh(const mesh_type& mesh, double precision) {
		mesh_diagnostics diagnostics;
		diagnostics.vertices = mesh.NumVert();
		diagnostics.triangles = mesh.NumTri();
		std::unordered_map<edge_key, edge_use_count, edge_key_hash> edge_use_count;
		std::unordered_map<face_key, size_t, face_key_hash> face_use_count;
		for (size_t i = 0; i < diagnostics.vertices; ++i) {
			auto p = mesh_vertex(mesh, i);
			if (!std::isfinite(p(0)) || !std::isfinite(p(1)) || !std::isfinite(p(2))) {
				diagnostics.nonfinite_vertices++;
				continue;
			}
			if (!diagnostics.has_bounds) {
				diagnostics.has_bounds = true;
				diagnostics.bounds_min = p;
				diagnostics.bounds_max = p;
			} else {
				diagnostics.bounds_min = diagnostics.bounds_min.cwiseMin(p);
				diagnostics.bounds_max = diagnostics.bounds_max.cwiseMax(p);
			}
		}
		for (size_t i = 0; i < diagnostics.triangles; ++i) {
			auto a = mesh.triVerts[i * 3 + 0];
			auto b = mesh.triVerts[i * 3 + 1];
			auto c = mesh.triVerts[i * 3 + 2];
			if (a >= diagnostics.vertices || b >= diagnostics.vertices || c >= diagnostics.vertices) {
				diagnostics.invalid_indices++;
				continue;
			}
			auto pa = mesh_vertex(mesh, (size_t)a);
			auto pb = mesh_vertex(mesh, (size_t)b);
			auto pc = mesh_vertex(mesh, (size_t)c);
			const auto ab = (pb - pa).norm();
			const auto bc = (pc - pb).norm();
			const auto ca = (pa - pc).norm();
			if (std::isfinite(ab) && ab > 0.) {
				diagnostics.min_edge = std::min(diagnostics.min_edge, ab);
				diagnostics.max_edge = std::max(diagnostics.max_edge, ab);
			}
			if (std::isfinite(bc) && bc > 0.) {
				diagnostics.min_edge = std::min(diagnostics.min_edge, bc);
				diagnostics.max_edge = std::max(diagnostics.max_edge, bc);
			}
			if (std::isfinite(ca) && ca > 0.) {
				diagnostics.min_edge = std::min(diagnostics.min_edge, ca);
				diagnostics.max_edge = std::max(diagnostics.max_edge, ca);
			}
			if (a == b || b == c || c == a) {
				diagnostics.degenerate_triangles++;
				continue;
			}
			const auto area = 0.5 * ((pb - pa).cross(pc - pa)).norm();
			if (std::isfinite(area)) {
				diagnostics.min_area = std::min(diagnostics.min_area, area);
				diagnostics.max_area = std::max(diagnostics.max_area, area);
				if (area <= precision * precision) {
					diagnostics.zero_area_triangles++;
				}
			}
			std::array<uint64_t, 3> face = { a, b, c };
			std::sort(face.begin(), face.end());
			const face_key face_key{ face[0], face[1], face[2] };
			auto face_it = face_use_count.find(face_key);
			if (face_it == face_use_count.end()) {
				face_use_count.insert({ face_key, 1 });
			} else {
				face_it->second++;
				diagnostics.duplicate_faces++;
			}
			std::array<edge_key, 3> edges = {
				edge_key{ std::min(a, b), std::max(a, b) },
				edge_key{ std::min(b, c), std::max(b, c) },
				edge_key{ std::min(c, a), std::max(c, a) }
			};
			std::array<bool, 3> forward = {
				a < b,
				b < c,
				c < a
			};
			for (const auto& edge : edges) {
				if (edge.a == edge.b) {
					continue;
				}
			}
			for (size_t j = 0; j < edges.size(); ++j) {
				const auto& edge = edges[j];
				auto& use = edge_use_count[edge];
				if (forward[j]) {
					use.forward++;
				} else {
					use.reverse++;
				}
			}
		}
		for (const auto& entry : edge_use_count) {
			const auto total = entry.second.forward + entry.second.reverse;
			if (total == 1) {
				diagnostics.boundary_edges++;
			} else if (total > 2) {
				diagnostics.nonmanifold_edges++;
			} else if (entry.second.forward != 1 || entry.second.reverse != 1) {
				diagnostics.orientation_conflicts++;
			}
		}
		diagnostics.unique_edges = edge_use_count.size();
		diagnostics.euler_characteristic = (long long)diagnostics.vertices - (long long)diagnostics.unique_edges + (long long)diagnostics.triangles;
		return diagnostics;
	}

	shell_diagnostics diagnose_shell(const taxonomy::shell::ptr& shell) {
		shell_diagnostics diagnostics;
		diagnostics.faces = shell->children.size();
		for (const auto& face : shell->children) {
			diagnostics.max_loops_per_face = std::max(diagnostics.max_loops_per_face, face->children.size());
			if (face->children.size() > 1) {
				diagnostics.faces_with_inner_loops++;
			}
			diagnostics.loops += face->children.size();
			if (face->basis && face->basis->kind() != taxonomy::PLANE) {
				diagnostics.non_planar_faces++;
			}
			for (const auto& loop : face->children) {
				diagnostics.edges += loop->children.size();
				for (const auto& edge : loop->children) {
					if (edge->basis && edge->basis->kind() != taxonomy::LINE) {
						diagnostics.non_polygonal_edges++;
					}
					if (edge->start.index() != 1) {
						diagnostics.implicit_vertices++;
					}
				}
			}
		}
		return diagnostics;
	}

	std::string mesh_diagnostics_string(const mesh_diagnostics& diagnostics) {
		std::ostringstream ss;
		ss << "verts=" << diagnostics.vertices
			<< " tris=" << diagnostics.triangles
			<< " unique_edges=" << diagnostics.unique_edges
			<< " euler=" << diagnostics.euler_characteristic
			<< " invalid_idx=" << diagnostics.invalid_indices
			<< " nonfinite_verts=" << diagnostics.nonfinite_vertices
			<< " degenerate_tris=" << diagnostics.degenerate_triangles
			<< " zero_area_tris=" << diagnostics.zero_area_triangles
			<< " duplicate_faces=" << diagnostics.duplicate_faces
			<< " boundary_edges=" << diagnostics.boundary_edges
			<< " nonmanifold_edges=" << diagnostics.nonmanifold_edges
			<< " orientation_conflicts=" << diagnostics.orientation_conflicts;
		if (diagnostics.has_bounds) {
			ss << " bbox_min=" << format_vector(diagnostics.bounds_min)
				<< " bbox_max=" << format_vector(diagnostics.bounds_max);
		}
		if (std::isfinite(diagnostics.min_edge)) {
			ss << " min_edge=" << format_number(diagnostics.min_edge);
		}
		if (diagnostics.max_edge > 0.) {
			ss << " max_edge=" << format_number(diagnostics.max_edge);
		}
		if (std::isfinite(diagnostics.min_area)) {
			ss << " min_area=" << format_number(diagnostics.min_area);
		}
		if (diagnostics.max_area > 0.) {
			ss << " max_area=" << format_number(diagnostics.max_area);
		}
		return ss.str();
	}

	std::string shell_diagnostics_string(const shell_diagnostics& diagnostics) {
		std::ostringstream ss;
		ss << "faces=" << diagnostics.faces
			<< " loops=" << diagnostics.loops
			<< " edges=" << diagnostics.edges
			<< " faces_with_inner_loops=" << diagnostics.faces_with_inner_loops
			<< " max_loops_per_face=" << diagnostics.max_loops_per_face
			<< " non_planar_faces=" << diagnostics.non_planar_faces
			<< " non_polygonal_edges=" << diagnostics.non_polygonal_edges
			<< " implicit_vertices=" << diagnostics.implicit_vertices;
		return ss.str();
	}

	std::string matrix_diagnostics_string(const taxonomy::matrix4::ptr& place) {
		const auto& m = place->ccomponents();
		const auto linear = m.block<3, 3>(0, 0);
		const auto c0 = linear.col(0);
		const auto c1 = linear.col(1);
		const auto c2 = linear.col(2);
		std::ostringstream ss;
		ss << "det=" << format_number(linear.determinant())
			<< " scale=(" << format_number(c0.norm()) << ", " << format_number(c1.norm()) << ", " << format_number(c2.norm()) << ")"
			<< " dot=(" << format_number(c0.dot(c1)) << ", " << format_number(c0.dot(c2)) << ", " << format_number(c1.dot(c2)) << ")"
			<< " translation=" << format_vector(m.col(3).head<3>());
		return ss.str();
	}

	std::string solid_shell_failure_diagnosis(const part& part, const mesh_diagnostics& before, const mesh_diagnostics& after, manifold::Manifold::Error before_status, manifold::Manifold::Error after_status) {
		const bool before_problematic =
			!part.solid ||
			before_status != manifold::Manifold::Error::NoError ||
			before.invalid_indices != 0 ||
			before.nonfinite_vertices != 0 ||
			before.degenerate_triangles != 0 ||
			before.zero_area_triangles != 0 ||
			before.boundary_edges != 0 ||
			before.nonmanifold_edges != 0;
		const bool after_problematic =
			after_status != manifold::Manifold::Error::NoError ||
			after.invalid_indices != 0 ||
			after.nonfinite_vertices != 0 ||
			after.degenerate_triangles != 0 ||
			after.zero_area_triangles != 0 ||
			after.boundary_edges != 0 ||
			after.nonmanifold_edges != 0;
		if (before_problematic) {
			return "shell is already problematic before transform";
		}
		if (after_problematic) {
			return "shell is valid before transform, failure is likely introduced by transform or precision collapse";
		}
		return "shell looks clean before and after mesh inspection, issue may be in manifold validation details";
	}

	void log_solid_shell_transform_failure(ifcopenshell::logger& logger, const taxonomy::shell::ptr& shell, const part& before_part, const mesh_type& after_mesh, const taxonomy::matrix4::ptr& place, double precision, manifold::Manifold::Error before_status, manifold::Manifold::Error after_status) {
		const auto shell_info = diagnose_shell(shell);
		const auto before = diagnose_mesh(before_part.mesh(), precision);
		const auto after = diagnose_mesh(after_mesh, precision);
		logger.warning(
			"Manifold kernel: solid shell manifold validation failed; before_transform=" +
			std::string(before_part.solid ? "solid" : "mesh-only") +
			" (" + manifold_error_string(before_status) + "), after_transform=(" + manifold_error_string(after_status) + ")",
			shell->instance);
		logger.warning("Manifold kernel: solid shell diagnosis: " + solid_shell_failure_diagnosis(before_part, before, after, before_status, after_status), shell->instance);
		logger.warning("Manifold kernel: solid shell input: " + shell_diagnostics_string(shell_info), shell->instance);
		logger.warning("Manifold kernel: solid shell mesh before transform: " + mesh_diagnostics_string(before), shell->instance);
		logger.warning("Manifold kernel: solid shell transform: " + matrix_diagnostics_string(place), shell->instance);
		logger.warning("Manifold kernel: solid shell mesh after transform: " + mesh_diagnostics_string(after), shell->instance);
	}

	double signed_area(const manifold::SimplePolygon& polygon) {
		double area = 0.;
		for (size_t i = 0; i < polygon.size(); ++i) {
			const auto& a = polygon[i];
			const auto& b = polygon[(i + 1) % polygon.size()];
			area += a[0] * b[1] - b[0] * a[1];
		}
		return 0.5 * area;
	}

	double signed_area(const loop_polygon& polygon) {
		double area = 0.;
		for (size_t i = 0; i < polygon.size(); ++i) {
			const auto& a = polygon[i].uv;
			const auto& b = polygon[(i + 1) % polygon.size()].uv;
			area += a[0] * b[1] - b[0] * a[1];
		}
		return 0.5 * area;
	}

	void extend_points(std::vector<Eigen::Vector3d>& points, const std::vector<taxonomy::point3>& edge_points, double precision) {
		if (edge_points.empty()) {
			return;
		}
		const auto merge_tolerance = std::max(precision, 1.e-5);
		size_t offset = 0;
		if (!points.empty() && (points.back() - edge_points.front().ccomponents()).norm() < merge_tolerance) {
			offset = 1;
		}
		for (size_t i = offset; i < edge_points.size(); ++i) {
			const auto point = edge_points[i].ccomponents();
			if (!points.empty() && (points.back() - point).norm() < merge_tolerance) {
				continue;
			}
			points.push_back(point);
		}
	}

	bool append_extrusion_edge_points(const taxonomy::edge::ptr& edge, const settings& polygon_settings, double precision, std::vector<Eigen::Vector3d>& points) {
		if (!edge) {
			return false;
		}
		const auto edge_points = edge->to_polygon(polygon_settings);
		extend_points(points, edge_points, precision);
		return true;
	}

	bool append_extrusion_loop_points(const taxonomy::loop::ptr& loop, const settings& polygon_settings, double precision, std::vector<Eigen::Vector3d>& points) {
		points.clear();
		if (!loop || loop->children.empty()) {
			return false;
		}
		for (const auto& edge : loop->children) {
			if (!append_extrusion_edge_points(edge, polygon_settings, precision, points)) {
				return false;
			}
		}
		if (points.size() > 1) {
			const auto merge_tolerance = std::max(precision, 1.e-5);
			if ((points.front() - points.back()).norm() < merge_tolerance) {
				points.pop_back();
			}
		}
		return points.size() >= 3;
	}

	bool loop_polygon_from_points(const std::vector<Eigen::Vector3d>& points, const Eigen::Vector3d& origin, const Eigen::Vector3d& x, const Eigen::Vector3d& y, double precision, loop_polygon& polygon) {
		polygon.clear();
		polygon.reserve(points.size());
		for (const auto& point : points) {
			if (!polygon.empty()) {
				const auto d = polygon.back().xyz - point;
				if (d.squaredNorm() <= precision * precision) {
					continue;
				}
			}
			auto v = point - origin;
			polygon.push_back({ point, manifold::vec2(v.dot(x), v.dot(y)) });
		}
		if (polygon.size() > 1) {
			const auto d = polygon.front().xyz - polygon.back().xyz;
			if (d.squaredNorm() <= precision * precision) {
				polygon.pop_back();
			}
		}
		return polygon.size() >= 3;
	}

	bool append_simple_loop(const taxonomy::loop::ptr& loop, const Eigen::Vector3d& origin, const Eigen::Vector3d& x, const Eigen::Vector3d& y, double precision, loop_polygon& polygon) {
		polygon.clear();
		polygon.reserve(loop->children.size());
		for (const auto& edge : loop->children) {
			if (edge->basis && edge->basis->kind() != taxonomy::LINE) {
				return false;
			}
			auto point = explicit_point(edge);
			if (!point) {
				return false;
			}
			if (!polygon.empty()) {
				const auto d = polygon.back().xyz - *point;
				if (d.squaredNorm() <= precision * precision) {
					continue;
				}
			}
			auto v = *point - origin;
			polygon.push_back({ *point, manifold::vec2(v.dot(x), v.dot(y)) });
		}
		if (polygon.size() > 1) {
			const auto d = polygon.front().xyz - polygon.back().xyz;
			if (d.squaredNorm() <= precision * precision) {
				polygon.pop_back();
			}
		}
		if (polygon.size() < 3) {
			return false;
		}
		return true;
	}

	void reverse_loop(loop_polygon& polygon) {
		std::reverse(polygon.begin(), polygon.end());
	}

	void append_loop(const loop_polygon& loop_polygon, mesh_builder& builder, manifold::PolygonsIdx& polygons) {
		manifold::SimplePolygonIdx polygon;
		polygon.reserve(loop_polygon.size());
		for (const auto& point : loop_polygon) {
			manifold::PolyVert poly_vert;
			poly_vert.pos = point.uv;
			poly_vert.idx = (int)builder.add_vertex(point.xyz);
			polygon.push_back(poly_vert);
		}
		polygons.push_back(std::move(polygon));
	}

	bool append_face(const taxonomy::face::ptr& face, mesh_builder& builder, uint64_t face_id, std::string& failure, bool& degenerate) {
		degenerate = false;
		if (!face || (face->basis && face->basis->kind() != taxonomy::PLANE)) {
			failure = "unsupported face: requires planar bounds with line edges and explicit vertices";
			return false;
		}
		for (const auto& loop : face->children) {
			if (!loop || !loop->is_polyhedron() ||
				!std::all_of(loop->children.begin(), loop->children.end(), edge_supported)) {
				failure = "unsupported face boundary: requires line edges and explicit vertices";
				return false;
			}
		}
		if (face->children.empty() || std::any_of(face->children.begin(), face->children.end(),
			[](const taxonomy::loop::ptr& loop) { return loop->children.size() < 3; })) {
			failure = "face has no boundary or a boundary with fewer than three vertices";
			degenerate = true;
			return false;
		}
		Eigen::Vector3d origin;
		Eigen::Vector3d x;
		Eigen::Vector3d y;
		if (!face_basis(face, origin, x, y)) {
			degenerate = true;
			failure = "cannot construct face plane: no boundary with three distinct vertices and a nonzero normal";
			for (size_t i = 0; i < face->children.size(); ++i) {
				const auto& edges = face->children[i]->children;
				failure += "; boundary " + std::to_string(i + 1) + " vertices=" + std::to_string(edges.size()) + " coordinates=";
				for (size_t j = 0; j < std::min<size_t>(edges.size(), 8); ++j) {
					auto point = explicit_point(edges[j]);
					failure += (j ? ", " : "") + (point ? format_vector(*point) : "implicit");
				}
				if (edges.size() > 8) {
					failure += ", ...";
				}
			}
			return false;
		}
		std::vector<loop_polygon> loops;
		loops.reserve(face->children.size());
		size_t outer_index = 0;
		double outer_area = 0.;
		manifold::PolygonsIdx polygons;
		polygons.reserve(face->children.size());
		for (const auto& loop : face->children) {
			loop_polygon loop_polygon;
			if (!append_simple_loop(loop, origin, x, y, builder.precision, loop_polygon)) {
				degenerate = true;
				failure = "boundary " + std::to_string(loops.size() + 1) +
					" has fewer than three vertices after merging consecutive vertices within precision=" + format_number(builder.precision);
				return false;
			}
			const auto area = signed_area(loop_polygon);
			if (std::abs(area) > std::abs(outer_area)) {
				outer_area = area;
				outer_index = loops.size();
			}
			loops.push_back(std::move(loop_polygon));
		}
		if (loops.empty() || std::abs(outer_area) < 1.e-12) {
			degenerate = true;
			failure = "face has no usable boundary: largest projected boundary area=" + format_number(outer_area) + " (minimum absolute area=1e-12)";
			return false;
		}
		for (size_t i = 0; i < loops.size(); ++i) {
			if (i != outer_index && signed_area(loops[i]) * outer_area > 0.) {
				reverse_loop(loops[i]);
			}
			append_loop(loops[i], builder, polygons);
		}
		decltype(manifold::TriangulateIdx(polygons, builder.precision, true)) triangles;
		try {
			triangles = manifold::TriangulateIdx(polygons, builder.precision, true);
		} catch (const std::exception& e) {
			failure = std::string("face triangulation threw: ") + e.what();
			return false;
		}
		for (const auto& tri : triangles) {
			builder.add_triangle((uint32_t)tri[0], (uint32_t)tri[1], (uint32_t)tri[2], face_id);
		}
		if (triangles.empty()) {
			failure = "face triangulation produced no triangles";
			return false;
		}
		return true;
	}

	// Whether each edge of every loop ends where the next edge starts.
	bool loops_are_closed(const taxonomy::shell::ptr& shell, double precision) {
		for (const auto& face : shell->children) {
			for (const auto& loop : face->children) {
				const auto& edges = loop->children;
				for (size_t i = 0; i < edges.size(); ++i) {
					const auto& next = edges[(i + 1) % edges.size()];
					if (edges[i]->end.index() != 1 || next->start.index() != 1) {
						return false;
					}
					const auto& a = std::get<taxonomy::point3::ptr>(edges[i]->end)->ccomponents();
					const auto& b = std::get<taxonomy::point3::ptr>(next->start)->ccomponents();
					if ((a - b).squaredNorm() > precision * precision) {
						return false;
					}
				}
			}
		}
		return true;
	}

	// Whether triangles that share an edge disagree about which side is outside.
	// A free edge, used an odd number of times, says nothing about that.
	bool has_orientation_conflict(const std::vector<uint64_t>& tri_verts) {
		std::unordered_map<edge_key, edge_use_count, edge_key_hash> edges;
		edges.reserve(tri_verts.size());
		for (size_t i = 0; i < tri_verts.size(); i += 3) {
			for (size_t j = 0; j < 3; ++j) {
				const auto a = tri_verts[i + j];
				const auto b = tri_verts[i + (j + 1) % 3];
				auto& use = edges[{ (std::min)(a, b), (std::max)(a, b) }];
				++(a < b ? use.forward : use.reverse);
			}
		}
		return std::any_of(edges.begin(), edges.end(), [](const auto& edge) {
			const auto& use = edge.second;
			return use.forward != use.reverse && (use.forward + use.reverse) % 2 == 0;
		});
	}

	// `complete`, when given, tells whether the mesh has every face of the shell,
	// as any kernel would give it: no face was skipped as degenerate, no triangle
	// was left out and none is a sliver. Only a complete mesh shows the whole
	// surface. An incomplete one is of use only as the input of the manifold
	// check, which then refuses it. The loops must also be closed: only the start
	// of each edge is read, so a loop with a reversed edge lacks a vertex. And two
	// faces must not run along their common edge in the same direction, because
	// one of them then points the wrong way, which another kernel corrects.
	bool shell_to_mesh(const taxonomy::shell::ptr& shell, double precision, mesh_type& mesh, double dilation, ifcopenshell::logger& logger, bool* complete = nullptr) {
		mesh_builder builder(precision);
        builder.dilation = dilation;
		uint64_t face_id = 0;
		bool any = false;
		size_t skipped_faces = 0;
		for (const auto& face : shell->children) {
			std::string failure;
			bool degenerate;
			if (!append_face(face, builder, face_id++, failure, degenerate)) {
				if (degenerate) {
					logger.warning("Manifold kernel: skipping degenerate shell face " + std::to_string(face_id) + "/" +
						std::to_string(shell->children.size()) + ": " + failure, shell->instance);
					++skipped_faces;
					continue;
				}
				logger.error("Manifold kernel: shell face " + std::to_string(face_id) + "/" +
					std::to_string(shell->children.size()) + " failed: " + failure, shell->instance);
				if (face && face->instance) {
					logger.error("Manifold kernel: failing face", face->instance);
				}
				return false;
			}
			any = true;
		}
		if (!any) {
			logger.error("Manifold kernel: shell has no non-degenerate faces", shell->instance);
			return false;
		}
		mesh = builder.build();
		if (complete) {
			*complete = skipped_faces == 0 && builder.dropped_triangles == 0 && builder.sliver_triangles == 0 &&
				loops_are_closed(shell, precision) && !has_orientation_conflict(builder.tri_verts);
		}
		return mesh.NumTri() > 0;
	}

	double mesh_area(const mesh_type& mesh) {
		double area = 0.;
		for (size_t i = 0; i < mesh.triVerts.size(); i += 3) {
			const auto a = mesh_vertex(mesh, mesh.triVerts[i]);
			area += 0.5 * (mesh_vertex(mesh, mesh.triVerts[i + 1]) - a).cross(mesh_vertex(mesh, mesh.triVerts[i + 2]) - a).norm();
		}
		return area;
	}

	// The solid of a mesh. Where more than two faces share an edge, Manifold splits
	// that edge and then collapses what it split. This can pull a triangle across
	// the shape, and still the status is NoError. A solid that has not the area of
	// its mesh is therefore refused, as not manifold.
	manifold::Manifold solid_from_mesh(const mesh_type& mesh, manifold::Manifold::Error& status) {
		manifold::Manifold solid(mesh);
		status = solid.Status();
		if (status == manifold::Manifold::Error::NoError) {
			const auto area = mesh_area(mesh);
			if (std::abs(solid.SurfaceArea() - area) > area * 1.e-5) {
				status = manifold::Manifold::Error::NotManifold;
			}
		}
		return solid;
	}

	std::optional<part> part_from_mesh(const mesh_type& mesh, bool require_manifold, manifold::Manifold::Error* status_ptr = nullptr) {
		auto solid = std::optional<manifold::Manifold>{};
		auto status = manifold::Manifold::Error::NoError;
		auto candidate = solid_from_mesh(mesh, status);
		if (status_ptr) {
			*status_ptr = status;
		}
		if (status == manifold::Manifold::Error::NoError) {
			solid = candidate;
		}
		if (!solid && require_manifold) {
			return std::nullopt;
		}
		if (solid) {
            return *solid;
		}
		return mesh;
	}

	std::optional<part> part_from_shell(const taxonomy::shell::ptr& shell, double precision, double dilation, ifcopenshell::logger& logger, manifold::Manifold::Error* status_ptr = nullptr) {
		mesh_type mesh;
		if (!shell_to_mesh(shell, precision, mesh, dilation, logger)) {
			return std::nullopt;
		}
		return part_from_mesh(mesh, false, status_ptr);
	}

	mesh_type transform_mesh(const mesh_type& mesh, const taxonomy::matrix4::ptr& place);
    std::optional<part> part_from_extrusion(const taxonomy::extrusion::ptr& extrusion, double precision, double dilation, const settings& polygon_settings);

	Eigen::Matrix4d matrix_or_identity(const taxonomy::matrix4::ptr& matrix) {
		return matrix ? matrix->ccomponents() : Eigen::Matrix4d::Identity();
	}

	Eigen::Vector3d transform_point(const Eigen::Matrix4d& matrix, const Eigen::Vector3d& point) {
		return (matrix * point.homogeneous()).head<3>();
	}

	Eigen::Vector3d transform_vector(const Eigen::Matrix4d& matrix, const Eigen::Vector3d& vector) {
		return matrix.block<3, 3>(0, 0) * vector;
	}

	taxonomy::face::ptr halfspace_face(const taxonomy::solid::ptr& solid) {
		if (!solid || !solid->instance.declaration().is("IfcHalfSpaceSolid") || solid->children.size() != 1) {
			return nullptr;
		}
		const auto& shell = solid->children.front();
		if (!shell || shell->children.size() != 1) {
			return nullptr;
		}
		auto face = shell->children.front();
		if (!face || !face->basis || face->basis->kind() != taxonomy::PLANE || face->children.size() > 1) {
			return nullptr;
		}
		return face;
	}

	bool explicit_loop_polygon(const taxonomy::loop::ptr& loop, const Eigen::Matrix4d& transform, const Eigen::Vector3d& plane_origin, const Eigen::Vector3d& x, const Eigen::Vector3d& y, double precision, loop_polygon& polygon) {
		polygon.clear();
		if (!loop || loop->children.size() < 3) {
			return false;
		}
		polygon.reserve(loop->children.size());
		for (const auto& edge : loop->children) {
			if (!edge || (edge->basis && edge->basis->kind() != taxonomy::LINE) || edge->start.index() != 1) {
				return false;
			}
			auto point = transform_point(transform, std::get<taxonomy::point3::ptr>(edge->start)->ccomponents());
			if (!polygon.empty() && (polygon.back().xyz - point).squaredNorm() <= precision * precision) {
				continue;
			}
			auto delta = point - plane_origin;
			polygon.push_back({ point, manifold::vec2(delta.dot(x), delta.dot(y)) });
		}
		if (polygon.size() > 1 && (polygon.front().xyz - polygon.back().xyz).squaredNorm() <= precision * precision) {
			polygon.pop_back();
		}
		return polygon.size() >= 3;
	}

	std::array<Eigen::Vector3d, 8> box_corners(const manifold::Box& box) {
		return {
			Eigen::Vector3d(box.min[0], box.min[1], box.min[2]),
			Eigen::Vector3d(box.min[0], box.min[1], box.max[2]),
			Eigen::Vector3d(box.min[0], box.max[1], box.min[2]),
			Eigen::Vector3d(box.min[0], box.max[1], box.max[2]),
			Eigen::Vector3d(box.max[0], box.min[1], box.min[2]),
			Eigen::Vector3d(box.max[0], box.min[1], box.max[2]),
			Eigen::Vector3d(box.max[0], box.max[1], box.min[2]),
			Eigen::Vector3d(box.max[0], box.max[1], box.max[2])
		};
	}

	// The bounds of a box in the coordinates of a placement.
	Eigen::AlignedBox3d box_in_placement(const manifold::Box& box, const Eigen::Matrix4d& place) {
		const Eigen::Matrix4d inverse = place.inverse();
		Eigen::AlignedBox3d bounds;
		for (const auto& corner : box_corners(box)) {
			bounds.extend(transform_point(inverse, corner));
		}
		return bounds;
	}

	manifold::Manifold transform_solid(const manifold::Manifold& solid, const Eigen::Matrix4d& place) {
		manifold::mat3x4 m;
		for (int column = 0; column < 4; ++column) {
			m[column] = manifold::vec3(place(0, column), place(1, column), place(2, column));
		}
		return solid.Transform(m);
	}

	std::optional<part> part_from_polygon_extrusion(std::vector<loop_polygon> polygons, size_t outer_index, const Eigen::Vector3d& plane_normal, const Eigen::Vector3d& direction, double depth, double precision, double dilation) {
		if (depth < precision || polygons.empty() || outer_index >= polygons.size()) {
			return std::nullopt;
		}
		auto dir = direction;
		if (dir.norm() < 1.e-12) {
			return std::nullopt;
		}
		dir.normalize();
		auto normal = plane_normal;
		if (normal.norm() < 1.e-12) {
			return std::nullopt;
		}
		normal.normalize();
		auto outer_area = signed_area(polygons[outer_index]);
		if (std::abs(outer_area) <= precision * precision) {
			return std::nullopt;
		}
		if (outer_area < 0.) {
			reverse_loop(polygons[outer_index]);
			outer_area = -outer_area;
		}
		for (size_t i = 0; i < polygons.size(); ++i) {
			if (i != outer_index && signed_area(polygons[i]) * outer_area > 0.) {
				reverse_loop(polygons[i]);
			}
		}
		auto direction_sign = normal.dot(dir);
		if (std::abs(direction_sign) < 1.e-9) {
			return std::nullopt;
		}
		auto offset = dir * depth;
		mesh_builder builder(precision);
        builder.dilation = dilation;
		std::vector<std::vector<uint64_t>> bottoms;
		std::vector<std::vector<uint64_t>> tops;
		std::unordered_map<uint64_t, uint64_t> top_by_bottom;
		manifold::PolygonsIdx polygon_idx;
		polygon_idx.reserve(polygons.size());
		bottoms.reserve(polygons.size());
		tops.reserve(polygons.size());
		for (const auto& polygon : polygons) {
			manifold::SimplePolygonIdx loop_idx;
			loop_idx.reserve(polygon.size());
			bottoms.emplace_back();
			tops.emplace_back();
			bottoms.back().reserve(polygon.size());
			tops.back().reserve(polygon.size());
			for (const auto& point : polygon) {
				auto bottom = builder.add_vertex(point.xyz);
				auto top = builder.add_vertex(point.xyz + offset);
				bottoms.back().push_back(bottom);
				tops.back().push_back(top);
				top_by_bottom.insert({ bottom, top });
				loop_idx.push_back({ point.uv, (int)bottom });
			}
			polygon_idx.push_back(std::move(loop_idx));
		}
		auto triangles = manifold::TriangulateIdx(polygon_idx, precision, true);
		if (triangles.empty()) {
			return std::nullopt;
		}
		for (const auto& tri : triangles) {
			auto a = (uint64_t)tri[0];
			auto b = (uint64_t)tri[1];
			auto c = (uint64_t)tri[2];
			if (direction_sign > 0.) {
				builder.add_triangle(c, b, a, 0);
				builder.add_triangle(top_by_bottom[a], top_by_bottom[b], top_by_bottom[c], 1);
			} else {
				builder.add_triangle(a, b, c, 0);
				builder.add_triangle(top_by_bottom[c], top_by_bottom[b], top_by_bottom[a], 1);
			}
		}
		uint64_t face_id = 2;
		for (size_t k = 0; k < polygons.size(); ++k) {
			for (size_t i = 0; i < polygons[k].size(); ++i) {
				auto j = (i + 1) % polygons[k].size();
				if (direction_sign > 0.) {
					builder.add_triangle(bottoms[k][i], bottoms[k][j], tops[k][j], face_id);
					builder.add_triangle(bottoms[k][i], tops[k][j], tops[k][i], face_id);
				} else {
					builder.add_triangle(bottoms[k][i], tops[k][j], bottoms[k][j], face_id);
					builder.add_triangle(bottoms[k][i], tops[k][i], tops[k][j], face_id);
				}
				++face_id;
			}
		}
		return part_from_mesh(builder.build(), true);
	}

	// The part of a half space that can reach the reference box. The half space is
	// everything on one side of its plane, which can have any direction, so all is
	// measured in the coordinates of the plane: the part is a box with one face on
	// the plane. The boundary of an IfcPolygonalBoundedHalfSpace, extruded along the
	// z axis of its own placement, limits that box. `unchanged` tells that the plane
	// leaves the reference box whole.
	std::optional<manifold::Manifold> solid_from_halfspace(const taxonomy::solid::ptr& solid, const taxonomy::face::ptr& face, const manifold::Box& reference_box, double precision, double dilation, const settings& polygon_settings, bool& unchanged) {
		// Matrices and not auto: an Eigen product refers to its operands, which are
		// temporaries here and gone after the statement.
		const Eigen::Matrix4d solid_place = matrix_or_identity(solid->matrix);
		const Eigen::Matrix4d plane_place = solid_place * matrix_or_identity(taxonomy::cast<taxonomy::plane>(face->basis)->matrix);
		const bool along_normal = face->orientation.value_or(false);
		auto bounds = box_in_placement(reference_box, plane_place);
		const auto depth = along_normal ? bounds.max().z() : -bounds.min().z();
		unchanged = depth <= std::max(precision * 20., 0.00002);
		if (unchanged) {
			return std::nullopt;
		}
		const auto margin = std::max(precision * 100., bounds.diagonal().norm() * 1.e-6);
		bounds.min().array() -= margin;
		bounds.max().array() += margin;
		(along_normal ? bounds.min() : bounds.max()).z() = 0.;
		const Eigen::Vector3d size = bounds.sizes();
		const auto box = transform_solid(
			manifold::Manifold::Cube(manifold::vec3(size.x(), size.y(), size.z()))
				.Translate(manifold::vec3(bounds.min().x(), bounds.min().y(), bounds.min().z())),
			plane_place);
		if (face->children.empty()) {
			return box;
		}

		const Eigen::Matrix4d boundary_place = solid_place * matrix_or_identity(face->matrix);
		const auto range = box_in_placement(reference_box, boundary_place);
		auto boundary = taxonomy::make<taxonomy::face>();
		boundary->children = face->children;
		const auto prism = part_from_extrusion(
			taxonomy::make<taxonomy::extrusion>(nullptr, boundary, taxonomy::make<taxonomy::direction3>(0., 0., 1.), range.sizes().z() + 2. * margin),
			precision, dilation, polygon_settings);
		if (!prism) {
			return std::nullopt;
		}
		return box ^ transform_solid(prism->solid->Translate(manifold::vec3(0., 0., range.min().z() - margin)), boundary_place);
	}

	std::optional<part> part_from_extrusion(const taxonomy::extrusion::ptr& extrusion, double precision, double dilation, const settings& polygon_settings) {
		if (extrusion->depth < precision) {
			return std::nullopt;
		}
		auto face = std::dynamic_pointer_cast<taxonomy::face>(extrusion->basis);
		if (!extrusion_face_supported(face)) {
			return std::nullopt;
		}
		Eigen::Vector3d origin;
		Eigen::Vector3d x;
		Eigen::Vector3d y;
		std::vector<loop_polygon> polygons;
		size_t outer_index = 0;
		if (!extrusion_face_polygons(face, polygon_settings, precision, origin, x, y, polygons, outer_index)) {
			return std::nullopt;
		}
		auto normal = x.cross(y);
		if (normal.norm() < 1.e-12) {
			return std::nullopt;
		}
		return part_from_polygon_extrusion(std::move(polygons), outer_index, normal, extrusion->direction->ccomponents(), extrusion->depth, precision, dilation);
	}

	bool extrusion_supported(const taxonomy::extrusion::ptr& extrusion, double precision) {
		if (!extrusion || extrusion->depth < precision || !extrusion->direction) {
			return false;
		}
		auto face = std::dynamic_pointer_cast<taxonomy::face>(extrusion->basis);
		if (!extrusion_face_supported(face)) {
			return false;
		}
		Eigen::Vector3d origin;
		Eigen::Vector3d x;
		Eigen::Vector3d y;
		std::vector<loop_polygon> polygons;
		size_t outer_index = 0;
		if (!extrusion_face_polygons(face, settings{}, precision, origin, x, y, polygons, outer_index)) {
			return false;
		}
		auto dir = extrusion->direction->ccomponents();
		if (dir.norm() < 1.e-12) {
			return false;
		}
		dir.normalize();
		auto normal = x.cross(y);
		if (normal.norm() < 1.e-12) {
			return false;
		}
		normal.normalize();
		if (std::abs(normal.dot(dir)) < 1.e-9) {
			return false;
		}
		return !polygons.empty();
	}

	mesh_type transform_mesh(const mesh_type& mesh, const taxonomy::matrix4::ptr& place) {
		const auto& m = place->ccomponents();
		mesh_type result = mesh;
		const bool flip = m.block<3, 3>(0, 0).determinant() < 0.;
		for (size_t i = 0; i < mesh.NumVert(); ++i) {
			Eigen::Vector4d v(
				mesh.vertProperties[i * mesh.numProp + 0],
				mesh.vertProperties[i * mesh.numProp + 1],
				mesh.vertProperties[i * mesh.numProp + 2],
				1.);
			auto v2 = m * v;
			result.vertProperties[i * result.numProp + 0] = v2(0);
			result.vertProperties[i * result.numProp + 1] = v2(1);
			result.vertProperties[i * result.numProp + 2] = v2(2);
		}
		if (flip) {
			for (size_t i = 0; i < mesh.NumTri(); ++i) {
				std::swap(result.triVerts[i * 3 + 1], result.triVerts[i * 3 + 2]);
			}
		}
		result.runTransform.clear();
		return result;
	}

	taxonomy::style::ptr fallback_style(const taxonomy::geom_item::ptr& item, const std::vector<ifcopenshell::geom::conversion_result>& results) {
		if (item->surface_style) {
			return item->surface_style;
		}
		for (const auto& result : results) {
			if (result.hasStyle()) {
				return result.style_ptr();
			}
		}
		return nullptr;
	}

	std::optional<manifold::Manifold> result_to_manifold(const ifcopenshell::geom::conversion_result& result) {
		auto moved = std::unique_ptr<ifcopenshell::geom::conversion_result_shape>(result.apply_transform());
		auto* shape = dynamic_cast<ifcopenshell::geom::manifold_shape*>(moved.get());
		if (!shape) {
			return std::nullopt;
		}
		return shape->as_manifold();
	}

	std::optional<manifold::Manifold> results_to_operand(const std::vector<ifcopenshell::geom::conversion_result>& results, ifcopenshell::logger& logger) {
		std::vector<manifold::Manifold> operands;
		for (const auto& result : results) {
			auto operand = result_to_manifold(result);
			if (!operand) {
				return std::nullopt;
			}
			operands.push_back(*operand);
		}
		if (operands.empty()) {
			return std::nullopt;
		}
		if (operands.size() == 1) {
			return operands.front();
		}
		std::vector<manifold::Manifold> unified;
		auto is_unified = unify_parameter_count(operands, unified, logger);
		return manifold::Manifold::BatchBoolean(is_unified ? unified : operands, manifold::OpType::Add);
	}

	std::optional<manifold::Box> results_bbox(const std::vector<ifcopenshell::geom::conversion_result>& results) {
		bool any = false;
		manifold::Box bbox;
		for (const auto& result : results) {
			auto operand = result_to_manifold(result);
			if (!operand) {
				return std::nullopt;
			}
			auto part_box = operand->BoundingBox();
			if (!part_box.IsFinite()) {
				return std::nullopt;
			}
			if (!any) {
				bbox = part_box;
				any = true;
			} else {
				bbox.Union(part_box.min);
				bbox.Union(part_box.max);
			}
		}
		if (!any) {
			return std::nullopt;
		}
		return bbox;
	}

	std::optional<manifold::Manifold> boolean_result_from_operands(const std::vector<manifold::Manifold>& operands, taxonomy::boolean_result::operation_type operation, ifcopenshell::logger& logger) {
		if (operands.empty()) {
			return std::nullopt;
		}
		if (operands.size() == 1) {
			return operands.front();
		}
		std::vector<manifold::Manifold> unified;
		auto is_unified = unify_parameter_count(operands, unified, logger);
		switch (operation) {
		case taxonomy::boolean_result::UNION:
			return manifold::Manifold::BatchBoolean(is_unified ? unified : operands, manifold::OpType::Add);
		case taxonomy::boolean_result::INTERSECTION:
			return manifold::Manifold::BatchBoolean(is_unified ? unified : operands, manifold::OpType::Intersect);
		case taxonomy::boolean_result::SUBTRACTION:
			return manifold::Manifold::BatchBoolean(is_unified ? unified : operands, manifold::OpType::Subtract);
		}
		return std::nullopt;
	}
}

namespace {
	// Counts the operand nesting of the kernel for the lifetime of the guard.
	struct operand_scope {
		int& depth;
		explicit operand_scope(int& d) : depth(d) { ++depth; }
		~operand_scope() { --depth; }
	};

	// Switches the dilation of operands off at the end of an operation, also when
	// the operation fails. Otherwise all later shapes are dilated.
	struct dilation_scope {
		double& dilation;
		explicit dilation_scope(double& d) : dilation(d) {}
		~dilation_scope() { dilation = 0.; }
	};
}

bool manifold_kernel::convert_impl(const taxonomy::extrusion::ptr extrusion, std::vector<ifcopenshell::geom::conversion_result>& results) {
	auto part = part_from_extrusion(extrusion, settings_.get<settings::Precision>().get(), dilation_hack, settings_);
	if (!part) {
		logger_.warning("Manifold kernel: failed to convert extrusion, requires planar bounds with line, circle or ellipse edges", extrusion->instance);
		return false;
	}
	results.emplace_back(ifcopenshell::geom::conversion_result(
		extrusion->instance.id(),
		extrusion->matrix,
		new ifcopenshell::geom::manifold_shape(std::move(*part)),
		extrusion->surface_style));
	return true;
}

bool manifold_kernel::convert_impl(const taxonomy::shell::ptr shell, std::vector<ifcopenshell::geom::conversion_result>& results) {
	manifold::Manifold::Error status = manifold::Manifold::Error::NoError;
	auto part = part_from_shell(shell, settings_.get<settings::Precision>().get(), dilation_hack, logger_, &status);
	if (!part) {
		logger_.warning("Manifold kernel: failed to convert shell, requires planar polygonal faces with explicit vertices", shell->instance);
		return false;
	}
	if (!part->solid) {
		logger_.notice("Manifold kernel: shell converted as mesh only (" + manifold_error_string(status) + ")", shell->instance);
	}
	results.emplace_back(ifcopenshell::geom::conversion_result(
		shell->instance.id(),
		shell->matrix,
		new ifcopenshell::geom::manifold_shape(std::move(*part)),
		shell->surface_style));
	return true;
}

bool manifold_kernel::convert_impl(const taxonomy::solid::ptr solid, std::vector<ifcopenshell::geom::conversion_result>& results) {
	std::vector<manifold::Manifold> shells;
	for (const auto& shell : solid->children) {
		const auto precision = settings_.get<settings::Precision>().get();
		// One mesh and one manifold for each shell: the faces become triangles,
		// the placement of the shell moves them, and manifold validates the result.
		mesh_type shell_mesh;
		bool complete = false;
		if (!shell_to_mesh(shell, precision, shell_mesh, dilation_hack, logger_, &complete)) {
			logger_.warning("Manifold kernel: failed to convert solid shell, requires planar polygonal faces with explicit vertices", shell->instance);
			return false;
		}
		auto place = shell->matrix ? shell->matrix : taxonomy::make<taxonomy::matrix4>();
		auto transformed_mesh = transform_mesh(shell_mesh, place);
		auto status = manifold::Manifold::Error::NoError;
		const auto candidate = solid_from_mesh(transformed_mesh, status);
		if (status != manifold::Manifold::Error::NoError) {
			if (complete && operand_depth == 0 && solid->children.size() == 1) {
				// A closed shell of planar polygons that is not a valid manifold,
				// such as a faceted B-rep with duplicate faces. Every face is in the
				// mesh and nothing cuts it here, so draw its faces as a mesh. A mesh
				// that lacks a face is refused, as before, and the next kernel
				// converts the shell. The hybrid kernel also refuses this result
				// when the element has openings.
				logger_.notice("Manifold kernel: solid shell converted as mesh only (" + manifold_error_string(status) + ")", shell->instance);
				results.emplace_back(ifcopenshell::geom::conversion_result(
					solid->instance.id(),
					solid->matrix,
					new ifcopenshell::geom::manifold_shape(ifcopenshell::geom::manifold_part(transformed_mesh)),
					solid->surface_style));
				return true;
			}
			manifold::Manifold::Error before_status = manifold::Manifold::Error::NoError;
			auto before = part_from_mesh(shell_mesh, false, &before_status);
			log_solid_shell_transform_failure(logger_, shell, *before, transformed_mesh, place, precision, before_status, status);
			return false;
		}
		shells.push_back(candidate);
	}
	if (shells.empty()) {
		return false;
	}
	auto result = shells.front();
	for (size_t i = 1; i < shells.size(); ++i) {
		result -= shells[i];
	}
	results.emplace_back(ifcopenshell::geom::conversion_result(
		solid->instance.id(),
		solid->matrix,
		new ifcopenshell::geom::manifold_shape(result),
		solid->surface_style));
	return true;
}

bool manifold_kernel::convert_impl(const taxonomy::boolean_result::ptr br, std::vector<ifcopenshell::geom::conversion_result>& results) {
	std::vector<manifold::Manifold> operands;
	taxonomy::style::ptr style;
	std::optional<manifold::Box> first_bbox;
	const auto precision = settings_.get<settings::Precision>().get();
	bool first = true;
	dilation_scope reset_dilation(dilation_hack);
	for (const auto& child : br->children) {
		std::optional<manifold::Manifold> operand;
		auto solid = std::dynamic_pointer_cast<taxonomy::solid>(child);
        taxonomy::face::ptr face = solid ? halfspace_face(solid) : nullptr;
        dilation_hack = first ? 0. : precision * 10.;
		if (!first && br->operation == taxonomy::boolean_result::SUBTRACTION && face) {
			if (!first_bbox) {
				logger_.warning("Manifold kernel: cannot fit halfspace operand without a valid first operand bounds", child->instance);
				return false;
			}
			bool unchanged = false;
			operand = solid_from_halfspace(solid, face, *first_bbox, precision, dilation_hack, settings_, unchanged);
			if (unchanged) {
				logger_.warning("Manifold kernel: halfspace subtraction yields unchanged volume", child->instance);
				continue;
			}
			if (!operand) {
				logger_.warning("Manifold kernel: failed to fit halfspace boolean operand to first operand bounds", child->instance);
				return false;
			}
			if (!style && child->surface_style) {
				style = child->surface_style;
			}
		} else {
			std::vector<ifcopenshell::geom::conversion_result> converted;
			operand_scope scope(operand_depth);
			if (!abstract_kernel::convert(child, converted)) {
				logger_.warning("Manifold kernel: failed to convert boolean operand", child->instance);
				return false;
			}
			operand = results_to_operand(converted, logger_);
			if (!operand) {
				logger_.warning("Manifold kernel: boolean operand is not a valid manifold solid", child->instance);
				return false;
			}
			if (!style) {
				style = fallback_style(child, converted);
			}
		}
		if (!operand) {
			return false;
		}
		if (first) {
			auto bbox = operand->BoundingBox();
			if (!bbox.IsFinite()) {
				logger_.warning("Manifold kernel: first boolean operand has no valid bounds", child->instance);
				return false;
			}
			first_bbox = bbox;
		}
		operands.push_back(*operand);
		first = false;
	}
	auto result = boolean_result_from_operands(operands, br->operation, logger_);
	if (!result || result->IsEmpty()) {
		logger_.warning("Manifold kernel: boolean operation produced no result", br->instance);
		return false;
	}
	results.emplace_back(ifcopenshell::geom::conversion_result(
		br->instance.id(),
		br->matrix,
		new ifcopenshell::geom::manifold_shape(*result),
		br->surface_style ? br->surface_style : style));
	return true;
}

bool manifold_kernel::convert_openings(const express::base&, const std::vector<std::pair<taxonomy::ptr, taxonomy::matrix4>>& openings, const std::vector<ifcopenshell::geom::conversion_result>& entity_shapes, const taxonomy::matrix4& entity_trsf, std::vector<ifcopenshell::geom::conversion_result>& cut_shapes) {
	std::vector<manifold::Manifold> opening_operands;
	auto entity_bbox = results_bbox(entity_shapes);
	if (!entity_bbox) {
		logger_.warning("Manifold kernel: host shape has no valid bounds for halfspace fitting");
		return false;
	}
	dilation_scope reset_dilation(dilation_hack);
    dilation_hack = settings_.get<settings::Precision>().get() * 10.;
	const auto add_operands = [&](const std::pair<taxonomy::ptr, taxonomy::matrix4>& opening) {
		const auto relative = taxonomy::make<taxonomy::matrix4>(entity_trsf.ccomponents().inverse() * opening.second.ccomponents());
		std::vector<ifcopenshell::geom::conversion_result> converted;
		operand_scope scope(operand_depth);
		if (!abstract_kernel::convert(opening.first, converted)) {
			logger_.warning("Manifold kernel: failed to convert opening operand", opening.first->instance);
			return false;
		}
		std::vector<manifold::Manifold> operands;
		for (const auto& result : converted) {
			auto moved = std::unique_ptr<ifcopenshell::geom::conversion_result_shape>(result.shape()->moved(taxonomy::make<taxonomy::matrix4>(relative->ccomponents() * result.placement()->ccomponents())));
			auto* shape = dynamic_cast<ifcopenshell::geom::manifold_shape*>(moved.get());
			if (!shape) {
				logger_.warning("Manifold kernel: opening result is not a manifold shape");
				return false;
			}
			auto operand = shape->as_manifold();
			if (!operand) {
				logger_.warning("Manifold kernel: opening result is not a valid manifold solid", opening.first->instance);
				return false;
			}
			operands.push_back(*operand);
		}
		opening_operands.insert(opening_operands.end(), operands.begin(), operands.end());
		return true;
	};
	for (const auto& opening : openings) {
		// The last kernel cuts the openings that it can. An earlier one leaves the
		// element to the next kernel.
		if (!add_operands(opening) && !partial_success_is_success) {
			return false;
		}
	}
	if (opening_operands.empty()) {
		return false;
	}
	std::vector<manifold::Manifold> unified_opening_operands;
	auto is_unified = unify_parameter_count(opening_operands, unified_opening_operands, logger_);
	auto opening_union = manifold::Manifold::BatchBoolean(is_unified ? unified_opening_operands : opening_operands, manifold::OpType::Add);
	for (const auto& entity_shape : entity_shapes) {
		auto operand = result_to_manifold(entity_shape);
		if (!operand) {
			logger_.warning("Manifold kernel: host shape is not a valid manifold solid");
			return false;
		}
		std::array<manifold::Manifold, 2> unified_subtraction_operands;
		std::array<manifold::Manifold, 2> subtraction_operands = { *operand, opening_union };
		auto subtraction_operands_unified = unify_parameter_count(subtraction_operands, unified_subtraction_operands, logger_);
		auto result = subtraction_operands_unified ? unified_subtraction_operands.front() - unified_subtraction_operands.back() : subtraction_operands.front() - subtraction_operands.back();
		if (result.Status() != manifold::Manifold::Error::NoError) {
			logger_.warning("Manifold kernel: subtraction of openings failed (" + manifold_error_string(result.Status()) + ")");
			return false;
		}
		cut_shapes.emplace_back(ifcopenshell::geom::conversion_result(
			entity_shape.ItemId(),
			new ifcopenshell::geom::manifold_shape(result),
			entity_shape.style_ptr()));
	}
	return !cut_shapes.empty();
}
