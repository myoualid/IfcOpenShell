# model

The operations on the models of a project.

## Variables

### export

```ts
readonly export: Operation<{
  format: ExportFormat;
  modelId: string;
}, File>;
```

One model as a File: its .ifc (with every edit), its .ifcview, or both in one zip.

***

### load

```ts
readonly load: Operation<{
  source: string | Blob & object;
}, Opened>;
```

Loads a model or a project from a File or a URL: .ifc, .ifcview, .ifcfed or .zip. A model is added; a project replaces what is there.

***

### new

```ts
readonly new: Operation<void, {
  modelId: string;
  name: string;
}>;
```

Adds an empty IFC4 model (project, site, building, storey) to the project.

***

### remove

```ts
readonly remove: Operation<{
  modelId: string;
}, void>;
```

Takes one model out of the project and the viewer, and closes its live file. Undo does not bring it back.

***

### rename

```ts
readonly rename: Operation<{
  modelId: string;
  name: string;
}, void>;
```

Gives one model the name that the project shows. The file name does not change.

***

### setHidden

```ts
readonly setHidden: Operation<{
  hidden?: boolean;
  modelId: string;
}, void>;
```

Hides or shows one whole model, and remembers it in the project.

***

### setTransform

```ts
readonly setTransform: Operation<{
  modelId: string;
  transform:   | Partial<ViewerTransform>
     | null;
}, void>;
```

Moves, rotates or re-pivots one model. With a null transform, the model goes back where its file puts it.
