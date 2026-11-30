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

#ifndef SELECTIONGROUPS_H
#define SELECTIONGROUPS_H

// Assembly-aware selection. A click picks one object_id; this turns it into
// the list of things the user could mean, from the outside in:
//
//   the outermost assembly   (a crane)
//   ... nested assemblies    (its slewing unit)
//   the element              (every object_id drawn for one product: a
//                             "composed" mesh, e.g. a jib made of 12 meshes)
//   the single object_id     (one of those meshes)
//
// Equal neighbouring levels collapse, so a plain wall gives one level.
// A click selects level 0; Shift cycles deeper, like Revit's Tab.
//
// Assemblies come from the host (IfcRelAggregates, or any grouping it likes)
// as a tree of groups per key (a source id). The element level comes from the
// model's element table and is passed in by the caller. Pure stdlib, no GPU.

#include <algorithm>
#include <cstdint>
#include <map>
#include <memory>
#include <unordered_map>
#include <utility>
#include <vector>

class SelectionGroups {
public:
    struct Group {
        int                        parent = -1;  // index into the same list, -1 = root
        std::vector<std::uint32_t> objects;      // object_ids directly in this group
    };
    using Ids = std::vector<std::uint32_t>;
    // One level, sorted ascending. Shared: an assembly's ids are collected
    // once and every object in it hands out the same list, so the pointer
    // moving across a 100k-object assembly neither copies nor re-sorts it.
    using Level = std::shared_ptr<const Ids>;

    // Replace the groups of `key`. A parent index out of range (or one that
    // would make a cycle) is treated as a root.
    void set(int key, std::vector<Group> groups) {
        Tree t;
        t.groups = std::move(groups);
        const int n = int(t.groups.size());
        t.children.assign(std::size_t(n), {});
        t.subtrees.assign(std::size_t(n), nullptr);
        for (int i = 0; i < n; ++i) {
            int& p = t.groups[std::size_t(i)].parent;
            if (p < 0 || p >= n || p == i || reachesSelf(t.groups, i)) p = -1;
            if (p >= 0) t.children[std::size_t(p)].push_back(i);
            for (std::uint32_t id : t.groups[std::size_t(i)].objects)
                if (id != 0) t.owner.emplace(id, i);   // first group wins
        }
        if (n == 0) trees_.erase(key);
        else        trees_[key] = std::move(t);
    }

    // Drop the groups of `key`; a negative key drops all of them.
    void clear(int key) {
        if (key < 0) trees_.clear();
        else         trees_.erase(key);
    }

    bool empty() const { return trees_.empty(); }

    // The levels under `object_id`, outermost first. `element` is every
    // object_id of the product `object_id` belongs to (empty or {object_id}
    // when it has a single mesh). Never empty for a non-zero id: the last
    // level is always {object_id}.
    std::size_t levelsFor(std::uint32_t object_id, Ids element,
                          std::vector<Level>& out) const {
        out.clear();
        if (object_id == 0) return 0;
        for (const auto& [key, t] : trees_) {
            auto it = t.owner.find(object_id);
            if (it == t.owner.end()) continue;
            std::vector<int> chain;   // innermost first
            for (int g = it->second; g >= 0; g = t.groups[std::size_t(g)].parent)
                chain.push_back(g);
            for (auto g = chain.rbegin(); g != chain.rend(); ++g)
                push(out, t.subtree(*g));
            break;
        }
        if (element.size() > 1) push(out, normalised(std::move(element)));
        push(out, std::make_shared<const Ids>(Ids{ object_id }));
        return out.size();
    }

private:
    struct Tree {
        std::vector<Group>                    groups;
        std::vector<std::vector<int>>         children;
        std::unordered_map<std::uint32_t,int> owner;      // object_id -> group
        mutable std::vector<Level>            subtrees;   // filled on first use

        const Level& subtree(int root) const {
            Level& cached = subtrees[std::size_t(root)];
            if (cached) return cached;
            Ids ids;
            std::vector<int> stack{ root };
            while (!stack.empty()) {
                const int g = stack.back();
                stack.pop_back();
                const auto& objs = groups[std::size_t(g)].objects;
                ids.insert(ids.end(), objs.begin(), objs.end());
                for (int c : children[std::size_t(g)]) stack.push_back(c);
            }
            cached = normalised(std::move(ids));
            return cached;
        }
    };

    static bool reachesSelf(const std::vector<Group>& groups, int start) {
        int g = groups[std::size_t(start)].parent;
        for (std::size_t steps = 0; g >= 0 && g < int(groups.size()) && steps <= groups.size(); ++steps) {
            if (g == start) return true;
            g = groups[std::size_t(g)].parent;
        }
        return false;
    }

    // Sorted, de-duplicated, without 0 (the miss sentinel).
    static Level normalised(Ids ids) {
        std::sort(ids.begin(), ids.end());
        ids.erase(std::unique(ids.begin(), ids.end()), ids.end());
        if (!ids.empty() && ids.front() == 0) ids.erase(ids.begin());
        return std::make_shared<const Ids>(std::move(ids));
    }

    // Append a level unless it is empty or equals the previous one.
    static void push(std::vector<Level>& out, Level level) {
        if (level->empty()) return;
        if (!out.empty() && (out.back() == level || *out.back() == *level)) return;
        out.push_back(std::move(level));
    }

    std::map<int, Tree> trees_;
};

// The hover state behind Shift cycling: which object the pointer is on, its
// levels, and which level a click would take.
class SelectionCycle {
public:
    using Ids   = SelectionGroups::Ids;
    using Level = SelectionGroups::Level;

    // The pointer is now on `object_id` with these levels. Moving within the
    // same outermost level (another mesh of the same crane) keeps the chosen
    // depth; anywhere else starts again at the top, or one below it while
    // Shift is held. Returns true when the previewed level changed.
    bool hover(std::uint32_t object_id, std::vector<Level> levels, bool deep) {
        const Level before = currentLevel();
        const bool same_root = !levels_.empty() && !levels.empty() &&
                               sameLevel(levels_.front(), levels.front());
        object_ = object_id;
        levels_ = std::move(levels);
        if (!same_root) index_ = 0;
        if (deep && index_ == 0) index_ = 1;
        clampIndex();
        return !sameLevel(currentLevel(), before);
    }

    // New levels for the same object (an element table arrived). Keeps the depth.
    bool refresh(std::vector<Level> levels) {
        const Level before = currentLevel();
        levels_ = std::move(levels);
        clampIndex();
        return !sameLevel(currentLevel(), before);
    }

    void clear() { object_ = 0; levels_.clear(); index_ = 0; }

    // One level deeper, wrapping back to the top after the last.
    bool cycle() {
        if (levels_.size() < 2) return false;
        index_ = (index_ + 1) % int(levels_.size());
        return true;
    }

    // At the top, go one level down; elsewhere stay. Used when Shift goes down,
    // so Shift+click without any tapping still reaches below the assembly.
    bool deepen() {
        if (index_ != 0 || levels_.size() < 2) return false;
        index_ = 1;
        return true;
    }

    // Back to the top level (after a plain click).
    bool top() {
        if (index_ == 0) return false;
        index_ = 0;
        return true;
    }

    std::uint32_t object() const { return object_; }
    int           index()  const { return index_; }
    int           count()  const { return int(levels_.size()); }
    const std::vector<Level>& levels() const { return levels_; }
    const Ids& current() const {
        static const Ids none;
        return levels_.empty() ? none : *levels_[std::size_t(index_)];
    }

private:
    Level currentLevel() const { return levels_.empty() ? nullptr : levels_[std::size_t(index_)]; }

    // Shared levels compare by pointer; only equal sizes fall back to the ids.
    static bool sameLevel(const Level& a, const Level& b) {
        if (a == b) return true;
        if (!a || !b || a->size() != b->size()) return false;
        return *a == *b;
    }

    void clampIndex() {
        if (levels_.empty()) index_ = 0;
        else index_ = std::min(index_, int(levels_.size()) - 1);
    }

    std::uint32_t      object_ = 0;
    std::vector<Level> levels_;
    int                index_  = 0;
};

#endif // SELECTIONGROUPS_H
