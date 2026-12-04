<!-- This file was generated with the assistance of an AI coding tool. -->

# `ifc`

The IFC helpers: elements, property sets, the spatial tree, georeferencing. They take an ifcopenshell file: liveFile( project, modelId ) gives the one of a model.

```js
import { … } from '@aeco-dev/bonsaiweb/ifc';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`assemblyTree`](#assemblytree) | The element assemblies of a file (an IfcElementAssembly such as a stair or a curtain wall). |
| [`attributesOf`](#attributesof) | The direct attributes with a text, number or boolean value, in declaration order. |
| [`blankIfc`](#blankifc) | A blank IFC4 file: project, site, building and storey, with metric units and a model context, so later geometry has somewhere to live. |
| [`className`](#classname) | 'window' → 'IfcWindow'; an empty name gives ''. |
| [`describeElement`](#describeelement) | Everything the properties panel shows of an element. |
| [`displayName`](#displayname) |  |
| [`editPset`](#editpset) | Writes properties of one property set of an occurrence; the set is added when it is missing. |
| [`georefOf`](#georefof) | Without a coordinate operation the matrix is the identity and the units are still given. |
| [`isSpatial`](#isspatial) | bonsai.tool.Root.get_spatial_element_class |
| [`openIfc`](#openifc) | Opens IFC bytes and loads what their schema needs. |
| [`projectLengthToMeters`](#projectlengthtometers) | Metres per project length unit (calculate_unit_scale for LENGTHUNIT). |
| [`psetsOf`](#psetsof) | The property or quantity sets of an element, with the values of its type under those of the occurrence (util.element.get_psets). |
| [`psetValues`](#psetvalues) | The raw values of an occurrence's own property sets: { set: { property: value \| value[] } }. |
| [`spatialElements`](#spatialelements) | The elements a container holds, for its row once it opens. |
| [`spatialTree`](#spatialtree) | The project and its spatial parts; no elements yet. |
| [`storeyOf`](#storeyof) | The storey an element is in, through its containers and aggregates. |
| [`summarizeElement`](#summarizeelement) | An element in names only: its class, STEP id, a few attributes, and the names of its first property sets. |
| [`summarizeFile`](#summarizefile) | What a file holds, in counts and names. |

### `assemblyTree`

```ts
assemblyTree(file: File): Assembly[]
```

The element assemblies of a file (an IfcElementAssembly such as a stair or a curtain wall). Spatial decomposition is left out, so a click never selects a whole storey.

### `attributesOf`

```ts
attributesOf(entity: EntityInstance): Row[]
```

The direct attributes with a text, number or boolean value, in declaration order.

### `blankIfc`

```ts
blankIfc(name?: string): Promise<File>
```

A blank IFC4 file: project, site, building and storey, with metric units and a model context, so later geometry has somewhere to live.

### `className`

```ts
className(value: unknown): string
```

'window' → 'IfcWindow'; an empty name gives ''.

### `describeElement`

```ts
describeElement(element: EntityInstance): ElementDescription
```

Everything the properties panel shows of an element. Its type and storey only: a full inverse walk stalls the panel on large models.

### `displayName`

```ts
displayName(entity: EntityInstance): string
```

### `editPset`

```ts
editPset(file: File, element: EntityInstance, name: string, properties: Record<string, unknown>): EntityInstance
```

Writes properties of one property set of an occurrence; the set is added when it is missing. A value is the value, or { value, type, kind } to choose the measure and the kind of a new property. An existing property keeps its kind and measure. null removes the property.

### `georefOf`

```ts
georefOf(file: File): Georef
```

Without a coordinate operation the matrix is the identity and the units are still given.

### `isSpatial`

```ts
isSpatial(entity: EntityInstance): boolean
```

bonsai.tool.Root.get_spatial_element_class

### `openIfc`

```ts
openIfc(bytes: Uint8Array<ArrayBufferLike>, filename: string, { lazy }?: { lazy?: boolean | undefined; }): Promise<File>
```

Opens IFC bytes and loads what their schema needs. `lazy` is a live file: one index pass, then each instance parses when it is first read. A file to stream also gets the mapping and the kernels.

### `projectLengthToMeters`

```ts
projectLengthToMeters(file: File): number
```

Metres per project length unit (calculate_unit_scale for LENGTHUNIT).

### `psetsOf`

```ts
psetsOf(element: EntityInstance, { psetsOnly, qtosOnly, shouldInherit }?: { psetsOnly?: boolean | undefined; qtosOnly?: boolean | undefined; shouldInherit?: boolean | undefined; }): Record<string, Record<string, string>>
```

The property or quantity sets of an element, with the values of its type under those of the occurrence (util.element.get_psets).

### `psetValues`

```ts
psetValues(element: EntityInstance): Record<string, Record<string, unknown>>
```

The raw values of an occurrence's own property sets: { set: { property: value | value[] } }. Enumerated and list properties are arrays.

### `spatialElements`

```ts
spatialElements(file: File, containerId: number): SpatialNode[]
```

The elements a container holds, for its row once it opens.

### `spatialTree`

```ts
spatialTree(file: File): SpatialNode[]
```

The project and its spatial parts; no elements yet.

### `storeyOf`

```ts
storeyOf(element: EntityInstance): EntityInstance | null
```

The storey an element is in, through its containers and aggregates.

### `summarizeElement`

```ts
summarizeElement(element: EntityInstance): ElementSummary
```

An element in names only: its class, STEP id, a few attributes, and the names of its first property sets.

### `summarizeFile`

```ts
summarizeFile(file: File): FileSummary
```

What a file holds, in counts and names.

## Types

`Assembly`, `ElementDescription`, `ElementSummary`, `FileSummary`, `Georef`, `PropertySpec`, `Row`, `RowSet`, `SpatialNode`
