<!-- This file was generated with the assistance of an AI coding tool. -->

# IFC Library Editor: specification

An editor for the types, profiles, materials and geometry of any `.ifc` file, like the Revit
family editor. It runs as a work mode in Bonsai Web, and headless (operators with no GUI, or the
core with no viewer).

## 1. Starting point: the ConstructionProtocol equipment library

The ConstructionProtocol library (`ConstructionProtocol/equipment/`, `lib/equipment/`) is a
**generator**, not an IFC editor:

```text
equipment/<group>/<id>.equipment.json  ──▶  lib/equipment/engine.mjs  ──▶  IFC (ifcopenshell JS)  ──▶  headless Bonsai
   parameters · variants · derived (expressions)      expression.mjs, solids.mjs           SiteModel (LOG psets)      app/library.html
   parts → joints → items (box, member, extrude…)
   components/*.component.json (nested parts, like nested families)
```

What we can reuse as is:

- The expression language (`expression.mjs`): parsed, never `eval`ed.
- Parameter resolution: default < variant < override < plan field.
- The parts → joints → items tree, and components (nested families).
- The browser loop of `app/library/library.js`: change a parameter, rebuild the IFC, then
  `project.clear` and `model.load` in headless Bonsai.

What we must change:

- **The JSON is the master copy.** The viewer never sees it, so the tool cannot open an
  arbitrary `.ifc` and edit it.
- **It is tied to site logistics.** `SiteModel` assumes the LOG ontology, `LOG_` psets and
  site placement.

The transpiled ifcopenshell JS API (`ts/ifcopenshell-js/dist/browser/python/api/`) already has
the editing functions the editor needs:

| API | Functions |
|---|---|
| `profile` | `add_parameterized_profile`, `add_arbitrary_profile`, `add_arbitrary_profile_with_voids`, `edit_profile`, `copy_profile`, `remove_profile` |
| `material` | `add_material`, `add_material_set`, `add_layer`, `add_profile`, `add_constituent`, `edit_layer_usage`, `edit_profile_usage`, `reorder_set_item`, `set_shape_aspect_constituents`, `assign_material`… |
| `geometry` | `add_profile_representation`, `add_boolean`, `add_shape_aspect`, `add_mesh_representation`, `map_representation`, `copy_representation`, `clip_solid`… |
| `style` | `add_surface_style`, `add_surface_textures`, `assign_item_style`, `assign_material_style`… |
| `type` | `assign_type`, `map_type_representations` |
| `project` | `append_asset`, `assign_declaration`, `create_file` |
| `library`, `constraint`, `pset`, `pset_template`, `classification` | Library references, metrics and objectives, property sets and templates |

## 2. Architecture

### 2.1 The IFC is the master copy

The editor reads and writes IFC entities directly. A parametric definition is an **optional
layer** stored in the IFC (for example JSON in an `ACG_Parametric` pset on the type), and the
baked geometry is always written. Any IFC tool sees valid geometry; our editor can regenerate it
from the parameters.

### 2.2 One core, three ways to ship it

| Layer | What it is | Who uses it |
|---|---|---|
| **`@aeco-dev/ifc-library` (core)** | Isomorphic (node and browser). Library model, command layer with undo, the parametric engine taken out of ConstructionProtocol without LOG/SiteModel, validation, sandbox | CLI, scripts, agents, any custom UI |
| **Bonsai Web module `bim.library`** | `operators.js` registers `Library.*` operators; `ui.js` adds panels; a `Library` entry in `workModes` (`app/configuration/config.ribbon.js`) | The full Shell: a new work mode |
| **Headless** | The same commands without `ui.js`: `bonsai.ops.run( 'library.layerEdit', { args: { … } } )`. Or the core alone, with no viewer | Teams that build their own UI |
| **Standalone app** | `library-editor.html`: headless Bonsai and its own chrome (or the Shell with library modules only). Static site or PWA; optional Tauri desktop build | End users |

```text
            ┌──────────────── standalone app / custom UI ────────────────┐
            │                                                            │
 Bonsai Web Shell ── work mode "Library" ── bim.library/ui.js            │
            │                                                            │
 headless Bonsai ─── bonsai.ops.run( 'library.*' ) ── library/operations.js ◀──┘
            │
 node / CLI / agent ─────────────────────── @aeco-dev/ifc-library (core)
                                                 │
                                          ifcopenshell JS (api.*, util.*)
```

### 2.3 Editing model: sandbox, like "Edit family / Load into project"

1. Pick a type in the project (or in a library file).
2. `project.append_asset` copies the type and its dependencies (profiles, materials, styles,
   representation maps, psets) into a small **sandbox IFC**.
3. Edit the sandbox. Each command rebuilds and reloads only the sandbox, which is fast because
   the file is small.
4. **Load into project** writes the type back with `append_asset`, replaces the old type, and
   updates its occurrences.

After the first load, an edit draws again only the products it changed: `core/changes.js` finds
them and `bonsai.tool.Viewer.redraw` meshes them and swaps them in the viewer.

### 2.4 Commands and undo

Every edit is an operator (`static undoable = true`). In the sandbox, undo can keep a snapshot
of the file per step; in a project file it needs inverse commands.

## 3. Features by phase

Status of the first pass: `[x]` done and tested, `[~]` partly done (the note says what is missing),
`[ ]` not started. Tests: `npm test` in `bonsaiweb-addons/` (`tests/library.test.mjs`).

### Phase 0: Foundations

- [x] Expression language ported (`core/expression.js`). The engine is rewritten as `core/parametric.js`
      (parts, joints, components, `for`/`let`/`if`), with no SiteModel or LOG dependency.
- [~] ConstructionProtocol still uses its own `lib/equipment`; its definitions import into the library
      (all 65 definitions, 1,503 items). Switching CP over to this core is not done.
- [x] Command layer: ~95 commands (`core/commands.js`), snapshot undo/redo (`core/state.js`).
- [x] Open and save IFC2X3, IFC4 and IFC4X3 (`core/runtime.js`).
- [x] Sandbox open and commit (`core/assets.js`; replaces `append_asset`, which the JS build cannot run).
- [x] Library addon: `Library` work mode, `Library.*` operators (headless too).
- [x] Smoke tests of the JS API. Gaps worked around: `add_profile_representation`, `append_asset`,
      ShapeBuilder with profile entities, `edit_pset` list values, pset templates in the browser.

### Phase 1: Browse and inspect (read-only)

- [x] Library tree: types by class, profiles, materials, sets, pset templates, classifications, libraries.
- [x] Occurrence counts, "where used" (profiles), unused items and purge.
- [x] Isolated 3D preview of a type in the sandbox (Bonsai viewer).
- [ ] Thumbnails.
- [x] Search and filters (browser panel).

### Phase 2: Non-geometric editing

- [x] Types: create, duplicate, rename, delete, change class, attributes.
- [x] Psets and Qtos; pset templates (create, add properties, apply).
- [x] Materials: create, edit, copy, delete; category; material psets.
- [x] Surface styles: colour and transparency. Textures: not done.
- [x] Layer, profile and constituent sets: add, edit, reorder, remove items; assign; layer and profile usages.
- [x] Classification references.
- [x] Batch pset editing across several types.

### Phase 3: Profiles

- [x] Every `IfcParameterizedProfileDef` class (14), with outlines for previews.
- [~] Arbitrary profiles with voids; a click-to-add-points sketcher with grid snap. No arcs or dimensions yet.
- [x] Composite and derived (mirror, move, rotate, scale) profiles.
- [~] Catalogue: EU IPE, HEA, HEB, SHS/RHS, CHS. US sections: not done.
- [x] Swap a profile everywhere it is used.

### Phase 4: Geometry composition

- [x] Representation tree per type (any context), items described and editable.
- [x] Items: extrusion, box, cylinder, revolution, swept disk, sweep along a path, plan curves.
- [~] Booleans (difference, union, intersection, split back). Half-space clipping: not done.
- [~] Mesh import: OBJ and ASCII STL. glTF: not done.
- [ ] Move, turn and resize by buttons, arrow keys or drag gizmos (the Family Editor had buttons and arrow keys).
- [x] Nested families (mapped items); nested types travel with the type between files.
- [x] Style per item (from a material's colour); shape aspects.
- [x] 2D plan symbols (Plan context).
- [x] Levels of detail: `Body@coarse`, `Body@medium`, `Body@fine` (target scales); copy between them.

### Phase 5: Parameters and constraints

- [x] Typed parameters: length, angle, number, integer, boolean, enum, string, array, point, path.
- [~] Type and instance parameters. Instance values are stored per occurrence; building an occurrence's
      own geometry from them is not done.
- [x] Formulas, derived values, ranges, conditions, repeats, constants, components with their own scope.
- [x] Parameters drive item fields, profile dimensions, placements and layer thicknesses.
- [x] Type catalogue: build or update one type per row; CSV import and export; save a row.
- [x] Parameter values mirrored to `ACG_Parameters` (any tool can read them).
- [ ] Binding through `IfcMetric` constraints.
- [x] Flex test.
- [ ] Reference planes, locked dimensions, constraint solver.
- [~] Joints (REVOLUTE, PRISMATIC) are evaluated at their values; no kinematics editing.
- [x] Make an existing type parametric ("lift": extrusion depths, profile dimensions, layer thicknesses).

### Phase 6: Library management and interop

- [x] `IfcProjectLibrary`: declare, undeclare, library information (name, version, publisher).
- [x] Import types from other library files, reusing contexts and same-named materials.
- [x] Replace a type and re-map its occurrences (sandbox commit, merge).
- [x] Diff and merge two libraries.
- [~] Checks: names, duplicates, empty geometry, layer thicknesses, profile dimensions, flex failures,
      unused items. IDS and manifold checks: not done.
- [~] Exports: IFC, JSON, and a "showroom" IFC (one occurrence of each type). ifcZIP and glTF: not done.
- [ ] IFC2X3 → IFC4 migration.
- [x] ConstructionProtocol equipment: all 65 definitions import, with components, cones and rings.
      Lattices and arrays are skipped (7 items).

### Phase 7: Automation and packaging

- [x] `ifclib` CLI: `new`, `run`, `batch` (with `$name` references), `validate`, `import`, `diff`,
      `equipment`, `catalogue`.
- [x] JSON command protocol: every command takes and returns plain JSON (CLI, operators, agents).
- [x] Custom front-ends: the core runs alone (`library/ifc-library.js`). The Family Editor is one, now its own application.
- [ ] Shared libraries through Dropbox.

## 4. Risks to check in Phase 0

| Risk | Check |
|---|---|
| Some transpiled API functions (`add_profile_representation`, `append_asset`…) may be untested in JS | One smoke test per function the editor uses |
| A full rebuild and reload is too slow for large project files | Only the changed products are drawn again (`changedProducts`, `bonsai.tool.Viewer.redraw`) |
| IFC has no native parametrics | The baked geometry is the real geometry; the parametric JSON is extra information |
| Undo on a live wasm file | Snapshots in the sandbox; inverse commands in project files |
