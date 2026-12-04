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
| [`defineOperation`](#defineoperation) |  |
| [`describeOperations`](#describeoperations) | What each operation is, in plain data: for a reference, a terminal, a log. |
| [`findOperation`](#findoperation) | The operation with this id, or null. |
| [`needsEngine`](#needsengine) |  |
| [`needsViewer`](#needsviewer) | What many operations ask. |
| [`p`](#p) |  |
| [`run`](#run) | Runs an operation by id. |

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

### `defineOperation`

```ts
defineOperation<P extends Params = Record<string, never>, R = unknown>(spec: OperationSpec<P, R>): Operation<P, R>
```

### `describeOperations`

```ts
describeOperations(project: Project): Promise<OperationInfo[]>
```

What each operation is, in plain data: for a reference, a terminal, a log.

### `findOperation`

```ts
findOperation(project: Project, id: string): Promise<Operation<Params, unknown> | null>
```

The operation with this id, or null. Loads its domain only.

### `needsEngine`

```ts
needsEngine(project: Project): string | true
```

### `needsViewer`

```ts
needsViewer(project: Project): string | true
```

What many operations ask.

### `p`

```ts
p: Readonly<{ string: () => Param<string, string>; number: () => Param<number, number>; boolean: () => Param<boolean, boolean>; color: () => Param<string, string>; ids: () => Param<IdList, IdList>; enum: <const V extends readonly string[]>(values: V) => Param<V[number], V[number]>; object: <F extends Params = Record<string, never>>(fields?: F | undefined) => Param<keyof F extends never ? Record<string, unknown> : { [K in keyof ({ [K in Exclude<keyof F, OptionalKeys<F>>]: InOf<F[K]>; } & { [K in OptionalKeys<F>]?: InOf<F[K]> | undefined; })]: ({ [K in Exclude<keyof F, OptionalKeys<F>>]: InOf<F[K]>; } & { [K in OptionalKeys<F>]?: InOf<F[K]> | undefined; })[K]; }, keyof F extends never ? Record<string, unknown> : { [K in keyof ({ [K in Exclude<keyof F, OptionalKeys<F>>]: InOf<F[K]>; } & { [K in OptionalKeys<F>]?: InOf<F[K]> | undefined; })]: ({ [K in Exclude<keyof F, OptionalKeys<F>>]: InOf<F[K]>; } & { [K in OptionalKeys<F>]?: InOf<F[K]> | undefined; })[K]; }>; array: <T = unknown>(item?: Param<T, T> | undefined) => Param<T[], T[]>; file: () => Param<string | (Blob & { name: string; }), string | (Blob & { name: string; })>; unknown: () => Param<unknown, unknown>; }>
```

### `run`

```ts
run(project: Project, id: string, args?: Record<string, unknown>, context?: RunContext): Promise<unknown>
```

Runs an operation by id. Rejects with a BonsaiError: UNKNOWN_OPERATION, INVALID_ARGUMENT, NOT_ALLOWED, or what the operation threw.

## Types

`AgentTool`, `Input`, `JsonSchema`, `Operation`, `OperationInfo`, `OperationSpec`, `Param`, `Params`, `ParamType`, `RunContext`, `ToolResult`, `Values`
