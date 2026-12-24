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

#ifndef HYBRID_KERNEL_H
#define HYBRID_KERNEL_H

#include "abstract_kernel.h"
#include "kernel_registry.h"

#include <algorithm>

namespace ifcopenshell {
	namespace geom {
		namespace kernels {

			class hybrid_kernel : public ifcopenshell::geom::kernels::abstract_kernel {
				std::vector<std::unique_ptr<abstract_kernel>> kernels_;
				ifcopenshell::geom::abstract_mapping* mapping_;
				ifcopenshell::file* file_;
				// The item of the last conversion. When the kernel that made its shapes
				// cannot cut the openings, a later kernel makes the shapes again.
				taxonomy::ptr converted_item_;

				// The shapes of the last item made by another kernel, with the styles
				// that its first shapes have.
				bool convert_again(abstract_kernel& kernel, const std::vector<ifcopenshell::geom::conversion_result>& previous, std::vector<ifcopenshell::geom::conversion_result>& shapes)
				{
					try {
						if (!converted_item_ || !kernel.supports_boolean_operations() || !kernel.convert(converted_item_, shapes)) {
							return false;
						}
					} catch (...) {
						return false;
					}
					for (auto& shape : shapes) {
						auto same = std::find_if(previous.begin(), previous.end(), [&](const auto& p) { return p.ItemId() == shape.ItemId(); });
						if (!shape.hasStyle() && same != previous.end()) {
							shape.setStyle(same->style_ptr());
						}
					}
					return true;
				}
			public:
				hybrid_kernel(const std::string& name, ifcopenshell::file* file, ifcopenshell::geom::settings& settings, std::vector<std::unique_ptr<abstract_kernel>>&& kernels, ifcopenshell::logger& logger = ifcopenshell::logger::root())
					: abstract_kernel(name, settings, logger)
					, kernels_(std::move(kernels))
					, mapping_(ifcopenshell::geom::impl::mapping_implementations().construct(file, settings, logger))
					, file_(file)
				{
				}
				virtual bool supports_boolean_operations() const
				{
					for (auto& k : kernels_) {
						if (k->supports_boolean_operations()) {
							return true;
						}
					}
					return false;
				}
				virtual bool convert(const taxonomy::ptr item, std::vector<ifcopenshell::geom::conversion_result>& rs)
				{
					converted_item_ = item;
					auto ops = mapping_->find_openings(item->instance);
					bool has_openings = ops.size();
					for (auto& k : kernels_) {
						if (has_openings && !k->supports_boolean_operations()) {
							// @todo this would fail later on in the find_openings() call, because we have a
							// SimpleCgalShape which cannot be used on a kernel that supports booleans.
							// @todo 1 implement the translation between various conversion result shapes
							// @todo 2 fold the boolean result openings into the taxonomy item. This should be possible
							//         now that we have shared_ptr<item> and caching in place. So the inability
							//         to instance wouldn't matter as much.
							continue;
						}
						if (has_openings && k->geometry_library() == "passthrough") {
							continue;
						}
						std::vector<ifcopenshell::geom::conversion_result> results;
						bool success = false;
						try {
							success = k->convert(item, results);
						} catch (...) {}
						if (success && has_openings) {
							// Openings are cut by the kernel that made the shapes. A
							// manifold mesh that is not a solid cannot be cut, so the
							// next kernel converts the element.
							for (auto& r : results) {
								if (r.shape()->backend_id() == "manifold" && !r.shape()->is_manifold()) {
									success = false;
									break;
								}
							}
						}
						if (success) {
							rs = std::move(results);
							return true;
						}
					}
					return false;
				}
				virtual bool apply_layerset(std::vector<ifcopenshell::geom::conversion_result>& items, const ifcopenshell::geom::layerset_information& layers)
				{
					for (auto& k : kernels_) {
						bool success = false;
						try {
							success = k->apply_layerset(items, layers);
						} catch (...) {}
						if (success) {
							return true;
						}
					}
					return false;
				}
				virtual bool apply_folded_layerset(std::vector<ifcopenshell::geom::conversion_result>& items, const ifcopenshell::geom::layerset_information& layers, const std::map<express::base, ifcopenshell::geom::layerset_information>& folds)
				{
					for (auto& k : kernels_) {
						bool success = false;
						try {
							success = k->apply_folded_layerset(items, layers, folds);
						} catch (...) {}
						if (success) {
							return true;
						}
					}
					return false;
				}
                virtual bool convert_openings(const express::base& entity, const std::vector<std::pair<taxonomy::ptr, ifcopenshell::geom::taxonomy::matrix4>>& openings,
					const std::vector<ifcopenshell::geom::conversion_result>& entity_shapes, const ifcopenshell::geom::taxonomy::matrix4& entity_trsf, std::vector<ifcopenshell::geom::conversion_result>& cut_shapes)
				{
					// A kernel can only cut its own shapes. The one that made them comes
					// first; when it fails, each later kernel starts from the item again.
					bool failed = false;
					for (auto& k : kernels_) {
						const bool accepted = std::all_of(entity_shapes.begin(), entity_shapes.end(), [&](const auto& s) { return k->accepts(*s.shape()); });
						std::vector<ifcopenshell::geom::conversion_result> own_shapes, cut;
						if (!accepted && (!failed || !convert_again(*k, entity_shapes, own_shapes))) {
							continue;
						}
						bool success = false;
						try {
							success = k->convert_openings(entity, openings, accepted ? entity_shapes : own_shapes, entity_trsf, cut);
						} catch (...) {}
						if (success) {
							cut_shapes = std::move(cut);
							return true;
						}
						failed = true;
					}
					return false;
				}
				virtual abstract_kernel* clone(ifcopenshell::logger& logger) const
				{
					std::vector<std::unique_ptr<abstract_kernel>> ks;
					for (auto& k : kernels_) {
						ks.emplace_back(k->clone(logger));
						ks.back()->partial_success_is_success = k->partial_success_is_success;
						ks.back()->propagate_exceptions = k->propagate_exceptions;
					}
					// @todo ugly
					return new hybrid_kernel(geometry_library(), file_, const_cast<ifcopenshell::geom::settings&>(settings()), std::move(ks), logger);
				}
			};
		}
	}
}

#endif
