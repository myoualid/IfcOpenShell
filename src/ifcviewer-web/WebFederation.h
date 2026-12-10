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

#ifndef WEBFEDERATION_H
#define WEBFEDERATION_H

#include "FederationMath.h"

#include <cstdint>
#include <string>
#include <unordered_map>
#include <vector>

class ViewportCore;

// Federation state for the web viewer: the concepts a host page needs to place
// several models in one scene — a federation unit, a false origin, and a
// per-model transform and display name.
//
// Deliberately NOT an .ifcfed reader. The desktop Federation class is a
// document model (QObject, JSON persistence, groups, cloud manifests) and its
// model sources are local filesystem paths, which mean nothing in a browser.
// What the web needs is the underlying concepts, exposed so JS can drive them;
// a host page that wants .ifcfed can parse the JSON itself and call these.
//
// Models are keyed by the JS-side source id, NOT the session model id. The
// source id exists synchronously the moment a File or URL is registered,
// whereas the session model id is minted deep inside the async range-read
// chain. Keying on the source id is what lets a caller set a transform BEFORE
// the load finishes, so the model appears already in place instead of jumping
// once its state is applied afterwards.
class WebFederation {
public:
    explicit WebFederation(ViewportCore& core) : core_(core) {}

    // ---- Federation-wide -----------------------------------------------

    void setConfig(const FederationConfig& cfg);
    const FederationConfig& config() const { return config_; }

    // Marks the origin as explicitly authored, which suppresses the automatic
    // guess in onModelLoaded. A host that sets an origin means it.
    void setFalseOrigin(const FederatedFalseOrigin& origin);
    const FederatedFalseOrigin& falseOrigin() const { return false_origin_; }
    bool falseOriginIsExplicit() const { return false_origin_explicit_; }
    // Back to the automatic origin: the guess made from the first model, or a
    // new guess when the origin was set before any model loaded.
    void clearFalseOrigin();
    // A full world -> viewer matrix (metres) in place of xyz + rz_deg, for
    // frames that are not a plan shift: an earth-centred (ECEF) scene drawn
    // in the east-north-up frame of one place. Explicit like setFalseOrigin;
    // setFalseOrigin and clearFalseOrigin end it.
    void setFalseOriginMatrix(const Eigen::Matrix4d& world_to_viewer);
    // Where world 0, 0, 0 is drawn, in viewer metres.
    Eigen::Vector3d worldOriginInViewer() const;

    // ---- Per-model -------------------------------------------------------

    void setModelTransformation(int source_id, const ModelTransformation& xf);
    void clearModelTransformation(int source_id);
    // A full model -> world matrix (metres, double precision) in place of a
    // ModelTransformation: for a tile in a local frame that the host places
    // on the earth (an east-north-up -> ECEF matrix). clearModelTransformation
    // ends it.
    void setModelMatrix(int source_id, const Eigen::Matrix4d& model_to_world);
    void setModelName(int source_id, std::string name);
    std::string modelName(int source_id) const;

    // Session model id for a source, or 0 when that source has not finished
    // loading. Session ids start at 1, so 0 is unambiguous. A source that holds
    // several session models (a redraw adds one) answers with its first.
    std::uint32_t sessionModelId(int source_id) const;
    std::vector<std::uint32_t> sessionModelIds(int source_id) const;

    // ---- Lifecycle -------------------------------------------------------

    // Call when a model is in the scene: a .ifcview load completed or a stream
    // ended. Adds the session model to the source, applies whatever state was
    // staged against the source id, and — for the first model only, and only
    // when no origin was set explicitly — runs the false-origin guess.
    void onModelLoaded(int source_id, std::uint32_t session_model_id);

    // A model that did not come from a JS source — the embedded sample, read
    // synchronously from MEMFS. It has no source id and so cannot carry a
    // per-model transform (a host that wants to place a model adds it as a
    // source), but it must still take part in the false-origin guess.
    // Otherwise a page showing the sample renders it unshifted, which for a
    // georeferenced model means out at its surveyor coordinates.
    void onModelLoadedWithoutSource(std::uint32_t session_model_id);

    // A session model left the scene (ViewportCore::removeObjects emptied it).
    // Its source keeps its other models and its staged state.
    void forgetModel(std::uint32_t session_model_id);

    // Drop all state. Pairs with ViewportCore::resetScene so a fresh
    // federation does not inherit the previous one's origin or transforms.
    void clear();

private:
    // Push the composed false-origin matrix; every model recomposes against it.
    void applyFalseOrigin();
    // Push one model's composed transform. No-op until the model has loaded,
    // since composing needs its georef.
    void applyModelTransformation(int source_id);
    // Position + grid-north heading that puts the first model near the origin
    // instead of out at its surveyor coordinates. False when the model cannot
    // give one.
    bool guessFalseOriginFrom(std::uint32_t session_model_id);

    struct ModelState {
        std::vector<std::uint32_t> session_model_ids;
        std::string         name;
        ModelTransformation transformation;
        bool                has_transformation = false;
        Eigen::Matrix4d     matrix = Eigen::Matrix4d::Identity();
        bool                has_matrix = false;
    };

    ViewportCore&                      core_;
    FederationConfig                   config_;
    FederatedFalseOrigin               false_origin_;
    // The last guess, kept while an explicit origin replaces it.
    FederatedFalseOrigin               guessed_origin_;
    bool                               false_origin_explicit_ = false;
    bool                               guessed_false_origin_  = false;
    Eigen::Matrix4d                    origin_matrix_ = Eigen::Matrix4d::Identity();
    bool                               has_origin_matrix_ = false;
    std::unordered_map<int, ModelState> models_;
};

#endif // WEBFEDERATION_H
