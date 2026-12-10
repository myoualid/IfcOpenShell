<!-- This file was generated with the assistance of an AI coding tool. -->

# Save and open

A save writes the context as files: the `.ifcfed`, a `.bonsaiweb.json` with the settings of the page, and the models. [File formats](../formats.md) describes them. An open gives the same models, colours, selection and views again.

## Save to a file on the disk

The first save asks for a file. The next saves write to the same file. A save must start from a click.

```ts
import { createContext, createEngine, fileSystemStorage, loadModel, writeContext } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );
await loadModel( context, '/model.ifc' );

const storage = fileSystemStorage();
document.getElementById( 'save' )!.addEventListener( 'click', () => void writeContext( context, storage ) );
```

## The storages

| Storage | Save | Open |
| --- | --- | --- |
| `fileSystemStorage()` | The first save asks for a file. The next saves write to it. With no file system access in the browser, it downloads | A file dialog |
| `downloadStorage()` | A download each time | A file dialog |
| `opfsStorage( name )` | The private storage of the browser. There is no dialog. The data stays after a reload | The zip it keeps |

A storage is an object with `name`, `write( { filename, blob } )` and `read()`. Write your own for a server.

## Open

`loadModel` opens a file or a URL. A `.zip` or an `.ifcfed` replaces the context. An `.ifc` or an `.ifcview` is added to it.

```ts
import { createContext, createEngine, loadModel } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );

const input = document.createElement( 'input' );
input.type = 'file';
input.accept = '.ifc,.ifcview,.ifcfed,.zip';
input.onchange = () => {

	if ( input.files?.[ 0 ] ) void loadModel( context, input.files[ 0 ] );

};
document.body.append( input );
```

The open of a context clears the undo history.

## Unsaved changes

```ts
import { createContext, isDirty, saveContextZip } from '@aeco-dev/bonsaiweb';

const context = createContext();
console.log( isDirty( context ) );                       // true when there are changes after the last save

const { file, warnings } = await saveContextZip( context );   // the zip as a File, with no dialog
console.log( file.name, warnings );                      // a warning tells what the save could not write
```

## Autosave and recovery

`autosave` copies the context to the private storage of the browser some seconds after each change. On the next visit, the page can open the copy:

```ts
import { autosave, createContext, createEngine, loadModel, on, opfsStorage } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );
const recovery = opfsStorage();

const copy = await recovery.read();
if ( copy && confirm( 'Open the unsaved work?' ) ) await loadModel( context, copy );

autosave( context, recovery );
on( context, 'contextSaved', () => void recovery.clear() );   // a real save removes the copy
```

## Keep the geometry

The first open of an `.ifc` makes its geometry in a worker. With a view cache, the next open of the same file draws at once:

```ts
import { createContext, createEngine, loadModel, opfsViewCache } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/', viewCache: opfsViewCache() } );
await loadModel( createContext( engine ), '/model.ifc' );
```
