// This file was generated with the assistance of an AI coding tool.
//
// SelectionGroups / SelectionCycle: the levels a click can take (assembly,
// nested assembly, element, single mesh) and the Shift cycle through them.

#include "SelectionGroups.h"

#include <catch2/catch_test_macros.hpp>

#include <vector>

using Ids = SelectionGroups::Ids;
using Level = SelectionGroups::Level;

namespace {

// A crane (group 0) with a slewing unit (group 1) holding the jib (objects
// 5, 6, 7: one element drawn as three meshes) and the cab (8). The mast (1, 2)
// sits directly in the crane.
SelectionGroups crane() {
    SelectionGroups g;
    g.set(10, {
        { -1, { 1, 2 } },
        {  0, { 5, 6, 7, 8 } },
    });
    return g;
}

}  // namespace

TEST_CASE("an object outside any group has one level", "[selection-groups]") {
    SelectionGroups g;
    std::vector<Level> levels;
    REQUIRE(g.levelsFor(3, {}, levels) == 1);
    REQUIRE(*levels[0] == Ids{ 3 });
}

TEST_CASE("a composed element selects all its meshes first", "[selection-groups]") {
    SelectionGroups g;
    std::vector<Level> levels;
    g.levelsFor(6, { 7, 5, 6 }, levels);
    REQUIRE(levels.size() == 2);
    REQUIRE(*levels[0] == Ids{ 5, 6, 7 });
    REQUIRE(*levels[1] == Ids{ 6 });
}

TEST_CASE("levels go from the outermost assembly to the mesh", "[selection-groups]") {
    const SelectionGroups g = crane();
    std::vector<Level> levels;
    g.levelsFor(6, { 5, 6, 7 }, levels);
    REQUIRE(levels.size() == 4);
    REQUIRE(*levels[0] == Ids{ 1, 2, 5, 6, 7, 8 });
    REQUIRE(*levels[1] == Ids{ 5, 6, 7, 8 });
    REQUIRE(*levels[2] == Ids{ 5, 6, 7 });
    REQUIRE(*levels[3] == Ids{ 6 });
}

TEST_CASE("equal neighbouring levels collapse", "[selection-groups]") {
    SelectionGroups g;
    g.set(1, { { -1, { 4 } } });
    std::vector<Level> levels;
    REQUIRE(g.levelsFor(4, {}, levels) == 1);
}

TEST_CASE("bad parents become roots and clear() drops a key", "[selection-groups]") {
    SelectionGroups g;
    g.set(1, { { 1, { 1 } }, { 0, { 2 } } });   // a cycle: broken at group 0
    std::vector<Level> levels;
    g.levelsFor(2, {}, levels);
    REQUIRE(*levels.front() == Ids{ 1, 2 });
    g.clear(1);
    REQUIRE(g.empty());
}

TEST_CASE("Shift cycles down and wraps; holding Shift starts one down", "[selection-cycle]") {
    const SelectionGroups g = crane();
    std::vector<Level> levels;
    g.levelsFor(6, { 5, 6, 7 }, levels);

    SelectionCycle c;
    c.hover(6, levels, false);
    REQUIRE(c.index() == 0);
    REQUIRE(c.deepen());
    REQUIRE(c.index() == 1);
    REQUIRE_FALSE(c.deepen());
    c.cycle(); c.cycle(); c.cycle();
    REQUIRE(c.index() == 0);

    SelectionCycle held;
    held.hover(6, levels, true);
    REQUIRE(held.current() == Ids{ 5, 6, 7, 8 });
}

TEST_CASE("moving within the same assembly keeps the depth", "[selection-cycle]") {
    const SelectionGroups g = crane();
    std::vector<Level> a, b, other;
    g.levelsFor(6, { 5, 6, 7 }, a);
    g.levelsFor(7, { 5, 6, 7 }, b);
    g.levelsFor(99, {}, other);

    SelectionCycle c;
    c.hover(6, a, false);
    c.cycle(); c.cycle();
    REQUIRE(c.current() == Ids{ 5, 6, 7 });
    c.hover(7, b, false);
    REQUIRE(c.index() == 2);
    c.hover(99, other, false);
    REQUIRE(c.index() == 0);
}

TEST_CASE("objects of one assembly share its level", "[selection-groups]") {
    const SelectionGroups g = crane();
    std::vector<Level> a, b;
    g.levelsFor(1, {}, a);
    g.levelsFor(8, {}, b);
    REQUIRE(a.front() == b.front());   // the same list, not a copy

    SelectionCycle c;
    c.hover(1, a, false);
    REQUIRE_FALSE(c.hover(8, b, false));   // same highlighted level: no redraw
}

TEST_CASE("a plain click goes back to the top level", "[selection-cycle]") {
    const SelectionGroups g = crane();
    std::vector<Level> levels;
    g.levelsFor(6, { 5, 6, 7 }, levels);
    SelectionCycle c;
    c.hover(6, levels, false);
    c.cycle(); c.cycle();
    REQUIRE(c.top());
    REQUIRE(c.current() == Ids{ 1, 2, 5, 6, 7, 8 });
    REQUIRE_FALSE(c.top());
}
