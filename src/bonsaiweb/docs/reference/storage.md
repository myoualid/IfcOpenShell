<!-- This file was generated with the assistance of an AI coding tool. -->

# `storage`

Where a project is written and read: a folder on disk, the origin private file system, a zip.

```js
import { … } from '@aeco-dev/bonsaiweb/storage';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`autosave`](#autosave) | Returns the function that stops. |
| [`copyProjectZip`](#copyprojectzip) | The project as one zip, as it is now. |
| [`download`](#download) |  |
| [`downloadStorage`](#downloadstorage) |  |
| [`fileSystemStorage`](#filesystemstorage) |  |
| [`opfsStorage`](#opfsstorage) | The origin-private file system: no dialog, and it survives a reload. |
| [`opfsViewCache`](#opfsviewcache) | A file written by another format version is deleted, as the desktop rebuilds a cache it cannot read. |
| [`pickFile`](#pickfile) | The browser's file picker: a File, or null when cancelled. |
| [`projectFiles`](#projectfiles) | The project as files, as it is now. |
| [`saveProject`](#saveproject) | The project as files. |
| [`saveProjectZip`](#saveprojectzip) | The project as one zip File. |
| [`writeProject`](#writeproject) | Saves to a storage. |

### `autosave`

```ts
autosave(project: Project, storage: Storage, { delay }?: { delay?: number | undefined; }): () => void
```

Returns the function that stops.

### `copyProjectZip`

```ts
copyProjectZip(project: Project): File
```

The project as one zip, as it is now. Marks nothing saved.

### `download`

```ts
download(blob: Blob, filename: string): void
```

### `downloadStorage`

```ts
downloadStorage(): Storage
```

### `fileSystemStorage`

```ts
fileSystemStorage(): FileSystemStorage
```

### `opfsStorage`

```ts
opfsStorage(name?: string): OpfsStorage
```

The origin-private file system: no dialog, and it survives a reload. Keeps one project zip under `name`.

### `opfsViewCache`

```ts
opfsViewCache(formatVersion?: number): ViewCache
```

A file written by another format version is deleted, as the desktop rebuilds a cache it cannot read.

### `pickFile`

```ts
pickFile(accept?: string): Promise<File | null>
```

The browser's file picker: a File, or null when cancelled. Call it from a click: browsers refuse a picker that no gesture asked for.

### `projectFiles`

```ts
projectFiles(project: Project, now?: string): ProjectFiles
```

The project as files, as it is now. Marks nothing saved: autosave and a copy use this.

### `saveProject`

```ts
saveProject(project: Project, now?: string): Promise<ProjectFiles>
```

The project as files. Marks it saved.

### `saveProjectZip`

```ts
saveProjectZip(project: Project): Promise<{ file: File; warnings: string[]; }>
```

The project as one zip File. Marks it saved.

### `writeProject`

```ts
writeProject(project: Project, storage: Storage): Promise<{ filename: string; warnings: string[]; } | null>
```

Saves to a storage. Resolves with what it wrote, or null when the user cancelled.

## Types

`FileSystemStorage`, `OpfsStorage`, `ProjectFiles`, `Storage`
