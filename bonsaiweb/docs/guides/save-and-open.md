<!-- This file was generated with the assistance of an AI coding tool. -->

# Save and open

A save writes the context as files: the `.ifcfed`, a `.bonsaiweb.json` with the settings of the page, and the models. [File formats](../formats.md) describes them. An open gives the same models, colours, selection and views again.

## Save to a file on the disk

The first save asks for a file. The next saves write to the same file. A save must start from a click.

<!-- example: save-and-open/save -->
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

`loadModel` opens a file or a URL. A `.zip` or an `.ifcfed` replaces the context. An `.ifc` or an `.ifcview` is added to it. `pickFile` shows the file dialog of the browser. It must start from a click.

<!-- example: save-and-open/open -->
```ts
import { createContext, createEngine, loadModel, pickFile } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );

const open = document.createElement( 'button' );
open.textContent = 'Open';
open.onclick = async () => {

	const file = await pickFile( '.ifc,.ifcview,.ifcfed,.zip' );   // a file dialog; null when the user cancels
	if ( file ) await loadModel( context, file );

};

document.body.append( open );
```

The open of a context clears the undo history.

## Save and open with no dialog

`saveContextZip` gives the zip of a save as a `File`. `openContext` opens it again. Use them to send a context to a server.

<!-- example: save-and-open/zip -->
```ts
import { createContext, createEngine, isDirty, loadModel, openContext, readContextData, saveContextZip, setColor, selectByClass } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );
await loadModel( context, '/model.ifc' );
await selectByClass( context, 'IfcWall' );
await setColor( context, '#d04040' );
console.log( isDirty( context ) );                         // true: there are changes after the last save

const { file, warnings } = await saveContextZip( context );   // the zip as a File, with no dialog
console.log( file.name, warnings );                        // a warning tells what the save could not write

await openContext( context, file );                        // the same models, colours and selection
console.log( isDirty( context ) );                         // false

const data = await readContextData( file );                 // the data of the zip, and no model opens
console.log( data.federation.models.length );               // 1
```

## Autosave and recovery

`autosave` copies the context to the private storage of the browser some seconds after each change. Give each visit its own storage. On the next visit, `recoveryCopies` lists the copies of the earlier visits, and the page can open one:

<!-- example: save-and-open/autosave -->
```ts
import { autosave, createContext, createEngine, loadModel, on, opfsStorage, recoveryCopies } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );

// the unsaved work of earlier visits, newest first
const copies = await recoveryCopies();
for ( const copy of copies ) console.log( copy.savedAt.toLocaleString(), copy.models.join( ', ' ) );

// open the last one, or start a session with its own copy
const last = copies[ 0 ];
const copy = last && await last.storage.read();
if ( copy ) await loadModel( context, copy );
const recovery = copy ? last.storage : opfsStorage( `autosave-${ Date.now() }` );

autosave( context, recovery, { delay: 1000 } );                 // a copy 1 s after each change
on( context, 'contextSaved', () => void recovery.clear() );    // a real save removes the copy
```

## Keep the geometry

The first open of an `.ifc` makes its geometry in a worker. With a view cache, the next open of the same file draws at once:

<!-- example: save-and-open/view-cache -->
```ts
import { createContext, createEngine, loadModel, opfsViewCache } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/', viewCache: opfsViewCache() } );
await loadModel( createContext( engine ), '/model.ifc' );
```
