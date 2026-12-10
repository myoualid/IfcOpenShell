<!-- This file was generated with the assistance of an AI coding tool. -->

# Philosophy

These are the rules of the design. When two rules disagree, the first one wins.

1. **The data is correct.** A context that Bonsai Web saves opens in the desktop BonsaiViewer. An IFC file that it changes stays a valid IFC file.
2. **A page pays only for what it uses.** A page that only shows a model downloads no undo, no storage, no GUI and no IfcOpenShell.
3. **It is fast.** The viewer draws from a cached `.ifcview`. IFC data loads on first use.
4. **It is simple.** Data, functions and one entry.

## The rules of the code

| Rule | Meaning | Check |
| --- | --- | --- |
| Data and functions | No classes, no `this`, no `any`. A function takes the context first. A module keeps no state | ESLint |
| No side effects | No code runs when a module loads | `"sideEffects": false`, `npm run size` |
| One entry | `import { … } from '@aeco-dev/bonsaiweb'` gives all parts | `exports` in `package.json` |
| Load on use | IfcOpenShell, the GUI, the panels and zip code load by dynamic import | `npm run size` |
| One id for each thing | A model is its `modelId`. An element is its GlobalId. The numbers of the viewer stay in the engine | Code review |
| The UI follows the data | A panel watches the context and changes it with functions. It keeps no copy | Browser tests: a panel is correct after undo and after an open |
| Signals are for occurrences | A signal tells that something occurred. A value is in the context | Code review |
| Each export has a comment | The reference comes from the comments | `npm run docs` fails on an export with no comment |
| The doc samples run | Each TypeScript sample of the docs is a file that a test runs. The samples use each export | `tests/package/docs.test.ts`, `tests/browser/ui/samples.spec.mjs` |

## What Bonsai Web is not

- It is not a renderer. The viewer is the C++ core of BonsaiViewer, compiled to WebAssembly.
- It is not an IFC library. IfcOpenShell is the IFC library. Bonsai Web gives the IFC functions that a viewer needs.
- It is not a GUI kit. The shell is optional. A page can use its own GUI.
