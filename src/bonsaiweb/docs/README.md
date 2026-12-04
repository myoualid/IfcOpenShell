# Bonsai Web docs

Bonsai Web is a browser BIM library. `src/` is the library. `app/` is the example application that configures it.

| Doc | What it covers |
|-----|----------------|
| [getting-started.md](getting-started.md) | Install, show a model, change it, read IFC data, follow the user, save, write an operation, an agent, a complete app |
| [architecture.md](architecture.md) | The one page about the structure: the rules, the folders, the session, the state, operations, errors, tools, signals, save and open, plugins, the shell |
| [reference/](reference/README.md) | One page for each domain of operations, and the signals. `npm run docs` writes them from the code |
| [explorer.html](explorer.html) | The API explorer: search the operations, the tools, the signals and the state. It makes the call for each operation |
| [example-app.md](example-app.md) | The shell, ribbon, panels, and how a file becomes a loaded model |
| [distribution.md](distribution.md) | `npm install @aeco-dev/bonsaiweb`, CDN loading, and bundler use |
| [ifcfed.md](ifcfed.md) | How an `.ifcfed` project works, and how Bonsai Web opens and saves one as a zip of relative paths |
| [shared-zip.md](shared-zip.md) | How a Dropbox file link to that zip is fetched from `dl.dropboxusercontent.com` and opened |

In a running app, the browser console gives the same data: `bonsai.ops.describe()`, `bonsai.signals.describe()` and `Object.keys( bonsai.tool )`.
