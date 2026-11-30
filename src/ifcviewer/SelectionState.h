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

#ifndef WGPUSELECTIONSTATE_H
#define WGPUSELECTIONSTATE_H

#include <algorithm>
#include <cstdint>
#include <iterator>
#include <unordered_set>
#include <vector>

// CPU-side selection tracking. Mirrors src/ifcviewer/Selection.h shape but
// without Qt deps (kept pure stdlib so it can move into ifcviewer-core
// later without dragging Qt along).
//
// Two flavours of "selected":
//   - the multi-set (ids()): every object the user has Shift-added.
//   - active (activeId()): the *last* single-clicked object. UIs typically
//     use this to drive the properties panel; the renderer tints it
//     slightly more strongly than the rest of the multi-set.
//
// The GPU consumes a flat u32 array indexed by object_id: bit 0 = selected,
// bit 1 = active, bit 2 = hovered (the pre-selection a click would take).
// Sized to (max_object_id + 1) by the caller.
class SelectionState {
public:
    void clear() {
        if (ids_.empty() && active_ == 0) return;
        ids_.clear();
        active_ = 0;
        dirty_ = true;
    }

    // Replace the selection with a single object. id == 0 clears.
    void replace(uint32_t id) {
        ids_.clear();
        if (id != 0) ids_.insert(id);
        active_ = id;
        dirty_ = true;
    }

    void add(uint32_t id) {
        if (id == 0) return;
        ids_.insert(id);
        active_ = id;
        dirty_ = true;
    }

    void remove(uint32_t id) {
        if (id == 0) return;
        if (ids_.erase(id) == 0) return;
        if (active_ == id) {
            active_ = ids_.empty() ? 0 : *ids_.begin();
        }
        dirty_ = true;
    }

    void toggle(uint32_t id) {
        if (id == 0) return;
        if (ids_.count(id)) remove(id);
        else                add(id);
    }

    bool contains(uint32_t id) const { return ids_.count(id) > 0; }
    uint32_t activeId() const         { return active_; }
    // Named selectionIds() rather than ids() so bonsai's
    // `viewport_->selection().selectionIds()` compiles unchanged.
    const std::unordered_set<uint32_t>& selectionIds() const { return ids_; }
    size_t count() const              { return ids_.size(); }

    // The pre-selection highlight: what a click under the pointer would select.
    // Not part of the selection; only drawn.
    // It changes on every pointer move, so it has its own dirty flag: the
    // renderer patches only the changed entries (patchHoverFlags) instead of
    // rewriting the whole array.
    void setHover(const std::vector<uint32_t>& ids) {
        if (ids == hover_) return;
        hover_ = ids;
        hover_dirty_ = true;
    }
    const std::vector<uint32_t>& hoverIds() const { return hover_; }

    bool dirty() const      { return dirty_; }
    bool hoverDirty() const { return hover_dirty_; }
    // A full fillFlagsArray also flushes the hover.
    void markClean() {
        dirty_ = false;
        hover_dirty_ = false;
        hover_flushed_ = hover_;
    }

    // Update the hover bit in `flags` (as last filled) for the ids that left
    // or joined the hover, and return those ids ascending, so the caller can
    // upload just their entries. Hover lists are ascending (selection levels
    // are), so the two merge in one pass.
    std::vector<uint32_t> patchHoverFlags(std::vector<uint32_t>& flags) {
        for (uint32_t id : hover_flushed_) {
            if (id < flags.size()) flags[id] &= ~4u;
        }
        for (uint32_t id : hover_) {
            if (id != 0 && id < flags.size()) flags[id] |= 4u;
        }
        std::vector<uint32_t> touched;
        touched.reserve(hover_flushed_.size() + hover_.size());
        if (std::is_sorted(hover_.begin(), hover_.end()) &&
            std::is_sorted(hover_flushed_.begin(), hover_flushed_.end())) {
            std::set_union(hover_flushed_.begin(), hover_flushed_.end(),
                           hover_.begin(), hover_.end(), std::back_inserter(touched));
        } else {
            touched.insert(touched.end(), hover_flushed_.begin(), hover_flushed_.end());
            touched.insert(touched.end(), hover_.begin(), hover_.end());
            std::sort(touched.begin(), touched.end());
            touched.erase(std::unique(touched.begin(), touched.end()), touched.end());
        }
        while (!touched.empty() && touched.back() >= flags.size()) touched.pop_back();
        hover_flushed_ = hover_;
        hover_dirty_ = false;
        return touched;
    }

    // Fill `out` (sized to entries u32s) with bit-packed flags:
    //   bit 0 = selected (in ids_), bit 1 = active. out[0] is always 0
    //   because object_id 0 is the "miss" sentinel.
    void fillFlagsArray(std::vector<uint32_t>& out, uint32_t entries) const {
        out.assign(entries, 0);
        for (uint32_t id : ids_) {
            if (id < entries) out[id] |= 1u;
        }
        if (active_ != 0 && active_ < entries) out[active_] |= 2u;
        for (uint32_t id : hover_) {
            if (id != 0 && id < entries) out[id] |= 4u;
        }
    }

private:
    std::unordered_set<uint32_t> ids_;
    uint32_t                     active_ = 0;
    std::vector<uint32_t>        hover_;
    std::vector<uint32_t>        hover_flushed_;   // hover as last written to the flags
    bool                         dirty_  = false;
    bool                         hover_dirty_ = false;
};

#endif // WGPUSELECTIONSTATE_H
