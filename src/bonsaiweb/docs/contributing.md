<!-- This file was generated with the assistance of an AI coding tool. -->

# Contributing

The rules of the code, the scripts that check them, and how to build with local dependencies. [architecture.md](architecture.md) has the structure; [philosophy.md](philosophy.md) the principles.

## The rules of the code

- **TypeScript, strict.** The library has no JavaScript file. No `any`.
- **Data and functions.** No classes, no `this`. A function takes the project first. A module keeps no state at the top level: no `let` or `var`, and no `new Map()` or `new Set()` there. What a project needs goes in the project; what a part needs per project goes in `project.attached`.
- **No side effects on import.** A top-level call is marked `/* @__PURE__ */`, so a bundler can drop the module.
- **One name for each thing.** The public API speaks of models by `modelId` and of elements by GlobalId. The viewer's numbers stay in `engine/`.
- **Internals are marked.** A field or a type that a user must not touch has `@internal` in its comment; the build strips it.
- **Every export has a comment.** TypeDoc writes the reference from it. Say what it does and what it returns; a sample where it helps.
- **The UI follows the data.** A panel watches `saved` and `current` and changes them with operations. A signal is only for an occurrence.
- **Heavy code loads on use.** Code that needs ifcopenshell goes in `ifc/`; code that needs the gui goes behind `shell/load.ts`. A new optional dependency loads by dynamic import.
- **A new file** starts with `// This file was generated with the assistance of an AI coding tool.` when a tool wrote it.

## The scripts

| Script | What it does |
| --- | --- |
| `npm test` | The unit tests (Vitest), with the rules above in `tests/package/` |
| `npm run typecheck` | TypeScript, strict, on the library and the tests |
| `npm run lint`, `npm run lint:fix` | The code style |
| `npm run size` | Builds four real pages and checks what each downloads (`scripts/size-budget.json`); `-- --write` sets the budgets to the sizes now plus 10 % |
| `npm run docs`, `npm run docs:check` | Writes the reference with TypeDoc; the check fails on an export with no comment or a reference that is out of date |
| `npm run test:ui` | The example app in Microsoft Edge (Playwright). Run `npm run build:local` first |
| `npm run test:cdn` | `docs/examples/headless.html` on a release build; needs the dependency versions on npm |
| `npm run check` | All of the above but `test:cdn` |

A change is ready when `npm run build:local` and `npm run check` pass.

## Local dependencies

A local build uses whatever `node_modules` holds: the npm copies, or local checkouts you link in. `ifcopenshell` is linked to `../ts/ifcopenshell-js`; build its browser copy there with `npm run build:browser:local`. To also use a local viewer and gui, build them, then link all of them in one command (a second `npm link` drops the first one's links, and `npm install` drops them all):

```sh
npm link ../ifcviewer-web/npm <drawUI>/packages/gui <drawUI>/packages/layout
```

`npm run build` takes each version from `package-lock.json`, so links never leak into a release build. It warns for a linked package with no locked npm version: its URL then names the version in that checkout's `package.json`, which must be on npm.

## Commits

A commit has a subject of at most 50 characters, in the imperative. Its body says what changed and why, and says when an AI tool wrote the change.
