# @ifcopenshell/wasm

> **This is part of IfcOpenShell JS (HorsePower), a community build of IfcOpenShell.** It is not an official release, and parts of it are experimental. On npm these files are in `@aeco-dev/ifcopenshell`; `@ifcopenshell/wasm` is the official package.
>
> Compared with v0.9.0, it has:
>
> - schemas that load in about 85 ms, and not in 1.4 s ([PR 10439](https://github.com/IfcOpenShell/IfcOpenShell/pull/10439), open);
> - a build with threads, for the parse ([PR 10625](https://github.com/IfcOpenShell/IfcOpenShell/pull/10625), open) and the geometry (no PR yet);
> - faster geometry, and a script to start the wasm that is 59 KB gzipped, and not 376 KB (no PR yet).
>
> [All parts, and all that is different](https://github.com/myoualid/IfcOpenShell/tree/faster-horsepower#horsepower).

WASM binaries and generated API glue for [`ifcopenshell`](https://www.npmjs.com/package/ifcopenshell).

| Entry | Content |
| --- | --- |
| `@ifcopenshell/wasm` | Core runtime and the URLs of all packaged plugins |
| `@ifcopenshell/wasm/core` | Core runtime only, for `ifcopenshell/core` |
| `@ifcopenshell/wasm/plugins/<kind>/<id>` | The URL of one plugin |
| `@ifcopenshell/wasm/api` | Generated API glue |

## How it is made

`npm run stage` copies a build into `wasm/`. Set `IFCOPENSHELL_WASM_DIR` to the build output (`ifcwrap/wasm`), not to a folder that is staged already.

The build exports every C++ symbol of the core, because a plugin may ask for any of them. The stage knows the plugins, so `scripts/cut.mjs` keeps only what they, the API glue and the runtime use. Gzipped, the glue goes from 447 to 60 KB and the core from 1.4 to 1.0 MB. A plugin of another build may need a symbol that is gone, so stage all plugins together.
