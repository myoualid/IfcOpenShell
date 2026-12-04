# storage

Storage, for a page that saves: the project as files, where they go,
autosave, and the .ifcview cache.

Import it from `@aeco-dev/bonsaiweb/storage`.

## Interfaces

### FileSystemStorage

A storage on a file the user picks; later saves write back to it.

#### Extends

- [`Storage`](#storage)

#### Properties

| Property | Type | Description | Inherited from |
| ------ | ------ | ------ | ------ |
| <a id="property-name"></a> `name` | `string` | what it is, for a log: download, file-system, opfs | [`Storage`](#storage).[`name`](#property-name-3) |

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

the next save asks for a place: Save As

###### Returns

`void`

##### read()

```ts
read(): Promise<File | null>;
```

reads a project or a model file; null when the user cancelled

###### Returns

`Promise`\<`File` \| `null`\>

###### Inherited from

[`Storage`](#storage).[`read`](#read-2)

##### write()

```ts
write(file): Promise<boolean>;
```

writes the project zip; false when the user cancelled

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

***

### OpfsStorage

A storage in the origin-private file system.

#### Extends

- [`Storage`](#storage)

#### Properties

| Property | Type | Description | Inherited from |
| ------ | ------ | ------ | ------ |
| <a id="property-name-1"></a> `name` | `string` | what it is, for a log: download, file-system, opfs | [`Storage`](#storage).[`name`](#property-name-3) |
| <a id="property-supported"></a> `supported` | `boolean` | false where the browser has no origin-private file system | - |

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

reads a project or a model file; null when the user cancelled

###### Returns

`Promise`\<`File` \| `null`\>

###### Inherited from

[`Storage`](#storage).[`read`](#read-2)

##### write()

```ts
write(file): Promise<boolean>;
```

writes the project zip; false when the user cancelled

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

***

### ProjectFiles

The files of a project as a save writes them: the .ifcfed, the
.bonsaiweb.json and the models.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-files"></a> `files` | [`ZipFile`](#zipfile)[] | - |
| <a id="property-name-2"></a> `name` | `string` | the project name, as the file stem |
| <a id="property-warnings"></a> `warnings` | `string`[] | - |

***

### Storage

Where Save writes a project and Open reads one. fileSystemStorage(),
downloadStorage() and opfsStorage() make one; a page can give its own.

#### Extended by

- [`FileSystemStorage`](#filesystemstorage)
- [`OpfsStorage`](#opfsstorage)

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-name-3"></a> `name` | `string` | what it is, for a log: download, file-system, opfs |

#### Methods

##### read()

```ts
read(): Promise<File | null>;
```

reads a project or a model file; null when the user cancelled

###### Returns

`Promise`\<`File` \| `null`\>

##### write()

```ts
write(file): Promise<boolean>;
```

writes the project zip; false when the user cancelled

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | \{ `blob`: `Blob`; `filename`: `string`; \} |
| `file.blob` | `Blob` |
| `file.filename` | `string` |

###### Returns

`Promise`\<`boolean`\>

***

### ZipFile

A file to write in a zip, or read from one.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-data"></a> `data` | `Uint8Array` |
| <a id="property-name-4"></a> `name` | `string` |

## Functions

### autosave()

```ts
function autosave(
   project, 
   storage, 
   __namedParameters?
): () => void;
```

Returns the function that stops.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `storage` | [`Storage`](#storage) |
| `__namedParameters?` | \{ `delay?`: `number`; \} |
| `__namedParameters.delay?` | `number` |

#### Returns

() => `void`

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

***

### downloadStorage()

```ts
function downloadStorage(): Storage;
```

A storage that downloads each save and opens with a file picker.

#### Returns

[`Storage`](#storage)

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

***

### opfsStorage()

```ts
function opfsStorage(name?): OpfsStorage;
```

The origin-private file system: no dialog, and it survives a reload. Keeps
one project zip under `name`.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `name?` | `string` | `'autosave'` |

#### Returns

[`OpfsStorage`](#opfsstorage)

***

### opfsViewCache()

```ts
function opfsViewCache(formatVersion?): ViewCache;
```

A file written by another format version is deleted, as the desktop
rebuilds a cache it cannot read.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `formatVersion?` | `number` | `SIDECAR_FORMAT_VERSION` |

#### Returns

[`ViewCache`](engine.md#viewcache)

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

***

### saveProjectZip()

```ts
function saveProjectZip(project): Promise<{
  file: File;
  warnings: string[];
}>;
```

The project as one zip File. Marks it saved.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |

#### Returns

`Promise`\<\{
  `file`: `File`;
  `warnings`: `string`[];
\}\>

***

### writeProject()

```ts
function writeProject(project, storage): Promise<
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
| `project` | [`Project`](project.md#project) |
| `storage` | [`Storage`](#storage) |

#### Returns

`Promise`\<
  \| \{
  `filename`: `string`;
  `warnings`: `string`[];
\}
  \| `null`\>
