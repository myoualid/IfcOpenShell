# storage

Storage, for a page that saves: the project as files, where they go,
autosave, and the .ifcview cache.

Import it from `@aeco-dev/bonsaiweb/storage`.

## Interfaces

### FileSystemStorage

#### Extends

- [`Storage`](#storage)

#### Properties

| Property | Type | Inherited from |
| ------ | ------ | ------ |
| <a id="property-name"></a> `name` | `string` | [`Storage`](#storage).[`name`](#property-name-3) |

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

###### Returns

`Promise`\<`File` \| `null`\>

###### Inherited from

[`Storage`](#storage).[`read`](#read-2)

##### write()

```ts
write(file): Promise<boolean>;
```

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

#### Extends

- [`Storage`](#storage)

#### Properties

| Property | Type | Inherited from |
| ------ | ------ | ------ |
| <a id="property-name-1"></a> `name` | `string` | [`Storage`](#storage).[`name`](#property-name-3) |
| <a id="property-supported"></a> `supported` | `boolean` | - |

#### Methods

##### clear()

```ts
clear(): Promise<void>;
```

###### Returns

`Promise`\<`void`\>

##### read()

```ts
read(): Promise<File | null>;
```

###### Returns

`Promise`\<`File` \| `null`\>

###### Inherited from

[`Storage`](#storage).[`read`](#read-2)

##### write()

```ts
write(file): Promise<boolean>;
```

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

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-files"></a> `files` | [`ZipFile`](#zipfile)[] | - |
| <a id="property-name-2"></a> `name` | `string` | the project name, as the file stem |
| <a id="property-warnings"></a> `warnings` | `string`[] | - |

***

### Storage

#### Extended by

- [`FileSystemStorage`](#filesystemstorage)
- [`OpfsStorage`](#opfsstorage)

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-name-3"></a> `name` | `string` |

#### Methods

##### read()

```ts
read(): Promise<File | null>;
```

###### Returns

`Promise`\<`File` \| `null`\>

##### write()

```ts
write(file): Promise<boolean>;
```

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

#### Returns

[`Storage`](#storage)

***

### fileSystemStorage()

```ts
function fileSystemStorage(): FileSystemStorage;
```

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
