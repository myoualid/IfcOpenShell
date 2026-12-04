# ifc

Read and write the IFC data of a live file: elements, property sets, the
spatial tree, georeferencing. The only code that imports ifcopenshell.

Import it from `@aeco-dev/bonsaiweb/ifc`.

## Interfaces

### Assembly

An assembly as IfcViewer.setAssemblies takes it: the assembly and its
parts that have no parts of their own, and its sub-assemblies.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-children"></a> `children` | [`Assembly`](#assembly)[] |
| <a id="property-objects"></a> `objects` | `string`[] |

***

### ElementDescription

What describeElement() gives: an element as the properties panel shows it.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-attributes"></a> `attributes` | [`Row`](#row)[] |
| <a id="property-entity"></a> `entity` | `object` |
| `entity.entity_class` | `string` |
| `entity.predefined_type` | `string` |
| <a id="property-property_sets"></a> `property_sets` | [`RowSet`](#rowset)[] |
| <a id="property-quantity_sets"></a> `quantity_sets` | [`RowSet`](#rowset)[] |
| <a id="property-relationships"></a> `relationships` | [`Row`](#row)[] |

***

### ElementSummary

What summarizeElement() gives: an element in names only.

#### Extended by

- [`ObjectSummary`](object.md#objectsummary)

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-attrs"></a> `attrs` | `Record`\<`string`, `string`\> |
| <a id="property-class"></a> `class` | `string` |
| <a id="property-psets"></a> `psets` | `string`[] |
| <a id="property-step"></a> `step` | `number` |

***

### FileSummary

What summarizeFile() gives: an IFC file in names and counts.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-products"></a> `products` | `number` | - |
| <a id="property-project"></a> `project` | `string` \| `null` | - |
| <a id="property-schema"></a> `schema` | `string` | - |
| <a id="property-types"></a> `types` | `Record`\<`string`, `number`\> | the 12 most frequent product classes |

***

### Georef

Where an IFC file is on the map: its map conversion as a matrix, and its units.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-hascoordinateoperation"></a> `hasCoordinateOperation` | `boolean` | - |
| <a id="property-mapunittometers"></a> `mapUnitToMeters` | `number` | - |
| <a id="property-matrix"></a> `matrix` | `Float64Array` | 4x4, column-major, in metres |
| <a id="property-projectlengthtometers"></a> `projectLengthToMeters` | `number` | - |

***

### PropertySpec

A property to write with editPset(): its value, and the measure of a new one.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-kind"></a> `kind?` | [`PropertyKind`](#propertykind) | - |
| <a id="property-type"></a> `type?` | `string` | the measure of a new property, as 'IfcIdentifier' |
| <a id="property-value"></a> `value` | `unknown` | - |

***

### Row

One row of a property table: a name and its value as text.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-key"></a> `key` | `string` |
| <a id="property-value-1"></a> `value` | `string` |

***

### RowSet

A titled table of rows: a property set, a quantity set.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-rows"></a> `rows` | [`Row`](#row)[] |
| <a id="property-title"></a> `title` | `string` |

***

### Shape

One shape in the form the viewer's streamShapes takes. A shape whose
geometry id came before carries empty arrays.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-faces"></a> `faces` | `Int32Array` | - |
| <a id="property-geometryid"></a> `geometryId` | `string` | - |
| <a id="property-guid"></a> `guid` | `string` | - |
| <a id="property-id"></a> `id` | `number` | - |
| <a id="property-materialids"></a> `materialIds` | `Int32Array` | - |
| <a id="property-materials"></a> `materials` | `Float32Array` | rgba per material |
| <a id="property-name"></a> `name` | `string` | - |
| <a id="property-placement"></a> `placement` | `Float64Array` | 4x4, column-major |
| <a id="property-type-1"></a> `type` | `string` | - |
| <a id="property-verts"></a> `verts` | `Float64Array` | - |

***

### SpatialNode

A node of the spatial tree: a site, building, storey, space, or element.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-children-1"></a> `children` | [`SpatialNode`](#spatialnode)[] | - |
| <a id="property-guid-1"></a> `guid` | `string` | - |
| <a id="property-id-1"></a> `id` | `number` | - |
| <a id="property-iscontainer"></a> `isContainer` | `boolean` | a spatial element: its elements come from spatialElements() |
| <a id="property-name-1"></a> `name` | `string` | - |
| <a id="property-type-2"></a> `type` | `string` | - |

## Type Aliases

### PropertyKind

```ts
type PropertyKind = "single" | "enum" | "list";
```

How a property holds its value: one value, one of a list, or a list.

## Functions

### assemblyTree()

```ts
function assemblyTree(file): Promise<Assembly[]>;
```

The element assemblies of a file (an IfcElementAssembly such as a stair
or a curtain wall). Spatial decomposition is left out, so a click never
selects a whole storey.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<[`Assembly`](#assembly)[]\>

***

### attributesOf()

```ts
function attributesOf(entity): Promise<Row[]>;
```

The direct attributes with a text, number or boolean value, in
declaration order.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `entity` | `EntityInstance` |

#### Returns

`Promise`\<[`Row`](#row)[]\>

***

### blankIfc()

```ts
function blankIfc(name?): Promise<File>;
```

A blank IFC4 file: project, site, building and storey, with metric units
and a model context, so later geometry has somewhere to live.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `name?` | `string` |

#### Returns

`Promise`\<`File`\>

***

### className()

```ts
function className(value): Promise<string>;
```

'window' → 'IfcWindow'; an empty name gives ''.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `value` | `unknown` |

#### Returns

`Promise`\<`string`\>

***

### describeElement()

```ts
function describeElement(element): Promise<ElementDescription>;
```

Everything the properties panel shows of an element. Its type and storey
only: a full inverse walk stalls the panel on large models.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `element` | `EntityInstance` |

#### Returns

`Promise`\<[`ElementDescription`](#elementdescription)\>

***

### displayName()

```ts
function displayName(entity): Promise<string>;
```

The Name of an entity, or its class when it has none.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `entity` | `EntityInstance` |

#### Returns

`Promise`\<`string`\>

***

### editPset()

```ts
function editPset(
   file, 
   element, 
   name, 
   properties
): Promise<EntityInstance>;
```

Writes properties of one property set of an occurrence; the set is added
when it is missing. A value is the value, or { value, type, kind } to
choose the measure and the kind of a new property. An existing property
keeps its kind and measure. null removes the property.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `element` | `EntityInstance` |
| `name` | `string` |
| `properties` | `Record`\<`string`, `unknown`\> |

#### Returns

`Promise`\<`EntityInstance`\>

***

### georefOf()

```ts
function georefOf(file): Promise<Georef>;
```

Without a coordinate operation the matrix is the identity and the units
are still given.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<[`Georef`](#georef)\>

***

### isSpatial()

```ts
function isSpatial(entity): Promise<boolean>;
```

bonsai.tool.Root.get_spatial_element_class

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `entity` | `EntityInstance` |

#### Returns

`Promise`\<`boolean`\>

***

### openIfc()

```ts
function openIfc(
   bytes, 
   filename, 
   options?
): Promise<File>;
```

Opens IFC bytes and loads what their schema needs. `lazy` is a live file:
one index pass, then each instance parses when it is first read. A file
to stream also gets the mapping and the kernels.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `bytes` | `Uint8Array` |
| `filename` | `string` |
| `options?` | \{ `lazy?`: `boolean`; \} |
| `options.lazy?` | `boolean` |

#### Returns

`Promise`\<`File`\>

***

### projectLengthToMeters()

```ts
function projectLengthToMeters(file): Promise<number>;
```

Metres per project length unit (calculate_unit_scale for LENGTHUNIT).

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<`number`\>

***

### psetsOf()

```ts
function psetsOf(element, options?): Promise<Record<string, Record<string, string>>>;
```

The property or quantity sets of an element, with the values of its type
under those of the occurrence (util.element.get_psets).

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `element` | `EntityInstance` |
| `options?` | \{ `psetsOnly?`: `boolean`; `qtosOnly?`: `boolean`; `shouldInherit?`: `boolean`; \} |
| `options.psetsOnly?` | `boolean` |
| `options.qtosOnly?` | `boolean` |
| `options.shouldInherit?` | `boolean` |

#### Returns

`Promise`\<`Record`\<`string`, `Record`\<`string`, `string`\>\>\>

***

### psetValues()

```ts
function psetValues(element): Promise<Record<string, Record<string, unknown>>>;
```

The raw values of an occurrence's own property sets: { set: { property:
value | value[] } }. Enumerated and list properties are arrays.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `element` | `EntityInstance` |

#### Returns

`Promise`\<`Record`\<`string`, `Record`\<`string`, `unknown`\>\>\>

***

### spatialElements()

```ts
function spatialElements(file, containerId): Promise<SpatialNode[]>;
```

The elements a container holds, for its row once it opens.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `containerId` | `number` |

#### Returns

`Promise`\<[`SpatialNode`](#spatialnode)[]\>

***

### spatialTree()

```ts
function spatialTree(file): Promise<SpatialNode[]>;
```

The project and its spatial parts; no elements yet.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<[`SpatialNode`](#spatialnode)[]\>

***

### storeyOf()

```ts
function storeyOf(element): Promise<EntityInstance | null>;
```

The storey an element is in, through its containers and aggregates.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `element` | `EntityInstance` |

#### Returns

`Promise`\<`EntityInstance` \| `null`\>

***

### summarizeElement()

```ts
function summarizeElement(element): Promise<ElementSummary>;
```

An element in names only: its class, STEP id, a few attributes, and the
names of its first property sets.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `element` | `EntityInstance` |

#### Returns

`Promise`\<[`ElementSummary`](#elementsummary)\>

***

### summarizeFile()

```ts
function summarizeFile(file): Promise<FileSummary>;
```

What a file holds, in counts and names.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<[`FileSummary`](#filesummary)\>
