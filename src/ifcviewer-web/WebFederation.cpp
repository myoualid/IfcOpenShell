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

#include "WebFederation.h"

#include <algorithm>

#include "Log.h"
#include "ViewportCore.h"

void WebFederation::setConfig(const FederationConfig& cfg) {
    config_ = cfg;
    // The unit is the value space for the false origin and every model
    // transform, so changing it re-scales both.
    applyFalseOrigin();
    for (const auto& [source_id, state] : models_) {
        if (state.has_transformation || state.has_matrix) applyModelTransformation(source_id);
    }
}

void WebFederation::setFalseOrigin(const FederatedFalseOrigin& origin) {
    false_origin_          = origin;
    false_origin_explicit_ = true;
    has_origin_matrix_     = false;
    applyFalseOrigin();
}

void WebFederation::setFalseOriginMatrix(const Eigen::Matrix4d& world_to_viewer) {
    origin_matrix_         = world_to_viewer;
    has_origin_matrix_     = true;
    false_origin_explicit_ = true;
    applyFalseOrigin();
}

void WebFederation::clearFalseOrigin() {
    if (!false_origin_explicit_) return;
    false_origin_explicit_ = false;
    has_origin_matrix_     = false;
    if (guessed_false_origin_) {
        false_origin_ = guessed_origin_;
    } else {
        // No guess was made: guess from a model in the scene, or leave it to
        // the next model to load.
        false_origin_ = FederatedFalseOrigin{};
        for (const auto& [source_id, state] : models_) {
            if (!state.session_model_ids.empty() &&
                guessFalseOriginFrom(state.session_model_ids.front())) {
                return;
            }
        }
    }
    applyFalseOrigin();
}

Eigen::Vector3d WebFederation::worldOriginInViewer() const {
    if (has_origin_matrix_) return ::worldOriginInViewer(origin_matrix_);
    return ::worldOriginInViewer(composeFederatedFalseOrigin(false_origin_, config_));
}

void WebFederation::setModelTransformation(int source_id, const ModelTransformation& xf) {
    ModelState& state       = models_[source_id];
    state.transformation     = xf;
    state.has_transformation = true;
    applyModelTransformation(source_id);
}

void WebFederation::setModelMatrix(int source_id, const Eigen::Matrix4d& model_to_world) {
    ModelState& state        = models_[source_id];
    state.matrix             = model_to_world;
    state.has_matrix         = true;
    state.has_transformation = false;
    applyModelTransformation(source_id);
}

void WebFederation::clearModelTransformation(int source_id) {
    auto it = models_.find(source_id);
    if (it == models_.end() || !(it->second.has_transformation || it->second.has_matrix)) return;
    it->second.has_transformation = false;
    it->second.has_matrix         = false;
    it->second.transformation     = ModelTransformation{};
    for (std::uint32_t session_model_id : it->second.session_model_ids) {
        core_.setModelTransformation(session_model_id, Eigen::Matrix4d::Identity());
    }
}

void WebFederation::setModelName(int source_id, std::string name) {
    models_[source_id].name = std::move(name);
}

std::string WebFederation::modelName(int source_id) const {
    auto it = models_.find(source_id);
    return it == models_.end() ? std::string() : it->second.name;
}

std::uint32_t WebFederation::sessionModelId(int source_id) const {
    auto it = models_.find(source_id);
    if (it == models_.end() || it->second.session_model_ids.empty()) return 0u;
    return it->second.session_model_ids.front();
}

std::vector<std::uint32_t> WebFederation::sessionModelIds(int source_id) const {
    auto it = models_.find(source_id);
    return it == models_.end() ? std::vector<std::uint32_t>{} : it->second.session_model_ids;
}

void WebFederation::forgetModel(std::uint32_t session_model_id) {
    for (auto& [source_id, state] : models_) {
        auto& ids = state.session_model_ids;
        ids.erase(std::remove(ids.begin(), ids.end(), session_model_id), ids.end());
    }
}

void WebFederation::onModelLoaded(int source_id, std::uint32_t session_model_id) {
    ModelState& state = models_[source_id];
    state.session_model_ids.push_back(session_model_id);
    core_.setModelFederationSource(session_model_id, source_id);

    // Guess before applying the transform: the guess reads the model's raw
    // geometry position, and the transform is composed against the origin the
    // guess produces. Doing it the other way round would compose against the
    // identity origin and then need a second recompose.
    if (!false_origin_explicit_ && !guessed_false_origin_ &&
        guessFalseOriginFrom(session_model_id)) {
        // applyCachedModel no longer viewAlls on web before this guess, so this
        // is the first camera frame — already in post-shift coordinates.
        core_.viewAll();
        core_.markInitialViewApplied();
    }
    if (!core_.initialViewApplied()) {
        core_.viewAll();
        core_.markInitialViewApplied();
    }
    if (state.has_transformation || state.has_matrix) applyModelTransformation(source_id);
}

void WebFederation::onModelLoadedWithoutSource(std::uint32_t session_model_id) {
    if (!false_origin_explicit_ && !guessed_false_origin_ &&
        guessFalseOriginFrom(session_model_id)) {
        core_.viewAll();
        core_.markInitialViewApplied();
    }
    if (!core_.initialViewApplied()) {
        core_.viewAll();
        core_.markInitialViewApplied();
    }
}

void WebFederation::clear() {
    models_.clear();
    config_                = FederationConfig{};
    false_origin_          = FederatedFalseOrigin{};
    guessed_origin_        = FederatedFalseOrigin{};
    false_origin_explicit_ = false;
    guessed_false_origin_  = false;
    has_origin_matrix_     = false;
    core_.setFederatedFalseOrigin(Eigen::Matrix4d::Identity());
}

void WebFederation::applyFalseOrigin() {
    core_.setFederatedFalseOrigin(has_origin_matrix_
                                      ? origin_matrix_
                                      : composeFederatedFalseOrigin(false_origin_, config_));
}

void WebFederation::applyModelTransformation(int source_id) {
    auto it = models_.find(source_id);
    if (it == models_.end() || !(it->second.has_transformation || it->second.has_matrix)) return;
    if (it->second.session_model_ids.empty()) return;   // staged; applied from onModelLoaded
    if (it->second.has_matrix) {
        for (std::uint32_t session_model_id : it->second.session_model_ids)
            core_.setModelTransformation(session_model_id, it->second.matrix);
        return;
    }

    // ModelTransformation::a may be authored in the model's pre-CoordinateOperation
    // frame, so composing needs the model's units and CoordinateOperation. Both
    // come from the .ifcview, which is what makes this work with no IFC present.
    for (std::uint32_t session_model_id : it->second.session_model_ids) {
        ModelGeoref georef;
        if (!core_.modelGeoref(session_model_id, georef)) continue;
        core_.setModelTransformation(
            session_model_id,
            composeModelTransformation(it->second.transformation, config_,
                                       georef.units,
                                       georef.coordinate_operation_meters));
    }
}

bool WebFederation::guessFalseOriginFrom(std::uint32_t session_model_id) {
    Eigen::Vector3d first_geometry_point_m;
    if (!core_.firstGeometryPointWorldM(session_model_id, first_geometry_point_m)) return false;

    ModelGeoref georef;
    if (!core_.modelGeoref(session_model_id, georef)) return false;

    // Why this is on by default rather than opt-in: the composed per-instance
    // transform is float32 (InstanceInfo::transform). Now that applyCachedModel
    // seeds the CoordinateOperation, an un-shifted georeferenced model renders
    // at its surveyor coordinates, where float precision is ~0.5 m per ULP
    // around 6e6 m — visibly worse than the local-coordinates behaviour this
    // replaced. Resolving to global coordinates only makes sense together with
    // an origin shift.
    false_origin_ = guessFederatedFalseOrigin(first_geometry_point_m, georef, config_);
    guessed_origin_       = false_origin_;
    guessed_false_origin_ = true;
    applyFalseOrigin();

    Log::info().nospace()
        << "web federation: guessed false origin ("
        << false_origin_.xyz.x() << ", " << false_origin_.xyz.y() << ", "
        << false_origin_.xyz.z() << ") rz=" << false_origin_.rz_deg << "deg";
    return true;
}
