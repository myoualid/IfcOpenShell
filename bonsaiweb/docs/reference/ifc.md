# ifc

Read and edit IFC data: elements, property sets, the spatial tree,
georeferencing. It works on any IFC file, also in Node, with no engine.

Import it from `@aeco-dev/bonsaiweb`.

## Functions

### appendType()

```ts
function appendType(
   file, 
   library, 
   guid
): Promise<EntityInstance>;
```

Copies a type (an IfcTypeProduct, such as a door type or a title block
template) from another IFC file into a file, as IfcOpenShell's
append_asset does: its shapes, its property sets, its materials, its
styles. The two files can have different schemas and different length
units: the lengths go to the unit of the file. A type with the same
GlobalId in the file stays as it is; a material, a profile or a style with
the same name in the file is used again. Returns the type of the file.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `library` | `File` |
| `guid` | `string` |

#### Returns

`Promise`\<`EntityInstance`\>

#### Example

```ts
import { readFile, writeFile } from 'node:fs/promises';
import { appendType, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const library = await openIfc( new Uint8Array( await readFile( 'library.ifc' ) ), 'library.ifc' );
const doorType = library.byType( 'IfcDoorType' )[ 0 ]!;
console.log( ( await appendType( ifc, library, String( doorType.get( 'GlobalId' ) ) ) ).get( 'Name' ) );
await writeFile( 'model.ifc', ifc.toString() );
```

***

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

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { assemblyTree, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
for ( const assembly of await assemblyTree( ifc ) ) console.log( assembly.objects, assembly.children.length, 'parts' );
```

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

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { attributesOf, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
for ( const { key, value } of await attributesOf( ifc.byType( 'IfcWall' )[ 0 ] ) ) console.log( key, value );   // GlobalId, Name, …
```

***

### blankIfc()

```ts
function blankIfc(name?): Promise<File>;
```

A blank IFC4 file: a project, a site, a building and a storey, with metric
units and a model context, so that you can add geometry to it.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `name?` | `string` |

#### Returns

`Promise`\<`File`\>

#### Example

```ts
import { blankIfc, summarizeFile } from '@aeco-dev/bonsaiweb';

const ifc = await blankIfc( 'My project' );   // IFC4: a project, a site, a building, a storey, metric units
console.log( await summarizeFile( ifc ) );
```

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

#### Example

```ts
import { className } from '@aeco-dev/bonsaiweb';

console.log( await className( 'window' ) );    // 'IfcWindow'
console.log( await className( 'IfcWall' ) );   // 'IfcWall'
```

***

### describeElement()

```ts
function describeElement(element): Promise<ElementDescription>;
```

Everything the properties panel shows of an element. Of its relations, it
reads only the type and the storey: to read all of them is too slow on large
models.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `element` | `EntityInstance` |

#### Returns

`Promise`\<[`ElementDescription`](#elementdescription)\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { describeElement, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const { entity, attributes, property_sets } = await describeElement( ifc.byType( 'IfcWall' )[ 0 ] );
console.log( entity.entity_class, attributes.length, property_sets.map( ( set ) => set.title ) );
```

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

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { displayName, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
for ( const element of ifc.byType( 'IfcProduct' ) ) console.log( await displayName( element ) );   // its Name, or its class
```

***

### editPset()

```ts
function editPset(
   element, 
   name, 
   properties
): Promise<EntityInstance>;
```

Writes properties to one property set of an occurrence. When the set does not
exist, it adds it. Give each property its value, or { value, type, kind } to
choose the IFC type and the kind of a new property. An existing property
keeps its kind and its type. The value null removes the property. Call it in
a step(): the step records the change and marks the file edited.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `element` | `EntityInstance` |
| `name` | `string` |
| `properties` | `Record`\<`string`, `unknown`\> |

#### Returns

`Promise`\<`EntityInstance`\>

#### Example

```ts
import { readFile, writeFile } from 'node:fs/promises';
import { editPset, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const wall = ifc.byType( 'IfcWall' )[ 0 ];
await editPset( wall, 'Pset_WallCommon', { FireRating: 'REI60', IsExternal: true } );   // adds the set when it is not there
await writeFile( 'edited.ifc', ifc.toString() );
```

***

### georefOf()

```ts
function georefOf(file): Promise<Georef>;
```

Where an IFC file is on the map. When the file has no coordinate operation,
the matrix is the identity matrix. The units are always given.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<[`Georef`](#georef)\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { georefOf, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const { hasCoordinateOperation, matrix } = await georefOf( ifc );
if ( hasCoordinateOperation ) console.log( 'map x, y, z:', matrix[ 12 ], matrix[ 13 ], matrix[ 14 ] );
```

***

### isSpatial()

```ts
function isSpatial(entity): Promise<boolean>;
```

Returns true when the entity is a spatial element: an IfcSpatialElement, or
an IfcSpatialStructureElement in IFC2X3.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `entity` | `EntityInstance` |

#### Returns

`Promise`\<`boolean`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { isSpatial, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
console.log( await isSpatial( ifc.byType( 'IfcBuildingStorey' )[ 0 ] ) );   // true
console.log( await isSpatial( ifc.byType( 'IfcWall' )[ 0 ] ) );             // false
```

***

### openIfc()

```ts
function openIfc(
   bytes, 
   filename, 
   options?
): Promise<File>;
```

Opens IFC bytes and loads their schema and its mapping. With `lazy`, the file
is read in one fast index pass, and each instance is parsed when it is first
read. streamShapes() loads the kernels.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `bytes` | `Uint8Array` |
| `filename` | `string` |
| `options?` | \{ `lazy?`: `boolean`; \} |
| `options.lazy?` | `boolean` |

#### Returns

`Promise`\<`File`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc } from '@aeco-dev/bonsaiweb';

// Node, a worker or a page: no engine is necessary
const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
console.log( ifc.schema, ifc.byType( 'IfcWall' ).length, 'walls' );
```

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

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc, projectLengthToMeters } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
console.log( await projectLengthToMeters( ifc ) );   // 0.001 for a file in millimetres
```

***

### psetsOf()

```ts
function psetsOf(element, options?): Promise<Record<string, Record<string, string>>>;
```

The property sets or the quantity sets of an element, as
util.element.get_psets gives them: the values of its type, with the values of
the occurrence in place of them where both have the property.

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

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc, psetsOf } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const wall = ifc.byType( 'IfcWall' )[ 0 ];
console.log( await psetsOf( wall ) );                       // property and quantity sets, as text
console.log( await psetsOf( wall, { qtosOnly: true } ) );   // only the quantity sets
```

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

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc, psetValues } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const psets = await psetValues( ifc.byType( 'IfcWall' )[ 0 ] );
console.log( psets.Pset_WallCommon?.FireRating );   // values keep their type: string, number, boolean
```

***

### spatialElements()

```ts
function spatialElements(file, containerId): Promise<SpatialNode[]>;
```

The elements that a spatial container holds. The spatial tree panel reads
them when the user opens the row of the container.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `containerId` | `number` |

#### Returns

`Promise`\<[`SpatialNode`](#spatialnode)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc, spatialElements } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const storey = ifc.byType( 'IfcBuildingStorey' )[ 0 ];
for ( const element of await spatialElements( ifc, storey.id() ) ) console.log( element.type, element.name );
```

***

### spatialTree()

```ts
function spatialTree(file): Promise<SpatialNode[]>;
```

The project and its spatial elements (sites, buildings, storeys, spaces),
without the elements they hold. spatialElements() gives those.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<[`SpatialNode`](#spatialnode)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc, spatialTree } from '@aeco-dev/bonsaiweb';
import type { SpatialNode } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const print = ( node: SpatialNode, depth = 0 ): void => {

	console.log( '  '.repeat( depth ) + node.type, node.name );
	for ( const child of node.children ) print( child, depth + 1 );

};
for ( const root of await spatialTree( ifc ) ) print( root );   // project, site, building, storeys
```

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

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc, storeyOf } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const storey = await storeyOf( ifc.byType( 'IfcWall' )[ 0 ] );   // null when it is on no storey
console.log( storey?.get( 'Name' ) );
```

***

### summarizeElement()

```ts
function summarizeElement(element): Promise<ElementSummary>;
```

An element as text: its class, its STEP id, some attributes, and the names of
its first property sets.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `element` | `EntityInstance` |

#### Returns

`Promise`\<[`ElementSummary`](#elementsummary)\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc, summarizeElement } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const summary = await summarizeElement( ifc.byType( 'IfcWall' )[ 0 ] );
console.log( summary.class, summary.step, summary.attrs.Name, summary.psets );   // short: for a list or a log
```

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

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc, summarizeFile } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const { schema, project, products, types } = await summarizeFile( ifc );
console.log( schema, project, products, types );   // 'IFC4' 'My project' 13 { IfcWall: 4, … }
```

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

What summarizeElement() gives: an element as text only.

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
| <a id="property-type"></a> `type?` | `string` | the IFC type of the value of a new property, for example 'IfcIdentifier' |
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

One shape in the form that streamShapes of the viewer takes. When an earlier
shape had the same geometry id, the arrays are empty: the viewer uses the
earlier geometry.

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
| <a id="property-iscontainer"></a> `isContainer` | `boolean` | true for a spatial element: spatialElements() gives the elements it holds |
| <a id="property-name-1"></a> `name` | `string` | - |
| <a id="property-type-2"></a> `type` | `string` | - |

## Type Aliases

### PropertyKind

```ts
type PropertyKind = "single" | "enum" | "list";
```

How a property holds its value: one value, one of a list, or a list.
