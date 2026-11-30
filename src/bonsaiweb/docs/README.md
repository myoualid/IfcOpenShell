# Bonsai Web docs

Bonsai Web is a browser BIM host. `src/` is the runtime. `app/` is the example application that configures it.

| Doc | What it covers |
|-----|----------------|
| [distribution.md](distribution.md) | `npm install @aeco-dev/bonsaiweb`, CDN loading, and bundler use |
| [architecture.md](architecture.md) | The session, its state and document, commands, events, save and open, modules, plugins, the shell |
| [api-structure.md](api-structure.md) | Using the API: commands, state, events, save and open, plugins, the shell |
| [review-architecture.md](review-architecture.md) | Why it is built this way, compared with Blender's Bonsai and BonsaiViewer |
| [api-structure.md](api-structure.md) | `bonsai.store`, `bonsai.context`, `bonsai.tool` and `bonsai.ops`: what each is for and how to use them |
| [example-app.md](example-app.md) | The shell, ribbon, panels, and how a file becomes a loaded model |
| [ifcfed.md](ifcfed.md) | How an `.ifcfed` project works, and how Bonsai Web opens and saves one as a zip of relative paths |
| [shared-zip.md](shared-zip.md) | How a Dropbox file link to that zip is fetched from `dl.dropboxusercontent.com` and opened |
