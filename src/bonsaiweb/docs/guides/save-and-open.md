<!-- This file was generated with the assistance of an AI coding tool. -->

# Save and open

A context is files: the `.ifcfed` (the federation, which the desktop BonsaiViewer reads too), `<name>.bonsaiweb.json` (views, object states, render settings, sections, plugin data) and the models, each an `.ifc` with its `.ifcview`. [ifcfed.md](../ifcfed.md) describes them.

## Open

```ts
import { loadModel, openContext } from '@aeco-dev/bonsaiweb';

await loadModel( context, file );                  // picks the opener: .ifc, .ifcview, .ifcfed or .zip
await loadModel( context, 'https://example.com/house.ifc' );
await openContext( context, [ { path: 'site.ifcfed', bytes: new Uint8Array() } ] );   // the files of a folder
```

`openContext` takes `{ path, bytes }` entries (a dropped folder, the files of a zip, or files from your own server) or one File. Opening a context replaces its data and every model, and forgets the undo steps. The selection, the views, the preferences and the plugin data come back as they were saved.

## Save

```ts
import { downloadStorage, fileSystemStorage, isDirty, saveContextZip, writeContext } from '@aeco-dev/bonsaiweb';

const { file: zip, warnings } = await saveContextZip( context );   // one zip File; marks the context saved
await writeContext( context, fileSystemStorage() );                 // to a file the user picks, then back to it
await writeContext( context, downloadStorage() );                   // a download each time
console.log( isDirty( context ), warnings );
```

| Storage | Save | Open |
| --- | --- | --- |
| `fileSystemStorage()` | The first save asks for a file; the next ones write back to it. Where the browser has no File System Access API, it downloads | A file picker |
| `downloadStorage()` | A download | A file picker |
| `opfsStorage( name )` | The browser's private storage: no dialog, kept after a reload | The zip it keeps |

A storage is an object with `name`, `write( { filename, blob } )` and `read()`: a page can give its own, for a server or a cloud drive.

`isDirty( context )` compares with the last save or open. A save gives warnings for what it could not write, such as a model with no file.

## Autosave and recovery

`autosave` copies the context a few seconds after each change, while it has unsaved changes. On the next visit, the page offers the copy:

```ts
import { autosave, loadModel, on, opfsStorage } from '@aeco-dev/bonsaiweb';

const recovery = opfsStorage();
const copy = await recovery.read();
if ( copy && confirm( 'Open the unsaved context?' ) ) await loadModel( context, copy );
const stop = autosave( context, recovery );
on( context, 'contextSaved', () => void recovery.clear() );
```

## The geometry cache

The first open of an `.ifc` makes its geometry in a worker; the result is an `.ifcview`. Give the engine a cache, and the next open of the same bytes draws at once:

```ts
import { createEngine, opfsViewCache } from '@aeco-dev/bonsaiweb';

const cached = await createEngine( container, { viewCache: opfsViewCache() } );
```

The cache names each `.ifcview` by the SHA-256 of the IFC bytes. A context save writes the `.ifcview` of each model beside its `.ifc` too.
