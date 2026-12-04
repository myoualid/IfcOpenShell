# Bonsai Web docs

Bonsai Web is a browser BIM library of plain data and functions. `src/` is the library. `app/` is the example application.

| Doc | What it covers |
|-----|----------------|
| [getting-started.md](getting-started.md) | Install, show a model, change it, read IFC data, follow the user, save, edit with undo, an agent, a complete app |
| [plugins.md](plugins.md) | Write a plugin: an operation, its test, saved data, a panel, a ribbon group |
| [architecture.md](architecture.md) | The one page about the structure: the rules, the folders, the project, the engine, domains, operations, undo, errors, signals, save and open, plugins, the shell |
| [reference/](reference/README.md) | One page for each entry of the package, and the signals. `npm run docs` writes them from the code |
| [explorer.html](explorer.html) | The API explorer: search the functions, the operations, the signals and the data of a project |
| [example-app.md](example-app.md) | The example application: the page, the ribbon, the panels, and how a file becomes a model |
| [distribution.md](distribution.md) | npm, the CDN, the files of `dist/`, and the browsers |
| [ifcfed.md](ifcfed.md) | How an `.ifcfed` project works, and how Bonsai Web opens and saves one as a zip of relative paths |
| [shared-zip.md](shared-zip.md) | How a Dropbox file link to that zip is fetched and opened |

In the example app, the browser console has `bonsai.project` and `bonsai.run( id, args )`.
