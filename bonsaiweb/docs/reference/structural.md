# structural

The structural analysis model of an IFC file: read the nodes, members,
supports, load cases, combinations, loads and results, and edit the load
cases, the loads and the supports. It works on any IFC file, also in Node,
with no engine. The app apps/structural is an example page.

Import it from `@aeco-dev/bonsaiweb`.

## Functions

### addLoad()

```ts
function addLoad(file, spec): Promise<string>;
```

Adds a load in a load case, on a node or a member: a point load
(IfcStructuralLoadSingleForce) on a node, a line load
(IfcStructuralLoadLinearForce) on a curve member, an area load
(IfcStructuralLoadPlanarForce) on a surface member. Give the values by their
IFC names, in the units of the file, in the axes of the world. Returns the
GlobalId of the load.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `spec` | \{ `caseId`: `string`; `name?`: `string`; `on`: `string`; `values`: [`LoadValues`](#loadvalues); \} |
| `spec.caseId` | `string` |
| `spec.name?` | `string` |
| `spec.on` | `string` |
| `spec.values` | [`LoadValues`](#loadvalues) |

#### Returns

`Promise`\<`string`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addLoad, openIfc, readStructural } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
const beam = model?.members.find( ( member ) => member.kind === 'curve' );
if ( model?.cases[ 0 ] && beam ) {

	// 5 kN/m down on the beam, if the file is in newtons
	await addLoad( ifc, { caseId: model.cases[ 0 ].id, on: beam.id, values: { LinearForceZ: - 5000 } } );

}
```

***

### addLoadCase()

```ts
function addLoadCase(
   file, 
   modelId, 
   spec?
): Promise<string>;
```

Adds a load case to an analysis model. `actionType` and `actionSource` take
the values of IFC: PERMANENT_G, VARIABLE_Q…; DEAD_LOAD_G, SNOW_S, WIND_W….
Returns the GlobalId of the load case.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `modelId` | `string` |
| `spec?` | `Partial`\<`Pick`\<[`LoadCase`](#loadcase), `"name"` \| `"actionType"` \| `"actionSource"`\>\> |

#### Returns

`Promise`\<`string`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addLoadCase, openIfc, readStructural } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
if ( model ) console.log( await addLoadCase( ifc, model.id, { name: 'Snow', actionType: 'VARIABLE_Q', actionSource: 'SNOW_S' } ) );
```

***

### addLoadCombination()

```ts
function addLoadCombination(
   file, 
   modelId, 
   combination
): Promise<string>;
```

Adds a load combination to an analysis model: the factor of each load case,
by GlobalId, and its purpose (ULS, SLS…). Returns its GlobalId.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `modelId` | `string` |
| `combination` | \{ `factors`: `Record`\<`string`, `number`\>; `name?`: `string`; `purpose?`: `string`; \} |
| `combination.factors` | `Record`\<`string`, `number`\> |
| `combination.name?` | `string` |
| `combination.purpose?` | `string` |

#### Returns

`Promise`\<`string`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addLoadCombination, openIfc, readStructural } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
const [ dead, wind ] = model?.cases ?? [];
if ( model && dead && wind ) await addLoadCombination( ifc, model.id, { name: 'ULS', purpose: 'ULS', factors: { [ dead.id ]: 1.35, [ wind.id ]: 1.5 } } );
```

***

### analyse()

```ts
function analyse(model, options?): Promise<AnalysisResults>;
```

A linear static analysis of an analysis model, first order: the results of
each load case, then of each combination (the factored sum of its cases).
One element for each curve member, exact for a uniform load; moment hinges;
point, line, area and self-weight loads; springs. An area load goes to the
members in the plane of its surface, by tributary area. It does not change
the file. The results have the shape of the results of an IFC file, and
`warnings` has a sentence for each item that the analysis leaves out.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `model` | [`StructuralModel`](#structuralmodel) |
| `options?` | \{ `stations?`: `number`; \} |
| `options.stations?` | `number` |

#### Returns

`Promise`\<[`AnalysisResults`](#analysisresults)\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { analyse, openIfc, readStructural } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
const { results, warnings } = await analyse( model! );
console.log( results.length, 'results', warnings );
```

***

### analyseFrame3dd()

```ts
function analyseFrame3dd(
   model, 
   runFrame3dd, 
   options?
): Promise<AnalysisResults>;
```

The analysis of an analysis model by Frame3DD, an open-source frame solver:
the results of each load case and combination, in the shape that `analyse`
gives. Give it `runFrame3dd` of the library `@aeco-dev/frame3dd-wasm`
(GPL-3): this function writes the input file of Frame3DD and reads its
output files, and does not import the library. Frame3DD solves first
order, without shear deformation; a moment hinge is a short stub with
almost no bending stiffness, and a spring support is fixed.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `model` | [`StructuralModel`](#structuralmodel) |
| `runFrame3dd` | [`RunFrame3dd`](#runframe3dd) |
| `options?` | \{ `stations?`: `number`; \} |
| `options.stations?` | `number` |

#### Returns

`Promise`\<[`AnalysisResults`](#analysisresults)\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { analyseFrame3dd, openIfc, readStructural } from '@aeco-dev/bonsaiweb';
import { runFrame3dd } from '@aeco-dev/frame3dd-wasm';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
const { results, warnings } = await analyseFrame3dd( model!, runFrame3dd );
console.log( results.length, 'results', warnings );
```

***

### analysisFrame()

```ts
function analysisFrame(model): Promise<AnalysisFrame>;
```

The frame of an analysis model, for a solver: an element for each curve
member with its ends on nodes, a profile and a material, and the loads of
each load case on the frame. Area loads and self weight are uniform loads
on the elements. `analyse` solves this frame; a solver plugin can too.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `model` | [`StructuralModel`](#structuralmodel) |

#### Returns

`Promise`\<[`AnalysisFrame`](#analysisframe)\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { analysisFrame, openIfc, readStructural } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
const frame = await analysisFrame( model! );
console.log( frame.elements.length, 'elements', frame.cases.length, 'load cases', frame.warnings );
```

***

### checkMembers()

```ts
function checkMembers(
   model, 
   results, 
   limits?
): Promise<MemberCheck[]>;
```

Checks each curve member of a model with results: the preliminary
utilisation of its cross-section in the ULS combinations (axial force and
bending, plastic moduli, γM0 = 1, no buckling and no shear), the deflection
of a beam relative to its ends and the drift of a column in the SLS
combinations.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `model` | [`StructuralModel`](#structuralmodel) |
| `results` | [`StructuralResult`](#structuralresult)[] |
| `limits?` | [`CheckLimits`](#checklimits) |

#### Returns

`Promise`\<[`MemberCheck`](#membercheck)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { analyse, checkMembers, openIfc, readStructural } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
const checks = await checkMembers( model!, ( await analyse( model! ) ).results );
for ( const check of checks.filter( ( item ) => item.status !== 'ok' ) ) console.log( check.name, check.status );
```

***

### combinationsEN1990()

```ts
function combinationsEN1990(cases): Promise<CombinationPlan[]>;
```

The load combinations of EN 1990 for some load cases. ULS, 6.10: 1.35 for
the permanent cases, 1.5 for the leading variable case, 1.5 ψ0 for the
others, and 1.0 for the permanent cases with each wind case leading. SLS:
characteristic, frequent and quasi-permanent. The ψ factors come from the
action source of each case (table A1.1, offices for a live load). The cases
of one source are alternatives; accidental cases are left out.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `cases` | [`LoadCase`](#loadcase)[] |

#### Returns

`Promise`\<[`CombinationPlan`](#combinationplan)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addLoadCombination, combinationsEN1990, openIfc, readStructural } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
for ( const combination of await combinationsEN1990( model?.cases ?? [] ) ) await addLoadCombination( ifc, model!.id, combination );
```

***

### combineResults()

```ts
function combineResults(model, caseResults): Promise<StructuralResult[]>;
```

The results of the combinations of a model, from the results of its load
cases: the factored sum of the cases, after the results of the cases. A
solver plugin solves the cases, and this adds the combinations.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `model` | [`StructuralModel`](#structuralmodel) |
| `caseResults` | [`StructuralResult`](#structuralresult)[] |

#### Returns

`Promise`\<[`StructuralResult`](#structuralresult)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { analyse, combineResults, openIfc, readStructural } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
const cases = ( await analyse( model! ) ).results.filter( ( result ) => model!.cases.some( ( item ) => item.id === result.for ) );
console.log( ( await combineResults( model!, cases ) ).length );
```

***

### editLoad()

```ts
function editLoad(
   file, 
   loadId, 
   values
): Promise<void>;
```

Changes the values of a load. A value that is not given stays as it is.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `loadId` | `string` |
| `values` | [`LoadValues`](#loadvalues) |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { editLoad, openIfc, readStructural } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
const load = model?.loads.find( ( item ) => item.kind === 'line' );
if ( load ) await editLoad( ifc, load.id, { LinearForceZ: - 15000 } );
```

***

### editLoadCase()

```ts
function editLoadCase(
   file, 
   caseId, 
   changes
): Promise<void>;
```

Changes the name, the action type or the action source of a load case.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `caseId` | `string` |
| `changes` | `Partial`\<`Pick`\<[`LoadCase`](#loadcase), `"name"` \| `"actionType"` \| `"actionSource"`\>\> |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { editLoadCase, openIfc, readStructural } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
const first = model?.cases[ 0 ];
if ( first ) await editLoadCase( ifc, first.id, { name: 'Self weight' } );
```

***

### envelope()

```ts
function envelope(results, id): Promise<[StructuralResult, StructuralResult]>;
```

The envelope of some results: for each value of each member and support,
the largest (`max`) and the smallest (`min`), for the id that it is given.
`from` tells, for each value, the id of the result that gives it.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `results` | [`StructuralResult`](#structuralresult)[] |
| `id` | `string` |

#### Returns

`Promise`\<\[[`StructuralResult`](#structuralresult), [`StructuralResult`](#structuralresult)\]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { analyse, envelope, openIfc, readStructural } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
const { results } = await analyse( model! );
const uls = model!.combinations.filter( ( item ) => item.purpose === 'ULS' ).map( ( item ) => item.id );
const [ max, min ] = await envelope( results.filter( ( result ) => uls.includes( result.for ) ), 'envelope:ULS' );
console.log( max.reactions.length, min.reactions.length );
```

***

### loadTakedown()

```ts
function loadTakedown(model, result): Promise<TakedownRow[]>;
```

The load takedown of a result: for each line of columns, the axial force at
the bottom of each column, by the level of its top.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `model` | [`StructuralModel`](#structuralmodel) |
| `result` | [`StructuralResult`](#structuralresult) |

#### Returns

`Promise`\<[`TakedownRow`](#takedownrow)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { analyse, loadTakedown, openIfc, readStructural } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
const [ first ] = ( await analyse( model! ) ).results;
if ( first ) for ( const row of await loadTakedown( model!, first ) ) console.log( row.name, row.levels );
```

***

### memberAxes()

```ts
function memberAxes(member): object;
```

The local axes of a curve member: x along it, z its Axis (else the up
direction across it, or global X for a vertical member), y = z × x. A
positive MomentY puts the -z side in tension; a positive MomentZ the -y
side; a positive ForceX is tension.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `member` | `Pick`\<[`StructuralMember`](#structuralmember), `"points"` \| `"axis"`\> |

#### Returns

`object`

| Name | Type |
| ------ | ------ |
| `x` | [`Vec3`](context.md#vec3) |
| `y` | [`Vec3`](context.md#vec3) |
| `z` | [`Vec3`](context.md#vec3) |

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { memberAxes, openIfc, readStructural } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
const { x, z } = memberAxes( model!.members[ 0 ]! );
console.log( 'along', x, 'up', z );
```

***

### reactionSchedule()

```ts
function reactionSchedule(model, results): Promise<ReactionRow[]>;
```

The schedule of the support reactions: for each support, the reaction of
each load case, and the largest and smallest of the ULS and the SLS
combinations.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `model` | [`StructuralModel`](#structuralmodel) |
| `results` | [`StructuralResult`](#structuralresult)[] |

#### Returns

`Promise`\<[`ReactionRow`](#reactionrow)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { analyse, openIfc, reactionSchedule, readStructural } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
for ( const row of await reactionSchedule( model!, ( await analyse( model! ) ).results ) ) console.log( row.name, row.max.ULS?.ForceZ );
```

***

### readStructural()

```ts
function readStructural(file): Promise<StructuralModel[]>;
```

The analysis models of an IFC file (IfcStructuralAnalysisModel), as plain
data: the nodes and their supports, the members, the load cases, the load
combinations, the loads and the results. Lengths are in metres; forces are in
the units of the file. Each item has the GlobalId of its entity. A file with
no analysis model gives an empty list.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<[`StructuralModel`](#structuralmodel)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc, readStructural } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
for ( const model of await readStructural( ifc ) ) {

	console.log( model.name, model.nodes.length, 'nodes', model.members.length, 'members' );
	for ( const load of model.loads ) console.log( load.kind, load.values, model.units.force );

}
```

***

### removeLoad()

```ts
function removeLoad(file, loadId): Promise<void>;
```

Removes a load.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `loadId` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc, readStructural, removeLoad } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
for ( const load of model?.loads ?? [] ) await removeLoad( ifc, load.id );
```

***

### removeLoadCase()

```ts
function removeLoadCase(file, caseId): Promise<void>;
```

Removes a load case, with the loads and the load groups that are only in it.
A combination loses the factor of the case.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `caseId` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc, readStructural, removeLoadCase } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
const last = model?.cases.at( - 1 );
if ( last ) await removeLoadCase( ifc, last.id );
```

***

### removeLoadCombination()

```ts
function removeLoadCombination(file, combinationId): Promise<void>;
```

Removes a load combination. Its load cases stay.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `combinationId` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc, readStructural, removeLoadCombination } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
for ( const combination of model?.combinations ?? [] ) await removeLoadCombination( ifc, combination.id );
```

***

### setSupport()

```ts
function setSupport(
   file, 
   nodeId, 
   fixity
): Promise<void>;
```

Sets the support of a node: for each degree of freedom (X, Y, Z, then the
rotations about X, Y, Z), true holds it, false frees it, and a number is a
spring stiffness. null removes the support.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `nodeId` | `string` |
| `fixity` | [`Fixity`](#fixity) \| `null` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc, readStructural, setSupport } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
const node = model?.nodes[ 0 ];
if ( node ) await setSupport( ifc, node.id, [ true, true, true, false, false, false ] );   // pinned
```

***

### structuralReport()

```ts
function structuralReport(
   model, 
   results, 
   options?
): Promise<string>;
```

The calculation report of an analysis model with results, as one HTML
document with its styles: the model, the load cases and combinations, the
member checks, the support reactions, the load takedown, the take-off and
the warnings. Forces in kN for a file in newtons.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `model` | [`StructuralModel`](#structuralmodel) |
| `results` | [`StructuralResult`](#structuralresult)[] |
| `options?` | [`ReportOptions`](#reportoptions) |

#### Returns

`Promise`\<`string`\>

#### Example

```ts
import { readFile, writeFile } from 'node:fs/promises';
import { analyse, openIfc, readStructural, structuralReport } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
const { results, warnings } = await analyse( model! );
await writeFile( 'report.html', await structuralReport( model!, results, { project: 'Frame', warnings } ) );
```

***

### takeOff()

```ts
function takeOff(model): Promise<TakeOffRow[]>;
```

The take-off of the curve members: for each section and material, the
count, the length, the mass and the area to paint.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `model` | [`StructuralModel`](#structuralmodel) |

#### Returns

`Promise`\<[`TakeOffRow`](#takeoffrow)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc, readStructural, takeOff } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
for ( const row of await takeOff( model! ) ) console.log( row.section, row.count, Math.round( row.mass ), 'kg' );
```

***

### writeResults()

```ts
function writeResults(
   file, 
   modelId, 
   results
): Promise<void>;
```

Writes results into an analysis model, in place of the results that it has:
for each load case and combination, the internal forces and displacements
along the members and the support reactions. analyse() gives such results.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `modelId` | `string` |
| `results` | [`StructuralResult`](#structuralresult)[] |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { analyse, openIfc, readStructural, writeResults } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
const [ model ] = await readStructural( ifc );
if ( model ) await writeResults( ifc, model.id, ( await analyse( model ) ).results );
```

## Interfaces

### AnalysisFrame

The frame that a solver solves: the elements and the loads of each case, made from an analysis model.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-cases"></a> `cases` | [`FrameCase`](#framecase)[] | - |
| <a id="property-elements"></a> `elements` | [`FrameElement`](#frameelement)[] | - |
| <a id="property-nodes"></a> `nodes` | [`StructuralNode`](#structuralnode)[] | - |
| <a id="property-warnings"></a> `warnings` | `string`[] | a sentence for each load or member that the frame leaves out |

***

### AnalysisResults

The results of analyse(): one for each load case and combination, and what the analysis could not use.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-results"></a> `results` | [`StructuralResult`](#structuralresult)[] | - |
| <a id="property-warnings-1"></a> `warnings` | `string`[] | a sentence for each load, member or node that the analysis left out |

***

### CheckLimits

The limits of the checks: a span over a deflection, a height over a drift.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-deflection"></a> `deflection` | `number` | a beam: span / deflection, EN 1993-1-1 NA values are 250 to 360 |
| <a id="property-drift"></a> `drift` | `number` | a column: storey height / drift, h/300 in most national annexes |

***

### CombinationPlan

A combination that combinationsEN1990() gives: as addLoadCombination() takes it.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-factors"></a> `factors` | `Record`\<`string`, `number`\> |
| <a id="property-name"></a> `name` | `string` |
| <a id="property-purpose"></a> `purpose` | `"ULS"` \| `"SLS"` |

***

### Frame3ddRun

What a run of Frame3DD gives: `runFrame3dd()` of @aeco-dev/frame3dd-wasm.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-files"></a> `files` | `Record`\<`string`, `string`\> | the files that Frame3DD wrote, by name: model.out, model.if01… |
| <a id="property-messages"></a> `messages` | `string`[] | the lines that Frame3DD printed |
| <a id="property-status"></a> `status` | `number` | the exit status of Frame3DD: 0 when the analysis ran |

***

### FrameCase

The loads of a load case on the frame.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-id"></a> `id` | `string` | - |
| <a id="property-name-1"></a> `name` | `string` | - |
| <a id="property-nodal"></a> `nodal` | `number`[] | the forces and moments on the nodes, six for each node, in global axes |
| <a id="property-uniform"></a> `uniform` | [`Vec3`](context.md#vec3)[] | the uniform load on each element, in its local axes |

***

### FrameElement

A curve member as an element of the frame: its end nodes, length, local axes, section and material.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-area"></a> `area` | `number` | - |
| <a id="property-axes"></a> `axes` | `object` | - |
| `axes.x` | [`Vec3`](context.md#vec3) | - |
| `axes.y` | [`Vec3`](context.md#vec3) | - |
| `axes.z` | [`Vec3`](context.md#vec3) | - |
| <a id="property-e"></a> `e` | `number` | Young's modulus and shear modulus |
| <a id="property-ends"></a> `ends` | \[`number`, `number`\] | the indexes of its end nodes in `nodes` |
| <a id="property-g"></a> `g` | `number` | - |
| <a id="property-iy"></a> `iy` | `number` | - |
| <a id="property-iz"></a> `iz` | `number` | - |
| <a id="property-j"></a> `j` | `number` | - |
| <a id="property-l"></a> `L` | `number` | the length, in metres |
| <a id="property-member"></a> `member` | [`StructuralMember`](#structuralmember) | - |

***

### LoadCase

A load case or a load group: an IfcStructuralLoadGroup.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-actionsource"></a> `actionSource` | `string` | DEAD_LOAD_G, WIND_W… |
| <a id="property-actiontype"></a> `actionType` | `string` | PERMANENT_G, VARIABLE_Q… |
| <a id="property-id-1"></a> `id` | `string` | - |
| <a id="property-name-2"></a> `name` | `string` | - |
| <a id="property-selfweight"></a> `selfWeight` | [`Vec3`](context.md#vec3) \| `null` | the factors of the self weight of the members, along X, Y and Z (SelfWeightCoefficients), or null |
| <a id="property-type"></a> `type` | `string` | LOAD_CASE, LOAD_GROUP… |

***

### LoadCombination

A load combination: the factor of each load case.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-factors-1"></a> `factors` | `Record`\<`string`, `number`\> | the GlobalId of each load case, and its factor |
| <a id="property-id-2"></a> `id` | `string` | - |
| <a id="property-name-3"></a> `name` | `string` | - |
| <a id="property-purpose-1"></a> `purpose` | `string` | ULS, SLS… (Purpose), or '' |

***

### MaterialProperties

The properties of a material in the force unit of the file and metres: a modulus in force/m², a weight in force/m³.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-shearmodulus"></a> `shearModulus` | `number` | - |
| <a id="property-weight"></a> `weight` | `number` | the weight of one cubic metre (the mass density times g), or 0 |
| <a id="property-yieldstress"></a> `yieldStress` | `number` | the yield stress (Pset_MaterialSteel), or 0 |
| <a id="property-youngmodulus"></a> `youngModulus` | `number` | - |

***

### MemberCheck

The check of one curve member: the largest forces in the ULS combinations, its utilisation, and its deflection or drift in the SLS combinations.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-compression"></a> `compression` | `number` | the largest compression (negative) and tension of the ULS combinations |
| <a id="property-id-3"></a> `id` | `string` | - |
| <a id="property-length"></a> `length` | `number` | - |
| <a id="property-limit"></a> `limit` | `number` \| `null` | the limit that the ratio must be above |
| <a id="property-momenty"></a> `momentY` | `number` | the largest \|My\|, \|Mz\| and \|Vz\| of the ULS combinations |
| <a id="property-momentz"></a> `momentZ` | `number` | - |
| <a id="property-name-4"></a> `name` | `string` | - |
| <a id="property-ratio"></a> `ratio` | `number` \| `null` | a beam: span / deflection (relative to its ends), a column: height / drift; null when it does not apply |
| <a id="property-ratiofrom"></a> `ratioFrom` | `string` | the combination that gives the ratio |
| <a id="property-role"></a> `role` | `"beam"` \| `"column"` \| `"brace"` | beam, column or brace, by its direction and its hinges |
| <a id="property-section"></a> `section` | `string` | - |
| <a id="property-shear"></a> `shear` | `number` | - |
| <a id="property-status-1"></a> `status` | `"ok"` \| `"utilisation"` \| `"deflection"` \| `"drift"` \| `"no result"` | ok, or what fails |
| <a id="property-tension"></a> `tension` | `number` | - |
| <a id="property-utilisation"></a> `utilisation` | `number` \| `null` | N/Npl + My/Mpl,y + Mz/Mpl,z, with γM0 = 1: the resistance of the cross-section, no buckling; null with no yield stress |
| <a id="property-utilisationfrom"></a> `utilisationFrom` | `string` | the combination that gives the utilisation |

***

### ReactionRow

The reactions of one support: for each load case, and the largest and smallest of the combinations of each purpose.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-at"></a> `at` | [`Vec3`](context.md#vec3) | - |
| <a id="property-cases-1"></a> `cases` | `Record`\<`string`, [`LoadValues`](#loadvalues)\> | by the id of a load case: the reaction |
| <a id="property-max"></a> `max` | `Record`\<`string`, [`LoadValues`](#loadvalues)\> | by purpose (ULS, SLS): the largest and the smallest value of each force and moment |
| <a id="property-min"></a> `min` | `Record`\<`string`, [`LoadValues`](#loadvalues)\> | - |
| <a id="property-name-5"></a> `name` | `string` | - |
| <a id="property-node"></a> `node` | `string` | - |

***

### ReportOptions

What structuralReport() takes besides the model and the results.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-date"></a> `date?` | `string` | the date at the top, as text; today when not given |
| <a id="property-limits"></a> `limits?` | [`CheckLimits`](#checklimits) | - |
| <a id="property-method"></a> `method?` | `string` | where the results come from: 'Bonsai Web, linear static analysis'… |
| <a id="property-project"></a> `project?` | `string` | the name of the project, at the top |
| <a id="property-warnings-2"></a> `warnings?` | `string`[] | sentences on what the analysis left out |

***

### SectionProperties

The properties of a profile, from its dimensions, in metres. The depth is
along the local z axis of the member, the width along its local y axis.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-area-1"></a> `area` | `number` | the area, in m² |
| <a id="property-depth"></a> `depth` | `number` | - |
| <a id="property-iy-1"></a> `iy` | `number` | the second moments of area about the local y and z axes, and the torsion constant, in m⁴ |
| <a id="property-iz-1"></a> `iz` | `number` | - |
| <a id="property-j-1"></a> `j` | `number` | - |
| <a id="property-perimeter"></a> `perimeter` | `number` | the outline, for a paint area, in metres |
| <a id="property-plasticy"></a> `plasticY` | `number` | the plastic section moduli about the local y and z axes, in m³ |
| <a id="property-plasticz"></a> `plasticZ` | `number` | - |
| <a id="property-shape"></a> `shape` | `string` | IfcIShapeProfileDef, IfcRectangleHollowProfileDef… |
| <a id="property-width"></a> `width` | `number` | - |
| <a id="property-wy"></a> `wy` | `number` | the elastic section moduli about the local y and z axes, in m³ |
| <a id="property-wz"></a> `wz` | `number` | - |

***

### StructuralLoad

A load on a node or a member: an IfcStructuralAction.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-cases-2"></a> `cases` | `string`[] | the GlobalIds of the load cases it is in |
| <a id="property-global"></a> `global` | `boolean` | in the axes of the world (GLOBAL_COORDS), or of the member |
| <a id="property-id-4"></a> `id` | `string` | - |
| <a id="property-kind"></a> `kind` | [`LoadKind`](#loadkind) | a point load (on a node or a curve), a line load (on a curve), or an area load (on a surface) |
| <a id="property-loadclass"></a> `loadClass` | `string` | the IFC class of the load: IfcStructuralLoadSingleForce, IfcStructuralLoadLinearForce… |
| <a id="property-name-6"></a> `name` | `string` | - |
| <a id="property-on"></a> `on` | `string` | the GlobalId of the node or member it acts on, or '' |
| <a id="property-values"></a> `values` | [`LoadValues`](#loadvalues) | the values; for a load that changes along a member, the values at its first point |

***

### StructuralMember

A member: an IfcStructuralCurveMember, or an IfcStructuralSurfaceMember.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-axis"></a> `axis` | [`Vec3`](context.md#vec3) \| `null` | the Axis of a curve member: the direction of its local z axis, or null when the file gives none |
| <a id="property-elements-1"></a> `elements` | `string`[] | the GlobalIds of the building elements that it stands for (IfcRelAssignsToProduct) |
| <a id="property-id-5"></a> `id` | `string` | - |
| <a id="property-kind-1"></a> `kind` | `"surface"` \| `"curve"` | - |
| <a id="property-material"></a> `material` | `string` | - |
| <a id="property-materialproperties"></a> `materialProperties` | [`MaterialProperties`](#materialproperties) \| `null` | what the analysis needs of the material, or null when the file gives no Young's modulus |
| <a id="property-name-7"></a> `name` | `string` | - |
| <a id="property-nodes-1"></a> `nodes` | `string`[] | the GlobalIds of its nodes |
| <a id="property-points"></a> `points` | [`Vec3`](context.md#vec3)[] | the line of a curve member (two or more points), or the outline of a surface member, in metres |
| <a id="property-releases"></a> `releases` | \[`boolean`, `boolean`\] | the moment hinges of a curve member at its start and at its end: a PIN_JOINED_MEMBER, or a connection that frees the rotations |
| <a id="property-section-1"></a> `section` | `string` | the name of its profile, or the thickness of a surface member, as text |
| <a id="property-sectionproperties"></a> `sectionProperties` | [`SectionProperties`](#sectionproperties) \| `null` | what the analysis needs of the profile of a curve member, or null when the file has no profile that Bonsai Web knows |
| <a id="property-size"></a> `size` | `number` | the length of a curve member, or the area of a surface member, in metres |
| <a id="property-type-1"></a> `type` | `string` | its PredefinedType: RIGID_JOINED_MEMBER, SHELL… |

***

### StructuralModel

An analysis model: an IfcStructuralAnalysisModel and all it has.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-cases-3"></a> `cases` | [`LoadCase`](#loadcase)[] | the load cases and load groups that load the model |
| <a id="property-combinations"></a> `combinations` | [`LoadCombination`](#loadcombination)[] | - |
| <a id="property-id-6"></a> `id` | `string` | - |
| <a id="property-loads"></a> `loads` | [`StructuralLoad`](#structuralload)[] | - |
| <a id="property-members"></a> `members` | [`StructuralMember`](#structuralmember)[] | - |
| <a id="property-name-8"></a> `name` | `string` | - |
| <a id="property-nodes-2"></a> `nodes` | [`StructuralNode`](#structuralnode)[] | - |
| <a id="property-results-1"></a> `results` | [`StructuralResult`](#structuralresult)[] | - |
| <a id="property-type-2"></a> `type` | `string` | LOADING_3D, IN_PLANE_LOADING_2D… |
| <a id="property-units"></a> `units` | `object` | the symbols of the force and length units of the file, for its loads and results: 'N' and 'm', 'lbf' and 'in'… |
| `units.force` | `string` | - |
| `units.length` | `string` | - |

***

### StructuralNode

A node: an IfcStructuralPointConnection.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-at-1"></a> `at` | [`Vec3`](context.md#vec3) | where it is, in metres |
| <a id="property-id-7"></a> `id` | `string` | - |
| <a id="property-name-9"></a> `name` | `string` | - |
| <a id="property-support"></a> `support` | \| \{ `fixity`: [`Fixity`](#fixity); `name`: `string`; \} \| `null` | its support (IfcBoundaryNodeCondition), or null when it is free |

***

### StructuralReaction

The results of one load case on one node or member: an IfcStructuralReaction.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-at-2"></a> `at` | `number`[] | the places along a member, in metres from its start; empty for a node |
| <a id="property-from"></a> `from?` | `Record`\<`string`, `string`\>[] | in an envelope: for each place, the GlobalId of the combination that gives each value |
| <a id="property-global-1"></a> `global` | `boolean` | - |
| <a id="property-id-8"></a> `id` | `string` | - |
| <a id="property-kind-2"></a> `kind` | `"force"` \| `"displacement"` | 'force' for forces and moments, 'displacement' for displacements and rotations |
| <a id="property-name-10"></a> `name` | `string` | - |
| <a id="property-on-1"></a> `on` | `string` | the GlobalId of the node or member, or '' |
| <a id="property-values-1"></a> `values` | [`LoadValues`](#loadvalues)[] | the values at each place: one for a node |

***

### StructuralResult

The results of a load case or a combination: an IfcStructuralResultGroup.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-for"></a> `for` | `string` | the GlobalId of the load case or combination, or '' |
| <a id="property-id-9"></a> `id` | `string` | - |
| <a id="property-name-11"></a> `name` | `string` | - |
| <a id="property-reactions"></a> `reactions` | [`StructuralReaction`](#structuralreaction)[] | - |
| <a id="property-theory"></a> `theory` | `string` | FIRST_ORDER_THEORY, SECOND_ORDER_THEORY… |

***

### TakedownRow

The axial force of a column line at each level: the load takedown.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-levels"></a> `levels` | `Record`\<`string`, `number`\> | by level (the height of the top of a column, in metres): the axial force at its bottom, compression negative |
| <a id="property-line"></a> `line` | \[`number`, `number`\] | the column line: its position in plan, in metres |
| <a id="property-name-12"></a> `name` | `string` | the name of the lowest column of the line |

***

### TakeOffRow

The take-off of the curve members of one section and material.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-count"></a> `count` | `number` | - |
| <a id="property-length-1"></a> `length` | `number` | in metres |
| <a id="property-mass"></a> `mass` | `number` | in kg, from the area of the section and the density of the material; 0 with no density |
| <a id="property-material-1"></a> `material` | `string` | - |
| <a id="property-paint"></a> `paint` | `number` | the outside of the members, in m² |
| <a id="property-section-2"></a> `section` | `string` | - |

## Type Aliases

### Dof

```ts
type Dof = boolean | number;
```

One degree of freedom of a support.

***

### Fixity

```ts
type Fixity = [Dof, Dof, Dof, Dof, Dof, Dof];
```

The six degrees of freedom of a support, in the order of IFC: three
translations, then three rotations. true holds the node, false frees it, a
number is a spring stiffness in the units of the file.

***

### LoadKind

```ts
type LoadKind = "point" | "line" | "area";
```

The kinds of load that addLoad() makes.

***

### LoadValues

```ts
type LoadValues = Record<string, number>;
```

The values of a load or of a result: IFC attribute names (ForceZ, LinearForceZ, MomentY, DisplacementZ…) and their numbers.

***

### RunFrame3dd

```ts
type RunFrame3dd = (input) => Promise<Frame3ddRun>;
```

A function that runs Frame3DD on the text of an input file: `runFrame3dd` of @aeco-dev/frame3dd-wasm.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `input` | `string` |

#### Returns

`Promise`\<[`Frame3ddRun`](#frame3ddrun)\>
