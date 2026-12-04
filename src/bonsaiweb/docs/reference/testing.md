<!-- This file was generated with the assistance of an AI coding tool. -->

# `testing`

A project on a fake viewer, for the tests of a plugin.

```js
import { … } from '@aeco-dev/bonsaiweb/testing';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`addTestModel`](#addtestmodel) | Adds a drawn model with these GlobalIds, and its live file when given. |
| [`createTestProject`](#createtestproject) | A project with one drawn model, house.ifcview, of these GlobalIds. |
| [`fakeViewer`](#fakeviewer) |  |
| [`testOperation`](#testoperation) | Runs an operation as run() does, without the catalog and without an undo step. |

### `addTestModel`

```ts
addTestModel(project: Project, viewer: FakeViewer, name: string, guids: string[], file?: File | null): Promise<{ modelId: string; sourceId: number; }>
```

Adds a drawn model with these GlobalIds, and its live file when given.

### `createTestProject`

```ts
createTestProject(guids?: string[]): Promise<{ project: Project; engine: Engine; viewer: FakeViewer; modelId: string; sourceId: number; }>
```

A project with one drawn model, house.ifcview, of these GlobalIds.

### `fakeViewer`

```ts
fakeViewer(): FakeViewer
```

### `testOperation`

```ts
testOperation(project: Project, operation: Operation<Params, unknown>, args?: Record<string, unknown>): Promise<unknown>
```

Runs an operation as run() does, without the catalog and without an undo step.

## Types

`FakeViewer`
