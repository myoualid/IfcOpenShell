<!-- This file was generated with the assistance of an AI coding tool. -->

# Release

This page tells how the four `@aeco-dev` packages and the Bonsai Web site are built, tested and published. All of it occurs in GitHub Actions in `myoualid/IfcOpenShell`, from the branch `aeco`.

| Package | Source |
| --- | --- |
| [`@aeco-dev/ifcopenshell`](https://www.npmjs.com/package/@aeco-dev/ifcopenshell) | `src/ts/aeco-ifcopenshell`: the JS API of `src/ts/ifcopenshell-js` and the native wasm |
| [`@aeco-dev/viewer`](https://www.npmjs.com/package/@aeco-dev/viewer) | `src/ifcviewer-web/npm`: the WebGPU viewer |
| [`@aeco-dev/gui`](https://www.npmjs.com/package/@aeco-dev/gui) | `myoualid/drawui`, branch `main` |
| [`@aeco-dev/bonsaiweb`](https://www.npmjs.com/package/@aeco-dev/bonsaiweb) | This folder. It bundles the three others |

The site is at <https://myoualid.github.io/IfcOpenShell/bonsaiweb/>.

## Workflows

| Workflow | File | What it does |
| --- | --- | --- |
| [Publish @aeco-dev packages](https://github.com/myoualid/IfcOpenShell/actions/workflows/publish-aeco-dev-bonsaiweb.yml) | `.github/workflows/publish-aeco-dev-bonsaiweb.yml` | Builds the packages, tests Bonsai Web with them, packs them. With `publish` on, it publishes them to npm. With `docs` on, it pushes the site to the branch `gh-pages` |
| [Publish @aeco-dev packages from a run](https://github.com/myoualid/IfcOpenShell/actions/workflows/publish-aeco-dev-from-run.yml) | `.github/workflows/publish-aeco-dev-from-run.yml` | Publishes the packages that an earlier run of the first workflow built, with no new build. Input: the id of that run |
| [Build IfcOpenShell Native WASM](https://github.com/myoualid/IfcOpenShell/actions/workflows/build-ifcopenshell-native-wasm.yml) | `.github/workflows/build-ifcopenshell-native-wasm.yml` | Builds the wasm and runs its I/O tests. The first workflow calls it |
| [Build @aeco-dev/viewer](https://github.com/myoualid/IfcOpenShell/actions/workflows/build-ifcviewer-web.yml) | `.github/workflows/build-ifcviewer-web.yml` | Builds the viewer. The first workflow calls it |

`.github/scripts/aeco-dev-check.mjs` tells the first workflow what to build:

- A package is built only when npm does not have the version in its `package.json`. The others come from npm. When the files of a package changed and its version did not, the run stops.
- The wasm takes about 30 minutes to build. It is built only when its C++ sources or build files changed. Otherwise the run takes the wasm of the newest earlier run with the same sources. The viewer is done the same way. GitHub keeps the artifacts of a run for 14 to 30 days.

## Release the packages

1. Set a new version in the `package.json` of each package that changed: `0.0.0-alpha.YYYYMMDD`, and `0.0.0-alpha.YYYYMMDD.2` for a second release on one day. Bonsai Web bundles the three others: a new version of one of them also needs a new version of Bonsai Web, then `npm install` here. Add the changes to `CHANGELOG.md`.
2. Push to `aeco`.
3. Start the workflow with `publish` on, and `docs` on to update the site:

   ```sh
   gh workflow run publish-aeco-dev-bonsaiweb.yml --repo myoualid/IfcOpenShell --ref aeco -f publish=true -f docs=true
   ```

   To build and test only, set `publish=false` and `docs=false`. That works on any branch.

   To publish one package, add `-f only=viewer`. A new viewer still needs a new version of Bonsai Web in its `package.json`, which the next release without `only` publishes.

## When a run stops

| The run stopped | Do this |
| --- | --- |
| In `check` | A package changed and has no new version. Set the version (step 1), push, start again |
| In `packages` | Fix the cause and push. The next run takes the wasm and the viewer of this run when their sources did not change, so it does not build them again |
| In `publish`, after `packages` passed | Start the second workflow with the id of the run (the number in its URL). It publishes the packed files of that run and skips each version that npm already has |
| In `pages`, after `packages` passed | Start the first workflow again with `publish=false -f docs=true` |

```sh
gh workflow run publish-aeco-dev-from-run.yml --repo myoualid/IfcOpenShell --ref aeco -f run_id=<run id>
```

## Browser tests in CI

The step `@aeco-dev/bonsaiweb: browser tests` runs `npm run test:ui` in Chrome on a machine with no GPU. A failure in that step does not stop the release. Before a release, run `npm run test:ui` on a machine with a GPU.

## Secrets

`EXPERIMENTALIFC` is the npm token of the `@aeco-dev` scope. It is a repository secret, under Settings, Secrets and variables, Actions.
