# storage

Save the context, pick files, autosave, and keep the converted geometry
in a cache.

Import it from `@aeco-dev/bonsaiweb`.

## Functions

### autosave()

```ts
function autosave(
   context, 
   storage, 
   options?
): () => void;
```

Saves the context to `storage` when it has unsaved changes, `delay` ms after
the last change (5000 by default). It saves nothing while the context has no
model. Returns a function that stops it.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `context` | [`Context`](context.md#context) | - |
| `storage` | [`Storage`](#storage) | where the copy goes: opfsStorage() for a recovery copy |
| `options?` | \{ `delay?`: `number`; \} | `delay`: milliseconds after the last change (5000) |
| `options.delay?` | `number` | - |

#### Returns

() => `void`

#### Example

```ts
import { autosave, createContext, createEngine, loadModel, opfsStorage } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

const recovery = opfsStorage();
const copy = await recovery.read();                    // the copy of the last visit, or null
await loadModel( context, copy ?? '/model.ifc' );
const stop = autosave( context, recovery, { delay: 3000 } );   // writes 3 s after each change
```

***

### download()

```ts
function download(blob, filename): void;
```

Downloads a blob as a file.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `blob` | `Blob` |
| `filename` | `string` |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, download, loadModel, snapshot } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

download( await snapshot( context ), 'view.png' );   // the browser saves the file
```

***

### downloadStorage()

```ts
function downloadStorage(): Storage;
```

A storage that downloads each save and opens with a file picker.

#### Returns

[`Storage`](#storage)

#### Example

```ts
import { createContext, createEngine, downloadStorage, loadModel, writeContext } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

const storage = downloadStorage();   // write: a download; read: a file dialog
await writeContext( context, storage );
```

***

### fileSystemStorage()

```ts
function fileSystemStorage(): FileSystemStorage;
```

A storage on the user's files, through the File System Access API: Save writes
back to the file of the last Save As or Open. Where the browser has no such
API, it downloads.

#### Returns

[`FileSystemStorage`](#filesystemstorage)

#### Example

```ts
import { createContext, createEngine, fileSystemStorage, loadModel, writeContext } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

const storage = fileSystemStorage();
await writeContext( context, storage );   // the first save asks for a place
await writeContext( context, storage );   // the next ones write to the same file
console.log( storage.filename() );
storage.forget();                         // the next save asks again: Save As
```

***

### opfsStorage()

```ts
function opfsStorage(name?): OpfsStorage;
```

A storage in the origin-private file system of the browser: no dialog opens,
and the data stays after a reload. It keeps one context zip with the name
`name`.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `name?` | `string` | `'autosave'` |

#### Returns

[`OpfsStorage`](#opfsstorage)

#### Example

```ts
import { createContext, createEngine, loadModel, opfsStorage, writeContext } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

const storage = opfsStorage( 'draft' );   // no dialog; the zip stays after a reload
if ( storage.supported ) await writeContext( context, storage );
const file = await storage.read();         // the zip, or null
await storage.clear();
```

***

### opfsViewCache()

```ts
function opfsViewCache(formatVersion?): ViewCache;
```

A .ifcview cache in the origin-private file system. It deletes the files of
another format version, because it cannot read them.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `formatVersion?` | `number` | `SIDECAR_FORMAT_VERSION` |

#### Returns

[`ViewCache`](engine.md#viewcache)

#### Example

```ts
import { createContext, createEngine, loadModel, opfsViewCache } from '@aeco-dev/bonsaiweb';

// the first open of an .ifc makes its geometry; the next opens read it from the cache
const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/', viewCache: opfsViewCache() } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );
```

***

### pickFile()

```ts
function pickFile(accept?): Promise<File | null>;
```

The browser's file picker: a File, or null when cancelled. Call it from a
click: browsers refuse a picker that no gesture asked for.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `accept?` | `string` | `'.ifc,.ifcview,.ifcfed,.zip,application/zip'` |

#### Returns

`Promise`\<`File` \| `null`\>

#### Example

```ts
import { createContext, createEngine, loadModel, pickFile } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );

document.getElementById( 'open' )!.onclick = async () => {

	const file = await pickFile( '.ifc' );   // null when the user cancels
	if ( file ) await loadModel( context, file );

};
```

***

### recoveryCopies()

```ts
function recoveryCopies(prefix?): Promise<RecoveryCopy[]>;
```

The context zips of the opfsStorage() whose name starts with `prefix`,
newest first. A page that gives each visit its own storage, as
opfsStorage( `autosave-${ Date.now() }` ), finds here the unsaved work of
each earlier visit.

#### Parameters

| Parameter | Type | Default value | Description |
| ------ | ------ | ------ | ------ |
| `prefix?` | `string` | `'autosave'` | the start of the storage names ('autosave') |

#### Returns

`Promise`\<[`RecoveryCopy`](#recoverycopy)[]\>

#### Example

```ts
import { autosave, createContext, createEngine, loadModel, opfsStorage, recoveryCopies } from '@aeco-dev/bonsaiweb';

const context = createContext( await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } ) );
for ( const copy of await recoveryCopies() ) console.log( copy.savedAt, copy.models );

const [ last ] = await recoveryCopies();
if ( last ) await loadModel( context, ( await last.storage.read() )! );
autosave( context, last?.storage ?? opfsStorage( `autosave-${ Date.now() }` ) );
```

***

### saveContextZip()

```ts
function saveContextZip(context): Promise<{
  file: File;
  warnings: string[];
}>;
```

The context as one zip File. Marks it saved.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |

#### Returns

`Promise`\<\{
  `file`: `File`;
  `warnings`: `string`[];
\}\>

#### Example

```ts
import { createContext, createEngine, download, loadModel, saveContextZip } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

// the .ifcfed, each .ifcview, and each edited .ifc, in one zip
const { file, warnings } = await saveContextZip( context );
download( file, file.name );
console.log( warnings );
```

***

### writeContext()

```ts
function writeContext(context, storage): Promise<
  | {
  filename: string;
  warnings: string[];
}
| null>;
```

Saves to a storage. Resolves with what it wrote, or null when the user cancelled.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `storage` | [`Storage`](#storage) |

#### Returns

`Promise`\<
  \| \{
  `filename`: `string`;
  `warnings`: `string`[];
\}
  \| `null`\>

#### Example

```ts
import { createContext, createEngine, fileSystemStorage, isDirty, loadModel, writeContext } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
await loadModel( context, '/model.ifc' );

const saved = await writeContext( context, fileSystemStorage() );   // null when the user cancels
if ( saved ) console.log( saved.filename, isDirty( context ) );     // isDirty is now false
```

## Interfaces

### ContextFiles

The files of a context as a save writes them: the .ifcfed, the
.bonsaiweb.json and the models.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-files"></a> `files` | [`ZipFile`](#zipfile)[] | - |
| <a id="property-name"></a> `name` | `string` | the context name, as the file stem |
| <a id="property-warnings"></a> `warnings` | `string`[] | - |

***

### FileSystemStorage

A storage on a file the user picks; later saves write back to it.

#### Extends

- [`Storage`](#storage)

#### Methods

##### filename()

```ts
filename(): string | null;
```

the file a save writes back to, or null

###### Returns

`string` \| `null`

##### forget()

```ts
forget(): void;
```

makes the next save ask for a file again, as Save As does

###### Returns

`void`

##### read()

```ts
read(): Promise<File | null>;
```

reads a context or a model file; null when the user cancelled

###### Returns

`Promise`\<`File` \| `null`\>

###### Inherited from

[`Storage`](#storage).[`read`](#read-2)

##### write()

```ts
write(file): Promise<boolean>;
```

writes the context zip; false when the user cancelled

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | \{ `blob`: `Blob`; `filename`: `string`; \} |
| `file.blob` | `Blob` |
| `file.filename` | `string` |

###### Returns

`Promise`\<`boolean`\>

###### Inherited from

[`Storage`](#storage).[`write`](#write-2)

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-name-1"></a> `name` | `string` | the kind of storage, for log messages: download, file-system or opfs |

***

### OpfsStorage

A storage in the origin-private file system.

#### Extends

- [`Storage`](#storage)

#### Methods

##### clear()

```ts
clear(): Promise<void>;
```

removes the zip it keeps

###### Returns

`Promise`\<`void`\>

##### read()

```ts
read(): Promise<File | null>;
```

reads a context or a model file; null when the user cancelled

###### Returns

`Promise`\<`File` \| `null`\>

###### Inherited from

[`Storage`](#storage).[`read`](#read-2)

##### write()

```ts
write(file): Promise<boolean>;
```

writes the context zip; false when the user cancelled

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | \{ `blob`: `Blob`; `filename`: `string`; \} |
| `file.blob` | `Blob` |
| `file.filename` | `string` |

###### Returns

`Promise`\<`boolean`\>

###### Inherited from

[`Storage`](#storage).[`write`](#write-2)

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-name-2"></a> `name` | `string` | the kind of storage, for log messages: download, file-system or opfs |
| <a id="property-supported"></a> `supported` | `boolean` | false where the browser has no origin-private file system |

***

### RecoveryCopy

A context zip that an opfsStorage() keeps: unsaved work of an earlier visit.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-models"></a> `models` | `string`[] | the file names of its models |
| <a id="property-savedat"></a> `savedAt` | `Date` | the time of the last write |
| <a id="property-size"></a> `size` | `number` | bytes |
| <a id="property-storage"></a> `storage` | [`OpfsStorage`](#opfsstorage) | the storage that keeps it: read() opens it, clear() removes it |

***

### Storage

Where Save writes a context and Open reads one. fileSystemStorage(),
downloadStorage() and opfsStorage() make one; a page can give its own.

#### Extended by

- [`FileSystemStorage`](#filesystemstorage)
- [`OpfsStorage`](#opfsstorage)

#### Methods

##### read()

```ts
read(): Promise<File | null>;
```

reads a context or a model file; null when the user cancelled

###### Returns

`Promise`\<`File` \| `null`\>

##### write()

```ts
write(file): Promise<boolean>;
```

writes the context zip; false when the user cancelled

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | \{ `blob`: `Blob`; `filename`: `string`; \} |
| `file.blob` | `Blob` |
| `file.filename` | `string` |

###### Returns

`Promise`\<`boolean`\>

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-name-3"></a> `name` | `string` | the kind of storage, for log messages: download, file-system or opfs |

***

### ZipFile

A file to write in a zip, or read from one.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-data"></a> `data` | `Uint8Array` |
| <a id="property-name-4"></a> `name` | `string` |
