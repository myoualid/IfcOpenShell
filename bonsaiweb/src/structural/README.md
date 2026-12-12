<!-- This file was generated with the assistance of an AI coding tool. -->

# structural

The structural analysis model of an IFC file. The IFC code is in `src/ifc/structural.ts`. It uses ifcopenshell `api/structural`, `api/group`, `api/attribute`, `util/structural`, `util/placement` and `util/unit`.

## Local code

Some functions fail in the JavaScript build of ifcopenshell. `src/ifc/structural.ts` has local code for them. Remove the local code when the transpiler gives a function that works.

| Local code | It replaces | Why |
| --- | --- | --- |
| `modelItems` | `util.structural.get_model_items` | The ordered set (`dict`) becomes `{}` with no `set` |
| `combinationFactors` | `util.structural.get_combination_factors`, so also `get_model_load_cases` | `factors.get( related, 0.0 ) + factor` is not transpiled |
| `casesOf` | `util.structural.get_activity_load_cases` | The ordered set (`dict`) becomes `{}` |
| `removeLoadCase` | `api.structural.remove_structural_load_case` | It calls `get_combination_factors` |
| `setSupport` (a new support) | `api.structural.add_structural_boundary_condition` | `_get_held_stiffnesses` is not transpiled |

IfcOpenShell has no function for these, so `src/ifc/structural.ts` has its own code:

| Local code | What it does |
| --- | --- |
| `sectionProperties` | The area, second moments and moduli of a profile from its dimensions (`util.shape` needs the geometry engine) |
| `writeResults`, `resultEntities` | Writes and removes result groups, reactions and their loads (no `api.structural` function writes results) |

The analysis (`solve.ts`: `analysisFrame`, `analyse`, `combineResults`; `frame3dd.ts`: the input and output files of Frame3DD), the combinations (`combinations.ts`), the checks (`checks.ts`) and the report (`report.ts`) are plain data: no IFC code.

`util.structural.get_global_axes` and `get_true_length_factor` also fail. The module does not use them: it reads the values of each load as the file gives them.
