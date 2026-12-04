<!-- This file was generated with the assistance of an AI coding tool. -->

# Philosophy

Bonsai Web is a library for the AECO industry: architecture, engineering, construction and operations. Its users open models, check them, change them and send them on. This page gives the principles of the library in order. When two principles disagree, the first one wins.

## The priorities

1. **The data is correct.** A project that Bonsai Web saves opens in the desktop BonsaiViewer, and an IFC file it changes stays a valid IFC file. The `.ifcfed` format does not change for the web.
2. **What a page does not use costs nothing.** A page that only shows a model downloads no undo, no storage, no GUI and no IFC library.
3. **It is fast.** The viewer draws from a cached `.ifcview`, IFC data loads on first use, and the UI follows only the parts of the data it shows.
4. **It is simple.** Data, functions, and one entry. A user learns four ideas ([getting-started.md](getting-started.md)) and then reads the reference.

## The principles

Each principle has a test or a script that fails when the code breaks it. `npm run check` runs them all.

| Principle | What it means | Kept by |
| --- | --- | --- |
| Data and functions | No classes, no `this`, no `any`. A function takes the project first. A module keeps no state: what a project needs is in the project | `tests/package/guards.test.ts` |
| No side effects on import | No top-level code runs when a module loads, so a bundler can drop any module a page does not use | `guards.test.ts`: every top-level call is `/* @__PURE__ */`; `package.json` has `"sideEffects": false` |
| One entry | `import { … } from '@aeco-dev/bonsaiweb'` gives every part. There are no sub-paths to learn | `tests/package/package.test.ts` |
| Pay for what you use | An optional part costs its bytes only where a page calls it. ifcopenshell, the GUI, the panels and zip code load by dynamic import | `npm run size`: four real pages, each within its budget and without the code of the parts it does not use |
| One name for each thing | A model is its `modelId`. An element is its GlobalId. The numbers of the viewer stay inside the engine | `tests/package/declarations.test.ts`: the public types name no `objectId` or `sourceId` |
| The UI follows the data | `project.saved` is what the files hold, `project.current` is what is true now. A panel shows them with `subscribe` and changes them with functions. It keeps no copy | The browser tests (`npm run test:ui`): a panel is right after undo and after an open |
| Signals are for occurrences | A signal says that something happened: a model was drawn, a save was written. A value is never a signal | Code review; `SIGNALS` lists each signal and what it means |
| Engine internals stay internal | The engine's fields and the viewer's handles are `@internal`. The build strips them from the declarations | `declarations.test.ts`: the built declarations compile alone |
| Every export is documented | Each function, type and constant has a comment, and the reference is written from them | `npm run docs:check`: TypeDoc fails on an export with no comment, and on a reference that is out of date |
| The docs compile | Each TypeScript sample in the guides is type-checked against the code | `tests/package/docs.test.ts` |
| Operations are values | A button or a plugin takes the operation itself (`objectSetColor`), so a bundler sees what a page uses and TypeScript checks the arguments | `tests/operations/operations.test.ts`: each operation is exported under its id |

## What the library is not

- It is not a renderer. The viewer is `@aeco-dev/viewer`, the same C++ core as the desktop BonsaiViewer, compiled to WebAssembly.
- It is not an IFC library. IFC data is ifcopenshell; Bonsai Web gives the helpers a viewer needs (property sets, the spatial tree, georeferencing) and loads ifcopenshell only when a page uses them.
- It is not a GUI kit. The shell is one caller of the functions, as a script or a test is. A page can use its own GUI.
