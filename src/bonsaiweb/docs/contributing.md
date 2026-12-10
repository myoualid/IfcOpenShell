<!-- This file was generated with the assistance of an AI coding tool. -->

# Contributing

This page gives the rules of the code, the scripts that check them, the local dependencies and the release. [Architecture](architecture.md) gives the structure.

## The rules of the code

- **TypeScript, strict.** The library has no JavaScript file. No `any`.
- **Data and functions.** No classes, no `this`. A function takes the context first. A module keeps no state at the top level: no `let` or `var`, and no `new Map()` or `new Set()` there. What a context needs goes in the context; what a part needs for each context goes in a typed field of the context, as undo does with `context.undo`.
- **No side effects on import.** A top-level call is marked `/* @__PURE__ */`, so a bundler can drop the module.
- **One name for each thing.** The public API speaks of models by `modelId` and of elements by GlobalId. The viewer's numbers stay in `engine/`.
- **Internals are marked.** A field or a type that a user must not touch has `@internal` in its comment; the build strips it.
- **Every export has a comment.** TypeDoc writes the reference from it. Say what it does and what it returns.
- **Every code sample of the docs is a file.** See [Code samples](#code-samples).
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
| `npm run docs` | Writes `docs/reference/` with TypeDoc. It fails on an export with no comment. The reference is not in git: the publish workflow writes it |
| `npm run test:ui` | The three apps, the plugin page, the lessons of `docs/learn/`, `docs/examples/viewer.html` and each code sample in Microsoft Edge (Playwright). It builds the package first |
| `npm run check` | All of the above |

A change is ready when `npm run check` passes.

## Local dependencies

Three dependencies are local folders (`file:` in `package.json`), so `npm install` links them and keeps them:

| Package | Folder | Build it there with |
| --- | --- | --- |
| `@aeco-dev/ifcopenshell` | `../ts/aeco-ifcopenshell/package` | `npm run stage` in `../ts/ifcopenshell-wasm`, `npm run generate` and `npm run build` in `../ts/ifcopenshell-js`, then `npm run assemble` in `../ts/aeco-ifcopenshell` |
| `@aeco-dev/viewer` | `../ifcviewer-web/npm` | `ninja -C build-web` from the repository root ([README](../../ifcviewer-web/README.md)) |
| `@aeco-dev/gui` | `../../../drawUI-functions`, a checkout of the drawUI repository beside this one | `npm run build` |

`@aeco-dev/ifcopenshell` holds its wasm in `wasm/`: the import maps of the pages point into `node_modules/@aeco-dev/ifcopenshell/`. `npm run build` puts the gui into `dist/gui.js` and copies the viewer files into `dist/assets/viewer/`: an app installs neither of them.

## Release

The workflow `Publish @aeco-dev packages` (`.github/workflows/publish-aeco-dev-bonsaiweb.yml`) builds the four packages, tests Bonsai Web with them, and publishes them in this order: `@aeco-dev/ifcopenshell`, `@aeco-dev/viewer`, `@aeco-dev/gui`, `@aeco-dev/bonsaiweb`.

1. Set a new version in the `package.json` of each package that changed. Bonsai Web bundles the three others: a change in one of them also needs a new version of Bonsai Web, then `npm install` here.
2. Run the workflow on the branch with `publish` off. It builds only the packages whose version is not on npm, and takes the others from npm. It stops when a package changed and has no new version.
3. Merge into `aeco`, then run the workflow there with `publish` on. `docs` on also pushes this site to GitHub Pages.

## Commits

A commit has a subject of at most 50 characters, in the imperative. Its body says what changed and why, and says when an AI tool wrote the change.

## Code samples

Each ```ts block of `README.md`, `apps/README.md` and `docs/` is a file in `docs/examples/`. The lessons of `docs/learn/` have their own test.

1. Write the sample, for example `docs/examples/concepts/undo.ts`. Put the code that the page shows between `// tag::example` and `// end::example`. Put the checks after the end tag: `check( condition, message )` throws when a result is wrong.
2. In the page, put this line before an empty block:

   ```md
   <!-- example: concepts/undo -->
   ```

3. Run `node scripts/examples.mjs`. It writes the code of each sample into its block.

| Check | What it does |
| --- | --- |
| `npm test` | Each block is the code of its file. Each file is in a page. Each export of the package is in a sample. A `*.test.ts` sample runs in Vitest |
| `npm run typecheck` | Compiles each sample |
| `npm run test:ui` | Runs each sample in `docs/examples/index.html`, with `/model.ifc` (`apps/files/ifc/window_wall.ifc`) and the assets at `/bonsai/`. A sample of `headless/` runs in Node |
