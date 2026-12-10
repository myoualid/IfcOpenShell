<!-- This file was generated with the assistance of an AI coding tool. -->

# Contributing

The rules of the code, the scripts that check them, and how to build with local dependencies. [architecture.md](architecture.md) has the structure; [philosophy.md](philosophy.md) the principles.

## The rules of the code

- **TypeScript, strict.** The library has no JavaScript file. No `any`.
- **Data and functions.** No classes, no `this`. A function takes the context first. A module keeps no state at the top level: no `let` or `var`, and no `new Map()` or `new Set()` there. What a context needs goes in the context; what a part needs for each context goes in a typed field of the context, as undo does with `context.undo`.
- **No side effects on import.** A top-level call is marked `/* @__PURE__ */`, so a bundler can drop the module.
- **One name for each thing.** The public API speaks of models by `modelId` and of elements by GlobalId. The viewer's numbers stay in `engine/`.
- **Internals are marked.** A field or a type that a user must not touch has `@internal` in its comment; the build strips it.
- **Every export has a comment.** TypeDoc writes the reference from it. Say what it does and what it returns. A comment has no code sample: samples are in the guides, where `tests/package/docs.test.ts` compiles them.
- **The UI follows the data.** A panel watches the context and changes it with operations. A signal is only for an occurrence.
- **Heavy code loads on use.** Code that needs ifcopenshell goes in `ifc/`; code that needs the gui goes behind `shell/load.ts`. A new optional dependency loads by dynamic import.
- **A new file** starts with `// This file was generated with the assistance of an AI coding tool.` when a tool wrote it.

## The scripts

| Script | What it does |
| --- | --- |
| `npm test` | The unit tests (Vitest), with the rules above in `tests/package/` |
| `npm run typecheck` | TypeScript, strict, on the library and the tests |
| `npm run lint`, `npm run lint:fix` | The code style |
| `npm run size` | Builds the package and checks what the entry downloads at once: one budget (`BUDGET` in `scripts/size.mjs`), and no dependency, IFC layer or shell at once |
| `npm run docs` | Writes `docs/reference/` with TypeDoc. It fails on an export with no comment. The reference is not in git: the docs workflow writes it |
| `npm run test:ui` | The three apps, the plugin page, the lessons of `docs/learn/` and `docs/examples/viewer.html` in Microsoft Edge (Playwright). It builds the package first |
| `npm run check` | All of the above |

A change is ready when `npm run check` passes.

## Local dependencies

The build, the tests and the pages use whatever `node_modules` holds: the npm copies, or local checkouts you link in. `ifcopenshell` is linked to `../ts/ifcopenshell-js`; build it there with `npm run build`. It has its own `@ifcopenshell/wasm`, so the import maps of the pages point into `node_modules/ifcopenshell/node_modules/`. To also use a local viewer and gui, build them, then link all of them in one command (a second `npm link` drops the first one's links, and `npm install` drops them all):

```sh
npm link ../ifcviewer-web/npm <drawUI>/packages/gui <drawUI>/packages/layout
```

`npm run build` takes each version from `package-lock.json`, so links never leak into a release build. It warns for a linked package with no locked npm version: its URL then names the version in that checkout's `package.json`, which must be on npm.

## Commits

A commit has a subject of at most 50 characters, in the imperative. Its body says what changed and why, and says when an AI tool wrote the change.
