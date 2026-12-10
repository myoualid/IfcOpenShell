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

#ifndef WGPUVISIBILITYSTATE_H
#define WGPUVISIBILITYSTATE_H

#include <cstdint>
#include <unordered_set>

// CPU-side per-element visibility. Mirrors src/ifcviewer/Visibility.h shape
// but pure stdlib so it can move into ifcviewer-core later.
//
// Consulted in cullModelCpuCompute: instances whose object_id is hidden or
// removed are dropped from the visible-draws list entirely (no GPU work, no
// triangle in the depth buffer, no pick hit). A removed object is out of the
// scene for good: show and clear (show all) do not bring it back, hide does
// not list it, and only forget (its model left the scene) drops the record. Concurrent reads
// from multiple cull worker threads are safe as long as no mutations
// happen during render — which is the case here (input handlers
// requestUpdate after mutating, render then reads).
class VisibilityState {
public:
    // True for a hidden or a removed object: either way it is not drawn.
    bool isHidden(uint32_t object_id) const {
        return hidden_ids_.count(object_id) > 0 || isRemoved(object_id);
    }

    bool isRemoved(uint32_t object_id) const {
        return !removed_ids_.empty() && removed_ids_.count(object_id) > 0;
    }

    void hide(uint32_t object_id) {
        if (object_id == 0 || isRemoved(object_id)) return;
        hidden_ids_.insert(object_id);
    }

    void remove(uint32_t object_id) {
        if (object_id == 0) return;
        hidden_ids_.erase(object_id);
        removed_ids_.insert(object_id);
    }

    void forget(uint32_t object_id) { removed_ids_.erase(object_id); }
    void clearRemoved() { removed_ids_.clear(); }

    void show(uint32_t object_id) {
        hidden_ids_.erase(object_id);
    }

    void clear() { hidden_ids_.clear(); }

    size_t hiddenCount() const { return hidden_ids_.size(); }
    const std::unordered_set<uint32_t>& hiddenIds() const { return hidden_ids_; }

private:
    std::unordered_set<uint32_t> hidden_ids_;
    std::unordered_set<uint32_t> removed_ids_;
};

#endif // WGPUVISIBILITYSTATE_H
