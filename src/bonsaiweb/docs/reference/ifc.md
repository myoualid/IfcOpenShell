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
| [`asEntities`](#asentities) |  |
| [`asEntity`](#asentity) |  |
| [`asNumber`](#asnumber) | A plain REAL is a number; a select of defined types (IfcValue, IfcMeasureValue) is an entity with a `wrappedValue`. |
| [`asNumbers`](#asnumbers) |  |
| [`assemblyTree`](#assemblytree) | The element assemblies of a file (an IfcElementAssembly such as a stair or a curtain wall). |
| [`asString`](#asstring) |  |
| [`attributeOf`](#attributeof) | The value of attribute `name`, direct or inverse, or undefined when the class has no such attribute: for code that reads one name across classes. |
| [`attributesOf`](#attributesof) | The direct attributes with a text, number or boolean value, in declaration order. |
| [`blankIfc`](#blankifc) | A blank IFC4 file: project, site, building and storey, with metric units and a model context, so later geometry has somewhere to live. |
| [`byGuidOrNull`](#byguidornull) |  |
| [`byIdOrNull`](#byidornull) |  |
| [`className`](#classname) | 'window' → 'IfcWindow'; an empty name gives ''. |
| [`describeElement`](#describeelement) | Everything the properties panel shows of an element. |
| [`displayName`](#displayname) |  |
| [`editPset`](#editpset) | Writes properties of one property set of an occurrence; the set is added when it is missing. |
| [`elementFilter`](#elementfilter) | Bonsai's IfcImporter.process_element_filter, as the desktop runs it: every IfcElement (and IfcProxy on IFC2X3 and IFC4) and spatial element, without IfcFeatureElement except IfcSurfaceFeature. |
| [`ensurePlugin`](#ensureplugin) |  |
| [`formatScalar`](#formatscalar) | A value for one table cell. |
| [`georefOf`](#georefof) | Without a coordinate operation the matrix is the identity and the units are still given. |
| [`hasAttribute`](#hasattribute) | Whether the class of `entity` has attribute `name`, direct or inverse. |
| [`ifcRuntime`](#ifcruntime) | ifcopenshell.init() starts the wasm once and gives the same runtime after. |
| [`inFile`](#infile) |  |
| [`isSpatial`](#isspatial) | bonsai.tool.Root.get_spatial_element_class |
| [`iteratorThreads`](#iteratorthreads) | Native iterator threads. |
| [`KERNEL`](#kernel) |  |
| [`KERNEL_PLUGINS`](#kernelplugins) | One kernel, the fast one: each element goes to the first kernel that converts it. |
| [`loadSchema`](#loadschema) |  |
| [`openIfc`](#openifc) | Opens IFC bytes and loads what their schema needs. |
| [`prioritisedContexts`](#prioritisedcontexts) | ifcopenshell.util.representation.get_prioritised_contexts: every IfcGeometricRepresentationContext ranked by (ContextType, ContextIdentifier, TargetView, TargetScale), highest first. |
| [`projectLengthToMeters`](#projectlengthtometers) | Metres per project length unit (calculate_unit_scale for LENGTHUNIT). |
| [`psetsOf`](#psetsof) | The property or quantity sets of an element, with the values of its type under those of the occurrence (util.element.get_psets). |
| [`psetValues`](#psetvalues) | The raw values of an occurrence's own property sets: { set: { property: value \| value[] } }. |
| [`readSchema`](#readschema) | The schema that the FILE_SCHEMA of IFC bytes names, in lower case. |
| [`scalarsOf`](#scalarsof) | The direct attributes whose value is a text, a number or a boolean. |
| [`spatialElements`](#spatialelements) | The elements a container holds, for its row once it opens. |
| [`spatialTree`](#spatialtree) | The project and its spatial parts; no elements yet. |
| [`storeyOf`](#storeyof) | The storey an element is in, through its containers and aggregates. |
| [`streamShapes`](#streamshapes) | Streams the geometry of `file` as the desktop viewer does. |
| [`summarizeElement`](#summarizeelement) | An element in names only: its class, STEP id, a few attributes, and the names of its first property sets. |
| [`summarizeFile`](#summarizefile) | What a file holds, in counts and names. |
| [`warmIfc`](#warmifc) | The schema, the mapping and the kernels a geometry stream needs, so the first model does not pay for them. |

### `asEntities`

```ts
asEntities(value: AttributeValueType | undefined): EntityInstance[]
```

### `asEntity`

```ts
asEntity(value: AttributeValueType | undefined): EntityInstance | null
```

### `asNumber`

```ts
asNumber(value: AttributeValueType | undefined, fallback: number): number
asNumber(value: AttributeValueType | undefined, fallback?: number | undefined): number | undefined
```

A plain REAL is a number; a select of defined types (IfcValue, IfcMeasureValue) is an entity with a `wrappedValue`.

### `asNumbers`

```ts
asNumbers(value: AttributeValueType | undefined): number[]
```

### `assemblyTree`

```ts
assemblyTree(file: File): Assembly[]
```

The element assemblies of a file (an IfcElementAssembly such as a stair or a curtain wall). Spatial decomposition is left out, so a click never selects a whole storey.

### `asString`

```ts
asString(value: AttributeValueType | undefined): string
```

### `attributeOf`

```ts
attributeOf(entity: EntityInstance, name: string): AttributeValueType | EntityInstance[] | undefined
```

The value of attribute `name`, direct or inverse, or undefined when the class has no such attribute: for code that reads one name across classes.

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

### `byGuidOrNull`

```ts
byGuidOrNull(file: File, guid: string): EntityInstance | null
```

### `byIdOrNull`

```ts
byIdOrNull(file: File, id: number): EntityInstance | null
```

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

### `elementFilter`

```ts
elementFilter(file: File, voidLimit?: number): { net: Set<number>; gross: Set<number>; }
```

Bonsai's IfcImporter.process_element_filter, as the desktop runs it: every IfcElement (and IfcProxy on IFC2X3 and IFC4) and spatial element, without IfcFeatureElement except IfcSurfaceFeature. An element with more openings than the void limit goes to `gross`, drawn without opening subtractions.

### `ensurePlugin`

```ts
ensurePlugin(runtime: IfcOpenShell, kind: PluginKind, id: string): Promise<void>
```

### `formatScalar`

```ts
formatScalar(value: unknown): string | null
```

A value for one table cell. References, lists and IFC null are null, as the C++ `format_scalar`.

### `georefOf`

```ts
georefOf(file: File): Georef
```

Without a coordinate operation the matrix is the identity and the units are still given.

### `hasAttribute`

```ts
hasAttribute(entity: EntityInstance, name: string): boolean
```

Whether the class of `entity` has attribute `name`, direct or inverse. ifcopenshell throws for a name its class does not have.

### `ifcRuntime`

```ts
ifcRuntime(): Promise<IfcOpenShell>
```

ifcopenshell.init() starts the wasm once and gives the same runtime after.

### `inFile`

```ts
inFile<T>(find: () => T): T | null
```

### `isSpatial`

```ts
isSpatial(entity: EntityInstance): boolean
```

bonsai.tool.Root.get_spatial_element_class

### `iteratorThreads`

```ts
iteratorThreads(requested: number | undefined, env?: { crossOriginIsolated?: boolean | undefined; navigator?: { hardwareConcurrency?: number | undefined; } | undefined; }, threadsSupported?: boolean): number
```

Native iterator threads. They need a pthreads build of the wasm and cross-origin isolation; without both the count is 1, and a request is clamped the same way.

### `KERNEL`

```ts
KERNEL: string
```

### `KERNEL_PLUGINS`

```ts
KERNEL_PLUGINS: readonly string[]
```

One kernel, the fast one: each element goes to the first kernel that converts it. cgal-simple takes most faceted geometry, manifold and OpenCASCADE the rest, and passthrough gives tessellated items as they are.

### `loadSchema`

```ts
loadSchema(schema: string): Promise<void>
```

### `openIfc`

```ts
openIfc(bytes: Uint8Array<ArrayBufferLike>, filename: string, { lazy }?: { lazy?: boolean | undefined; }): Promise<File>
```

Opens IFC bytes and loads what their schema needs. `lazy` is a live file: one index pass, then each instance parses when it is first read. A file to stream also gets the mapping and the kernels.

### `prioritisedContexts`

```ts
prioritisedContexts(file: File): number[]
```

ifcopenshell.util.representation.get_prioritised_contexts: every IfcGeometricRepresentationContext ranked by (ContextType, ContextIdentifier, TargetView, TargetScale), highest first.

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

### `readSchema`

```ts
readSchema(bytes: Uint8Array<ArrayBufferLike>): string
```

The schema that the FILE_SCHEMA of IFC bytes names, in lower case.

### `scalarsOf`

```ts
scalarsOf(entity: EntityInstance): Record<string, string | number | boolean>
```

The direct attributes whose value is a text, a number or a boolean.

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

### `streamShapes`

```ts
streamShapes(file: File, { only, numThreads, onShape, onProgress, signal }: StreamOptions): Promise<StreamResult>
```

Streams the geometry of `file` as the desktop viewer does.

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

### `warmIfc`

```ts
warmIfc(schema?: string): Promise<IfcOpenShell>
```

The schema, the mapping and the kernels a geometry stream needs, so the first model does not pay for them. Never on several workers at once: parallel plugin loads contend.

## Types

`Assembly`, `ElementDescription`, `ElementSummary`, `FileSummary`, `Georef`, `PropertySpec`, `Row`, `RowSet`, `Shape`, `SpatialNode`, `StreamOptions`, `StreamResult`
