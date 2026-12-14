# author

Authoring, as in Bonsai: types with their layer, profile and constituent
sets, materials, storeys, and walls, slabs, columns, beams, doors and
windows of those types. Lengths are in metres. It works on any IFC file,
also in Node. The app apps/model is an example page.

Import it from `@aeco-dev/bonsaiweb`.

## Functions

### authorStep()

```ts
function authorStep<T>(
   context, 
   modelId, 
   label, 
   edit
): Promise<T>;
```

Runs an edit of the live file of a model in one undo step, and draws again
the elements it changed, made or deleted, also on undo and redo. `edit`
gets the authoring functions and the file; it returns an AuthorEdit, as
the functions that change elements do, or nothing for an edit that
changes no shape (a name, a material of a set with no elements). Returns
what `edit` returned.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-t"></a> `T` *extends* `string` \| `void` \| [`AuthorEdit`](#authoredit) |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `modelId` | `string` |
| `label` | `string` |
| `edit` | (`author`, `file`) => `T` |

#### Returns

`Promise`\<`T`\>

#### Example

```ts
import { authorStep, createContext, createEngine, newModel, runOperation } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
const { modelId } = await runOperation( context, newModel );
const type = await authorStep( context, modelId, 'Add a wall type', ( author, ifc ) => author.addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200' } ) );
const wall = await authorStep( context, modelId, 'Draw a wall', ( author, ifc ) => author.addWall( ifc, { type, start: [ 0, 0 ], end: [ 4, 0 ] } ) );
console.log( wall.guid );
```

***

### loadAuthoring()

```ts
function loadAuthoring(): Promise<__module>;
```

The authoring functions, loaded on the first call: types and their layer,
profile and constituent sets, materials, storeys, and walls, slabs,
columns, beams, doors and windows. Each takes an ifcopenshell File and
lengths in metres. On a live model, call the functions that change the
file in authorStep.

#### Returns

`Promise`\<`__module`\>

#### Example

```ts
import { blankIfc, loadAuthoring } from '@aeco-dev/bonsaiweb';

const ifc = await blankIfc();
const author = await loadAuthoring();
const type = author.addType( ifc, { ifcClass: 'IfcWallType', name: 'Cavity wall', layers: [ { material: 'Brick', thickness: 0.1 }, { material: 'Block', thickness: 0.1 } ] } );
const wall = author.addWall( ifc, { type, start: [ 0, 0 ], end: [ 5, 0 ], height: 3 } );
console.log( author.readElement( ifc, wall.guid! ) );
```

## Interfaces

### AuthoredElement

An element that the authoring functions made, as the inspector shows it.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-at"></a> `at?` | [`Vec2`](#vec2) | columns: the point on the plan |
| <a id="property-end"></a> `end?` | [`Vec2`](#vec2) | - |
| <a id="property-guid"></a> `guid` | `string` | - |
| <a id="property-height"></a> `height?` | `number` | walls and columns: the height; beams: the height of the axis above the storey |
| <a id="property-ifcclass"></a> `ifcClass` | `string` | - |
| <a id="property-name"></a> `name` | `string` | - |
| <a id="property-offset"></a> `offset?` | `number` | - |
| <a id="property-outline"></a> `outline?` | [`Vec2`](#vec2)[] | slabs: the outline on the plan |
| <a id="property-start"></a> `start?` | [`Vec2`](#vec2) | walls and beams: the two ends of the axis on the plan |
| <a id="property-storey"></a> `storey` | `string` \| `null` | the GlobalId of its storey, or null |
| <a id="property-type"></a> `type` | `string` \| `null` | the GlobalId of its type, or null |
| <a id="property-wall"></a> `wall?` | `string` | doors and windows: the GlobalId of the wall and the distance from its start |

***

### AuthorEdit

What an edit changed: the element it made (or null), the elements whose
shape changed, and the GlobalIds of the elements it deleted. A page draws
the changed elements again.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-changed"></a> `changed` | `string`[] |
| <a id="property-guid-1"></a> `guid` | `string` \| `null` |
| <a id="property-removed"></a> `removed` | `string`[] |

***

### ConstituentInfo

One constituent of a constituent set.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-fraction"></a> `fraction` | `number` \| `null` | the fraction of the element, from 0 to 1, or null |
| <a id="property-material"></a> `material` | `string` | - |
| <a id="property-name-1"></a> `name` | `string` | - |

***

### ElementType

A type: what the elements of the type share.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-constituents"></a> `constituents` | [`ConstituentInfo`](#constituentinfo)[] | doors and windows |
| <a id="property-count"></a> `count` | `number` | how many elements are of the type |
| <a id="property-guid-2"></a> `guid` | `string` | - |
| <a id="property-ifcclass-1"></a> `ifcClass` | `string` | - |
| <a id="property-kind"></a> `kind` | [`TypeKind`](#typekind) | - |
| <a id="property-layers"></a> `layers` | [`LayerInfo`](#layerinfo)[] | the layers, outside first: walls and slabs |
| <a id="property-name-2"></a> `name` | `string` | - |
| <a id="property-opening"></a> `opening` | [`OpeningInfo`](#openinginfo) \| `null` | - |
| <a id="property-predefinedtype"></a> `predefinedType` | `string` | - |
| <a id="property-profile"></a> `profile` | [`ProfileInfo`](#profileinfo) \| `null` | columns, beams and members |
| <a id="property-thickness"></a> `thickness` | `number` | the sum of the layer thicknesses |

***

### LayerInfo

One layer of a layer set.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-material-1"></a> `material` | `string` |
| <a id="property-name-3"></a> `name` | `string` |
| <a id="property-thickness-1"></a> `thickness` | `number` |

***

### MaterialInfo

A material: its name is its key.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-category"></a> `category` | `string` | - |
| <a id="property-color"></a> `color` | \[`number`, `number`, `number`\] \| `null` | red, green, blue from 0 to 1; null when the material has no colour |
| <a id="property-name-4"></a> `name` | `string` | - |
| <a id="property-uses"></a> `uses` | `number` | how many layers, profiles and constituents use it |

***

### OpeningInfo

The dimensions of a door or a window type.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-height-1"></a> `height` | `number` | - |
| <a id="property-operation"></a> `operation` | `string` | IfcDoorType OperationType, or IfcWindowType PartitioningType |
| <a id="property-sill"></a> `sill` | `number` | the height of the bottom above the floor of the storey |
| <a id="property-width"></a> `width` | `number` | - |

***

### ProfileInfo

The parameterized profile of a profile set.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-ifcclass-2"></a> `ifcClass` | `string` | the IFC class, such as IfcIShapeProfileDef |
| <a id="property-material-2"></a> `material` | `string` | - |
| <a id="property-name-5"></a> `name` | `string` | - |
| <a id="property-params"></a> `params` | `Record`\<`string`, `number`\> | the dimensions of the profile by attribute name, in metres |

***

### StoreyInfo

A building storey.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-elevation"></a> `elevation` | `number` |
| <a id="property-guid-3"></a> `guid` | `string` |
| <a id="property-name-6"></a> `name` | `string` |

## Type Aliases

### Authoring

```ts
type Authoring = typeof Layer;
```

The authoring functions: the module src/ifc/author.ts.

***

### TypeKind

```ts
type TypeKind = "layers" | "profile" | "opening";
```

How a type gives the shape of its elements, as in Bonsai: a layer set
(walls, slabs), a profile set (columns, beams, members), or the
dimensions of a door or a window with a constituent set.

***

### Vec2

```ts
type Vec2 = [number, number];
```

A point on the plan of a storey, in metres.
