<!-- This file was generated with the assistance of an AI coding tool. -->

# `catalog`

Every operation by id, for the callers that work by name: the ribbon, a terminal, an agent.

```js
import { … } from '@aeco-dev/bonsaiweb/catalog';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`addOperations`](#addoperations) | Adds operations to the catalog of a project. |
| [`agentTools`](#agenttools) | The operations as tools for an agent. |
| [`callTool`](#calltool) | Runs a tool for an agent, which reads JSON and cannot catch: never throws. |
| [`checkArguments`](#checkarguments) | The arguments checked, with the defaults filled in. |
| [`defineOperation`](#defineoperation) |  |
| [`describeOperations`](#describeoperations) | What each operation is, in plain data: for a reference, a terminal, a log. |
| [`DOMAIN_CATALOGS`](#domaincatalogs) | The operations of each id prefix, loaded on first use. |
| [`findOperation`](#findoperation) | The operation with this id, or null. |
| [`listOperations`](#listoperations) | Every operation, sorted by id. |
| [`needsEngine`](#needsengine) |  |
| [`needsViewer`](#needsviewer) | What many operations ask. |
| [`objectSchema`](#objectschema) | The JSON Schema of named arguments. |
| [`p`](#p) |  |
| [`run`](#run) | Runs an operation by id. |
| [`runOperation`](#runoperation) | Runs an operation: checks the arguments and fills their defaults, asks whether it can run, and runs it. |
| [`schemaOf`](#schemaof) |  |

### `addOperations`

```ts
addOperations(project: Project, operations: readonly Operation<Params, unknown>[]): () => void
```

Adds operations to the catalog of a project. Returns the function that takes them out.

### `agentTools`

```ts
agentTools(project: Project): Promise<AgentTool[]>
```

The operations as tools for an agent. Those that take a File are left out.

### `callTool`

```ts
callTool(project: Project, name: string, args?: Record<string, unknown>): Promise<ToolResult>
```

Runs a tool for an agent, which reads JSON and cannot catch: never throws.

### `checkArguments`

```ts
checkArguments<P extends Params>(params: P, args: unknown, operation?: string | null): Values<P>
```

The arguments checked, with the defaults filled in. Throws INVALID_ARGUMENT with every problem found.

### `defineOperation`

```ts
defineOperation<P extends Params = Record<string, never>, R = unknown>(spec: OperationSpec<P, R>): Operation<P, R>
```

### `describeOperations`

```ts
describeOperations(project: Project): Promise<OperationInfo[]>
```

What each operation is, in plain data: for a reference, a terminal, a log.

### `DOMAIN_CATALOGS`

```ts
DOMAIN_CATALOGS: Readonly<Record<string, () => Promise<Entries>>>
```

The operations of each id prefix, loaded on first use. Three domains hold them: model (model.*, project.*), object, and view (view.*, viewpoint.*, scene.*, pointer.*, measure.*, preferences.*).

### `findOperation`

```ts
findOperation(project: Project, id: string): Promise<Operation<Params, unknown> | null>
```

The operation with this id, or null. Loads its domain only.

### `listOperations`

```ts
listOperations(project: Project): Promise<Operation<Params, unknown>[]>
```

Every operation, sorted by id. Loads every domain.

### `needsEngine`

```ts
needsEngine(project: Project): string | true
```

### `needsViewer`

```ts
needsViewer(project: Project): string | true
```

What many operations ask.

### `objectSchema`

```ts
objectSchema(params: Params): JsonSchema
```

The JSON Schema of named arguments.

### `p`

```ts
p: Readonly<{ string: () => Param<string, string>; number: () => Param<number, number>; boolean: () => Param<boolean, boolean>; color: () => Param<string, string>; ids: () => Param<IdList, IdList>; enum: <const V extends readonly string[]>(values: V) => Param<V[number], V[number]>; object: <F extends Params = Record<string, never>>(fields?: F | undefined) => Param<keyof F extends never ? Record<string, unknown> : { [K in keyof ({ [K in Exclude<keyof F, OptionalKeys<F>>]: InOf<F[K]>; } & { [K in OptionalKeys<F>]?: InOf<F[K]> | undefined; })]: ({ [K in Exclude<keyof F, OptionalKeys<F>>]: InOf<F[K]>; } & { [K in OptionalKeys<F>]?: InOf<F[K]> | undefined; })[K]; }, keyof F extends never ? Record<string, unknown> : { [K in keyof ({ [K in Exclude<keyof F, OptionalKeys<F>>]: InOf<F[K]>; } & { [K in OptionalKeys<F>]?: InOf<F[K]> | undefined; })]: ({ [K in Exclude<keyof F, OptionalKeys<F>>]: InOf<F[K]>; } & { [K in OptionalKeys<F>]?: InOf<F[K]> | undefined; })[K]; }>; array: <T = unknown>(item?: Param<T, T> | undefined) => Param<T[], T[]>; file: () => Param<string | (Blob & { name: string; }), string | (Blob & { name: string; })>; unknown: () => Param<unknown, unknown>; }>
```

### `run`

```ts
run(project: Project, id: string, args?: Record<string, unknown>, context?: RunContext): Promise<unknown>
```

Runs an operation by id. Rejects with a BonsaiError: UNKNOWN_OPERATION, INVALID_ARGUMENT, NOT_ALLOWED, or what the operation threw.

### `runOperation`

```ts
runOperation(project: Project, operation: Operation<Params, unknown>, args?: Record<string, unknown>, { signal, step }?: RunContext & { step?: boolean | undefined; }): Promise<unknown>
```

Runs an operation: checks the arguments and fills their defaults, asks whether it can run, and runs it. An undoable one is one undo step when undo is attached, unless `step` is false.

### `schemaOf`

```ts
schemaOf(param: Param<unknown, unknown>): JsonSchema
```

## Types

`AgentTool`, `Input`, `JsonSchema`, `Operation`, `OperationInfo`, `OperationSpec`, `Param`, `Params`, `ParamType`, `RunContext`, `ToolResult`, `Values`
