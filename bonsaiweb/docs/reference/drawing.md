# drawing

Drawings and sheets: plans, sections and elevations of an IFC file as
semantic SVG, their annotations, and sheets. The IFC file keeps them as
Bonsai does, so Bonsai opens them too. The linework comes from the
IfcOpenShell SVG serializer. The app apps/drawings is an example page.

Import it from `@aeco-dev/bonsaiweb`.

## Functions

### addAnnotation()

```ts
function addAnnotation(
   file, 
   drawingId, 
   spec
): Promise<string>;
```

Adds an annotation to a drawing: a text, a dimension, a text with a leader,
or lines. A text with `product` is a tag: `{{Name}}` in its text shows the
name of the element. Returns its GlobalId.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `drawingId` | `string` |
| `spec` | [`AnnotationSpec`](#annotationspec) |

#### Returns

`Promise`\<`string`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addAnnotation, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const [ plan ] = await listDrawings( ifc );
if ( plan ) {

	await addAnnotation( ifc, plan.id, { kind: 'DIMENSION', points: [ { x: - 2, y: 3 }, { x: 2, y: 3 } ] } );
	const wall = ifc.byType( 'IfcWall' )[ 0 ];
	if ( wall ) await addAnnotation( ifc, plan.id, { kind: 'TEXT', points: [ { x: 0, y: 0 } ], text: '{{Name}}', product: String( wall.get( 'GlobalId' ) ) } );

}
```

***

### addDrawing()

```ts
function addDrawing(file, spec): Promise<string>;
```

Adds a drawing as Bonsai does: the camera IfcAnnotation, its EPset_Drawing,
its group and its document. Returns its GlobalId.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `spec` | [`DrawingSpec`](#drawingspec) |

#### Returns

`Promise`\<`string`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addDrawing, modelBounds, openIfc, planCamera } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const bounds = await modelBounds( ifc );
if ( bounds ) console.log( await addDrawing( ifc, { name: 'GROUND FLOOR', camera: planCamera( bounds, bounds.min[ 2 ] + 1.2 ), scale: 50 } ) );
```

***

### addDrawingToSheet()

```ts
function addDrawingToSheet(
   file, 
   sheetId, 
   drawingId
): Promise<void>;
```

Puts a drawing on a sheet: a DRAWING reference with the path of the
drawing's SVG, as Bonsai finds it. A drawing that is on the sheet stays once.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `sheetId` | `string` |
| `drawingId` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addDrawingToSheet, addSheet, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const sheet = await addSheet( ifc );
for ( const drawing of await listDrawings( ifc ) ) await addDrawingToSheet( ifc, sheet, drawing.id );
```

***

### addImage()

```ts
function addImage(file, spec): Promise<string>;
```

Adds a picture: R01, R02… Its Location is references/<name>.png. Returns its Identification.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `file` | `File` | - |
| `spec` | \{ `extension?`: `string`; `height`: `number`; `name`: `string`; `width`: `number`; \} | the name, the size on the paper in millimetres, and the extension of the file |
| `spec.extension?` | `string` | - |
| `spec.height` | `number` | - |
| `spec.name` | `string` | - |
| `spec.width` | `number` | - |

#### Returns

`Promise`\<`string`\>

#### Example

```ts
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { addImage, listImages, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const id = await addImage( ifc, { name: 'Front view', width: 160, height: 90 } );
const image = ( await listImages( ifc ) ).find( ( item ) => item.id === id )!;
await mkdir( 'references', { recursive: true } );
await writeFile( image.location, await readFile( 'front.png' ) );   // references/Front view.png, next to the IFC file
```

***

### addImageToSheet()

```ts
function addImageToSheet(
   file, 
   sheetId, 
   imageId
): Promise<void>;
```

Puts a picture on a sheet: a REFERENCE reference, as Bonsai keeps one.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `sheetId` | `string` |
| `imageId` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addImage, addImageToSheet, addSheet, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
await addImageToSheet( ifc, await addSheet( ifc ), await addImage( ifc, { name: 'Front view', width: 160, height: 90 } ) );
```

***

### addSchedule()

```ts
function addSchedule(file, spec): Promise<string>;
```

Adds a schedule of the elements of a class. Returns its Identification: S01, S02…

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `spec` | [`ScheduleSpec`](#schedulespec) |

#### Returns

`Promise`\<`string`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addSchedule, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
console.log( await addSchedule( ifc, { ifcClass: 'IfcDoor', name: 'Doors', columns: [ 'Name', 'type', 'OverallWidth', 'OverallHeight' ] } ) );
```

***

### addScheduleToSheet()

```ts
function addScheduleToSheet(
   file, 
   sheetId, 
   scheduleId
): Promise<void>;
```

Puts a schedule on a sheet, after its drawings.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `sheetId` | `string` |
| `scheduleId` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addSchedule, addScheduleToSheet, addSheet, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
await addScheduleToSheet( ifc, await addSheet( ifc ), await addSchedule( ifc, { ifcClass: 'IfcDoor' } ) );
```

***

### addSheet()

```ts
function addSheet(file, options?): Promise<string>;
```

Adds a sheet as Bonsai does, with its LAYOUT and TITLEBLOCK references.
Returns its Identification: A01, A02…

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `options?` | \{ `name?`: `string`; \} |
| `options.name?` | `string` |

#### Returns

`Promise`\<`string`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addSheet, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
console.log( await addSheet( ifc, { name: 'PLANS' } ) );   // 'A01'
```

***

### addTitleblock()

```ts
function addTitleblock(file, spec): Promise<string>;
```

Adds a title block template to an IFC file: an IfcTypeProduct of
ApplicableOccurrence IfcAnnotation/TITLEBLOCK with its lines, its texts and EPset_Titleblock.
Give the lengths in millimetres of paper; the file keeps them in its own
length unit. Returns the GlobalId.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `spec` | [`TitleblockSpec`](#titleblockspec) |

#### Returns

`Promise`\<`string`\>

#### Example

```ts
import { writeFile } from 'node:fs/promises';
import { addTitleblock, blankIfc, standardTitleblocks } from '@aeco-dev/bonsaiweb';

const library = await blankIfc();
for ( const template of standardTitleblocks() ) await addTitleblock( library, template );
await writeFile( 'sheet-templates.ifc', library.toString() );
```

***

### appendTitleblock()

```ts
function appendTitleblock(
   file, 
   library, 
   id
): Promise<string>;
```

Copies a title block template from a library file into an IFC file, with
its shape, its styles and its property set. The lengths go from the unit
of the library to the unit of the file. A template that the file has
already stays as it is. Returns its GlobalId.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `library` | `File` |
| `id` | `string` |

#### Returns

`Promise`\<`string`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { appendTitleblock, listTitleblocks, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const library = await openIfc( new Uint8Array( await readFile( 'sheet-templates.ifc' ) ), 'sheet-templates.ifc' );
const a3 = ( await listTitleblocks( library ) ).find( ( template ) => template.name === 'A3 landscape' )!;
console.log( await appendTitleblock( ifc, library, a3.id ) );
```

***

### cameraFromSection()

```ts
function cameraFromSection(
   plane, 
   bounds, 
   margin?
): DrawingCamera;
```

The camera of a drawing on a plane: it looks into the side of the plane
that stays (the side the viewer does not cut away), and covers the box of
the model, with a margin. A plane with a normal near Z gives a plan.

#### Parameters

| Parameter | Type | Default value | Description |
| ------ | ------ | ------ | ------ |
| `plane` | [`SectionPlane`](#sectionplane) | `undefined` | a section plane of the viewer |
| `bounds` | [`Bounds`](#bounds) | `undefined` | the box of the model: modelBounds() gives it |
| `margin?` | `number` | `1` | around the model, in metres. The default is 1. |

#### Returns

[`DrawingCamera`](#drawingcamera)

#### Example

```ts
import { cameraFromSection } from '@aeco-dev/bonsaiweb';

// the viewer cuts away everything above 1.2 m: a plan at 1.2 m
const camera = cameraFromSection( { normal: [ 0, 0, 1 ], offset: - 1.2 }, { min: [ 0, 0, 0 ], max: [ 10, 8, 3 ] } );
console.log( camera.origin, camera.width, camera.depth );   // [ 5, 4, 1.2 ] 12 2.2
```

***

### detailCamera()

```ts
function detailCamera(
   camera, 
   a, 
   b
): DrawingCamera;
```

The camera of a detail: the part of a drawing in the rectangle from `a`
to `b` (two corners on the plane of the drawing, in metres), with the same
plane and depth.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `camera` | [`DrawingCamera`](#drawingcamera) |
| `a` | [`DrawingPoint`](#drawingpoint) |
| `b` | [`DrawingPoint`](#drawingpoint) |

#### Returns

[`DrawingCamera`](#drawingcamera)

#### Example

```ts
import { detailCamera, planCamera } from '@aeco-dev/bonsaiweb';

const plan = planCamera( { min: [ 0, 0, 0 ], max: [ 10, 8, 3 ] }, 1.2 );
const detail = detailCamera( plan, { x: 1, y: 1 }, { x: 3, y: 2 } );
console.log( detail.origin, detail.width, detail.height );   // [ 7, 5.5, 1.2 ] 2 1
```

***

### drawAnnotations()

```ts
function drawAnnotations(file, drawingId): Promise<string>;
```

The SVG of the annotations of a drawing, in the millimetres of its paper:
a `<g class="annotation">` to put after the linework.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `drawingId` | `string` |

#### Returns

`Promise`\<`string`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { drawAnnotations, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const [ plan ] = await listDrawings( ifc );
if ( plan ) console.log( await drawAnnotations( ifc, plan.id ) );
```

***

### drawingStyle()

```ts
function drawingStyle(): Promise<DrawingStyle>;
```

The stylesheet of the drawings: the stylesheet of Bonsai (default.css),
then the rules of Bonsai Web for what it adds (layers, stamps, comments,
markers, other models), and the patterns, markers and symbols of Bonsai
(patterns.svg, markers.svg, symbols.svg). Line widths are in paper
millimetres. It loads on first use.

#### Returns

`Promise`\<[`DrawingStyle`](#drawingstyle)\>

#### Example

```ts
import { drawingStyle } from '@aeco-dev/bonsaiweb';

// the same lines in a page of your own: the stylesheet, and its patterns in a hidden <svg>
const { css, defs, patterns } = await drawingStyle();
const style = document.createElement( 'style' );
style.textContent = css;
document.head.append( style );
document.body.insertAdjacentHTML( 'beforeend', `<svg width="0" height="0" style="position:absolute">${ defs }</svg>` );
console.log( `materials named ${ patterns.join( ', ' ) } take a pattern` );
```

***

### drawingSvg()

```ts
function drawingSvg(linework, annotations?): Promise<string>;
```

The SVG document of a drawing: its linework and its annotations on the
paper of the drawing (millimetres), with the stylesheet and the patterns of drawingStyle().

#### Parameters

| Parameter | Type | Default value | Description |
| ------ | ------ | ------ | ------ |
| `linework` | [`Linework`](#linework) | `undefined` | what drawLinework() gives |
| `annotations?` | `string` | `''` | what drawAnnotations() gives, and drawMarkers(), or '' for none |

#### Returns

`Promise`\<`string`\>

#### Example

```ts
import { readFile, writeFile } from 'node:fs/promises';
import { drawAnnotations, drawingSvg, drawLinework, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const [ plan ] = await listDrawings( ifc );
if ( plan ) await writeFile( 'plan.svg', await drawingSvg( await drawLinework( ifc, plan.id ), await drawAnnotations( ifc, plan.id ) ) );
```

***

### drawLinework()

```ts
function drawLinework(
   file, 
   drawingId, 
   options?
): Promise<Linework>;
```

The linework of a drawing: the IfcOpenShell SVG serializer cuts and
projects the elements, as for Bonsai. Each `<g>` has the `ifc:guid` of its
element and the classes of Bonsai: the IFC class, `material-*`, `cut` or
`projection`. The cuts of walls and slabs of one material join. The
coordinates are millimetres on the paper of the drawing.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `file` | `File` | - |
| `drawingId` | `string` | - |
| `options?` | \{ `exact?`: `boolean`; `rooms?`: `boolean`; `slowShapes?`: `boolean`; \} | `exact`: exact hidden lines, slower. The default is the polygonal method. `slowShapes: false` leaves out the elements with an IfcAdvancedBrep, which take seconds each: `skipped` lists them. `rooms`: a plan cuts the spaces too, and each one gets a stamp with its number, its name and its area. |
| `options.exact?` | `boolean` | - |
| `options.rooms?` | `boolean` | - |
| `options.slowShapes?` | `boolean` | - |

#### Returns

`Promise`\<[`Linework`](#linework)\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { drawLinework, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const [ plan ] = await listDrawings( ifc );
if ( plan ) {

	const linework = await drawLinework( ifc, plan.id );
	console.log( `${ linework.width } × ${ linework.height } mm`, linework.elements.length, 'elements' );

}
```

***

### drawMarkers()

```ts
function drawMarkers(
   file, 
   drawingId, 
   options?
): Promise<string>;
```

The marks of the other drawings on a drawing, as Archicad shows them: on a
plan, the line of each section and elevation with its heads; the box of
each detail; on a section, the level of each storey. Each mark has
`data-drawing` with the GlobalId of its drawing. Put it with the
annotations in drawingSvg().

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `file` | `File` | - |
| `drawingId` | `string` | - |
| `options?` | \{ `labels?`: `Record`\<`string`, `string`\>; \} | `labels`: the text in the head of each drawing, by its GlobalId, such as 1/A01. The default is its name. |
| `options.labels?` | `Record`\<`string`, `string`\> | - |

#### Returns

`Promise`\<`string`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { drawAnnotations, drawingSvg, drawLinework, drawMarkers, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const [ plan ] = await listDrawings( ifc );
if ( plan ) console.log( await drawingSvg( await drawLinework( ifc, plan.id ), await drawMarkers( ifc, plan.id ) + await drawAnnotations( ifc, plan.id ) ) );
```

***

### drawReference()

```ts
function drawReference(
   file, 
   drawingId, 
   reference, 
   options?
): Promise<Linework>;
```

The lines of another model in a drawing, such as the structure under the
services: the elements of `reference` that the camera of the drawing sees,
matched by the georeferencing of the two files, in a layer
`<g class="reference <style>">`. Put it before the linework to show it
under, after it to show it over. Drawing.references keeps the choices of
a drawing.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `file` | `File` | - |
| `drawingId` | `string` | - |
| `reference` | `File` | - |
| `options?` | \{ `exact?`: `boolean`; `name?`: `string`; `slowShapes?`: `boolean`; `style?`: [`ReferenceStyle`](#referencestyle); \} | `name` of the model, `style`: LINES (thin grey, the default), FILLED (grey cuts) or HALFTONE (pale); `slowShapes` and `exact` as in drawLinework() |
| `options.exact?` | `boolean` | - |
| `options.name?` | `string` | - |
| `options.slowShapes?` | `boolean` | - |
| `options.style?` | [`ReferenceStyle`](#referencestyle) | - |

#### Returns

`Promise`\<[`Linework`](#linework)\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addDrawing, drawingStyle, drawLinework, drawReference, modelBounds, openIfc, planCamera } from '@aeco-dev/bonsaiweb';

const services = await openIfc( new Uint8Array( await readFile( 'services.ifc' ) ), 'services.ifc' );
const structure = await openIfc( new Uint8Array( await readFile( 'structure.ifc' ) ), 'structure.ifc' );
const plan = await addDrawing( services, { name: 'PLAN', camera: planCamera( ( await modelBounds( services ) )!, 1.2 ) } );
const under = await drawReference( services, plan, structure, { name: 'structure.ifc', style: 'FILLED' } );
const own = await drawLinework( services, plan );
const page = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ own.width } ${ own.height }"><style><![CDATA[${ ( await drawingStyle() ).css }]]></style>${ under.svg }${ own.svg }</svg>`;
```

***

### editAnnotation()

```ts
function editAnnotation(
   file, 
   id, 
   changes
): Promise<void>;
```

Changes the points, the text or the tagged element of an annotation.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `id` | `string` |
| `changes` | `Partial`\<`Omit`\<[`AnnotationSpec`](#annotationspec), `"kind"`\>\> |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { editAnnotation, listAnnotations, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const [ plan ] = await listDrawings( ifc );
const [ first ] = plan ? await listAnnotations( ifc, plan.id ) : [];
if ( first ) await editAnnotation( ifc, first.id, { points: first.points.map( ( p ) => ( { x: p.x + 0.5, y: p.y } ) ) } );
```

***

### editDrawing()

```ts
function editDrawing(
   file, 
   id, 
   changes
): Promise<void>;
```

Changes the name, the target view, the scale, the camera or the filters of
a drawing. A new name also changes the path of its SVG, on each sheet too.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `id` | `string` |
| `changes` | [`DrawingChanges`](#drawingchanges) |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { editDrawing, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const [ first ] = await listDrawings( ifc );
if ( first ) await editDrawing( ifc, first.id, { scale: 50, exclude: 'IfcFurniture' } );
```

***

### editSchedule()

```ts
function editSchedule(
   file, 
   id, 
   changes
): Promise<void>;
```

Changes the name, the class, the columns or the grouping of a schedule.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `id` | `string` |
| `changes` | `Partial`\<`Omit`\<[`Schedule`](#schedule), `"id"`\>\> |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addSchedule, editSchedule, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const id = await addSchedule( ifc, { ifcClass: 'IfcWindow' } );
await editSchedule( ifc, id, { columns: [ 'Name', 'Pset_WindowCommon.IsExternal' ], group: false } );
```

***

### editSheet()

```ts
function editSheet(
   file, 
   id, 
   changes
): Promise<void>;
```

Changes the name of a sheet.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `id` | `string` |
| `changes` | \{ `name`: `string`; \} |
| `changes.name` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addSheet, editSheet, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
await editSheet( ifc, await addSheet( ifc ), { name: 'SECTIONS' } );
```

***

### fitCamera()

```ts
function fitCamera(
   file, 
   camera, 
   margin?
): Promise<DrawingCamera>;
```

A camera with the same plane, axes and depth that covers the elements it
sees between its plane and its depth, with a margin in metres. Use it
after a turn of the camera, or to show all of the model again.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `file` | `File` | `undefined` |
| `camera` | [`DrawingCamera`](#drawingcamera) | `undefined` |
| `margin?` | `number` | `1` |

#### Returns

`Promise`\<[`DrawingCamera`](#drawingcamera)\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addDrawing, fitCamera, mainAngle, modelBounds, openIfc, planCamera } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
// a plan turned to the grid of the building: it takes less paper than a plan along world X
const angle = await mainAngle( ifc ) * Math.PI / 180;
const plan = planCamera( ( await modelBounds( ifc ) )!, 1.2 );
const camera = await fitCamera( ifc, { ...plan, xAxis: [ Math.cos( angle ), Math.sin( angle ), 0 ] } );
await addDrawing( ifc, { name: 'PLAN', camera } );
```

***

### listAnnotations()

```ts
function listAnnotations(file, drawingId): Promise<DrawingAnnotation[]>;
```

The annotations of a drawing. Points are on the plane of the drawing, in
metres, from the middle of the camera: x to the right, y up.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `drawingId` | `string` |

#### Returns

`Promise`\<[`DrawingAnnotation`](#drawingannotation)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { listAnnotations, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const [ plan ] = await listDrawings( ifc );
if ( plan ) for ( const item of await listAnnotations( ifc, plan.id ) ) console.log( item.kind, item.text );
```

***

### listDrawings()

```ts
function listDrawings(file): Promise<Drawing[]>;
```

The drawings of an IFC file: each IfcAnnotation of ObjectType DRAWING,
also those that Bonsai made. Lengths are in metres.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<[`Drawing`](#drawing)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { listDrawings, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
for ( const drawing of await listDrawings( ifc ) ) console.log( drawing.name, drawing.targetView, `1:${ drawing.scale }` );
```

***

### listImages()

```ts
function listImages(file): Promise<SheetImage[]>;
```

The pictures for sheets, such as snapshots of the 3D model. The IFC file keeps the path of each
picture file, relative to the IFC file; the file itself is kept apart.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<[`SheetImage`](#sheetimage)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { listImages, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
for ( const image of await listImages( ifc ) ) console.log( image.id, image.location, `${ image.width } × ${ image.height } mm` );
```

***

### listSchedules()

```ts
function listSchedules(file): Promise<Schedule[]>;
```

The schedules of an IFC file: each IfcDocumentInformation of Scope
SCHEDULE. Bonsai lists them too.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<[`Schedule`](#schedule)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { listSchedules, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
for ( const schedule of await listSchedules( ifc ) ) console.log( schedule.id, schedule.name, schedule.ifcClass );
```

***

### listSheets()

```ts
function listSheets(file): Promise<Sheet[]>;
```

The sheets of an IFC file: each IfcDocumentInformation of Scope SHEET,
with its drawings in their order.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<[`Sheet`](#sheet)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { listSheets, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
for ( const sheet of await listSheets( ifc ) ) console.log( sheet.id, sheet.name, sheet.drawings.length );
```

***

### listSlowShapes()

```ts
function listSlowShapes(file): Promise<string[]>;
```

The elements with a slow shape, by GlobalId: an IfcAdvancedBrep, also
through a mapped representation. OpenCASCADE takes seconds for each one,
and the other kernels give nothing: a drawing of many of them is slow.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<`string`[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { listSlowShapes, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
console.log( ( await listSlowShapes( ifc ) ).length );   // the elements that take seconds each to draw
```

***

### listStoreys()

```ts
function listStoreys(file): Promise<Storey[]>;
```

The building storeys, from the lowest, with the height of each one in world metres.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<[`Storey`](#storey)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addDrawing, listStoreys, modelBounds, openIfc, planCamera } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const bounds = ( await modelBounds( ifc ) )!;
// a plan of each storey, cut 1.2 m above its floor
for ( const storey of await listStoreys( ifc ) ) await addDrawing( ifc, { name: storey.name, camera: planCamera( bounds, storey.elevation + 1.2 ) } );
```

***

### listTitleblocks()

```ts
function listTitleblocks(file): Promise<Titleblock[]>;
```

The title block templates of an IFC file: the paper, the frame, the
block, the lines and the texts of each one, in millimetres from the top
left of the paper.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<[`Titleblock`](#titleblock)[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { listTitleblocks, openIfc } from '@aeco-dev/bonsaiweb';

const library = await openIfc( new Uint8Array( await readFile( 'sheet-templates.ifc' ) ), 'sheet-templates.ifc' );
for ( const template of await listTitleblocks( library ) ) console.log( template.name, `${ template.paper.width } × ${ template.paper.height }` );
```

***

### mainAngle()

```ts
function mainAngle(file): Promise<number>;
```

The main direction of the elements in plan: the angle in degrees, from 0
to 90, from world X to the grid of the building. The horizontal axes of
the placements of the elements vote; the angle with the most votes wins.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |

#### Returns

`Promise`\<`number`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { mainAngle, openIfc } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
console.log( await mainAngle( ifc ) );   // such as 38.25: the grid is turned 38.25° from world X
```

***

### modelBounds()

```ts
function modelBounds(file, elements?): Promise<Bounds | null>;
```

The box of the elements of a file, in metres, in world axes, or null for a
file with no shapes. Give it to planCamera() or cameraFromSection().

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `file` | `File` | - |
| `elements?` | `string`[] | the GlobalIds of the elements to measure, such as one space. The default is all the elements that a drawing shows. |

#### Returns

`Promise`\<[`Bounds`](#bounds) \| `null`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { modelBounds, openIfc, planCamera } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
console.log( await modelBounds( ifc ) );   // { min: [ … ], max: [ … ] }

// a plan of one space, cut 1.2 m above its floor
const space = ifc.byType( 'IfcSpace' )[ 0 ];
const room = space && await modelBounds( ifc, [ String( space.get( 'GlobalId' ) ) ] );
if ( room ) console.log( planCamera( room, room.min[ 2 ] + 1.2 ) );
```

***

### placeViews()

```ts
function placeViews(
   paper, 
   sizes, 
   frame?
): SheetView[];
```

Places drawings on a sheet in a row from the top left of the frame, with
a gap: the first place of each drawing that the sheet does not place yet.

#### Parameters

| Parameter | Type | Description |
| ------ | ------ | ------ |
| `paper` | [`Paper`](#paper) | - |
| `sizes` | `object`[] | the paper size of each drawing, in millimetres |
| `frame?` | [`SheetBox`](#sheetbox) | the room for the drawings: the frame of a title block template. Without it, a frame 10 mm from the edges. |

#### Returns

[`SheetView`](#sheetview)[]

#### Example

```ts
import { PAPERS, placeViews } from '@aeco-dev/bonsaiweb';

console.log( placeViews( PAPERS[ 3 ]!, [ { drawing: 'a', width: 120, height: 90 }, { drawing: 'b', width: 120, height: 90 } ] ) );
// [ { drawing: 'a', x: 20, y: 20 }, { drawing: 'b', x: 150, y: 20 } ]
```

***

### planCamera()

```ts
function planCamera(
   bounds, 
   height, 
   margin?
): DrawingCamera;
```

The camera of a plan: it looks down from `height` (metres, world Z) and
covers the box of the model with a margin.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `bounds` | [`Bounds`](#bounds) | `undefined` |
| `height` | `number` | `undefined` |
| `margin?` | `number` | `1` |

#### Returns

[`DrawingCamera`](#drawingcamera)

#### Example

```ts
import { planCamera } from '@aeco-dev/bonsaiweb';

const camera = planCamera( { min: [ 0, 0, 0 ], max: [ 10, 8, 3 ] }, 1.2 );
console.log( camera.zAxis );   // [ 0, 0, 1 ]: it looks down
```

***

### propertyKeys()

```ts
function propertyKeys(file, ifcClass): Promise<string[]>;
```

The keys that a schedule column or a label can show for the elements of a
class: class, type, storey, the attributes with a value, and the
properties and quantities of the elements and their types.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `ifcClass` | `string` |

#### Returns

`Promise`\<`string`[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { openIfc, propertyKeys } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
console.log( await propertyKeys( ifc, 'IfcDoor' ) );   // [ 'class', 'type', 'storey', 'Name', …, 'Pset_DoorCommon.FireRating' ]
```

***

### readTitleblock()

```ts
function readTitleblock(file, id): Promise<Titleblock>;
```

One title block template of an IFC file, by its GlobalId: give it to
sheetSvg() to draw a sheet with it.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `id` | `string` |

#### Returns

`Promise`\<[`Titleblock`](#titleblock)\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { listTitleblocks, openIfc, readTitleblock } from '@aeco-dev/bonsaiweb';

const library = await openIfc( new Uint8Array( await readFile( 'sheet-templates.ifc' ) ), 'sheet-templates.ifc' );
const [ first ] = await listTitleblocks( library );
if ( first ) console.log( ( await readTitleblock( library, first.id ) ).frame );
```

***

### removeAnnotation()

```ts
function removeAnnotation(file, id): Promise<void>;
```

Removes an annotation.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `id` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { listAnnotations, listDrawings, openIfc, removeAnnotation } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const [ plan ] = await listDrawings( ifc );
const [ first ] = plan ? await listAnnotations( ifc, plan.id ) : [];
if ( first ) await removeAnnotation( ifc, first.id );
```

***

### removeDrawing()

```ts
function removeDrawing(file, id): Promise<void>;
```

Removes a drawing, its annotations, its group, its document and its place on each sheet.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `id` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { listDrawings, openIfc, removeDrawing } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const [ first ] = await listDrawings( ifc );
if ( first ) await removeDrawing( ifc, first.id );
```

***

### removeDrawingFromSheet()

```ts
function removeDrawingFromSheet(
   file, 
   sheetId, 
   drawingId
): Promise<void>;
```

Takes a drawing off a sheet.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `sheetId` | `string` |
| `drawingId` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { listSheets, openIfc, removeDrawingFromSheet } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const [ sheet ] = await listSheets( ifc );
const drawing = sheet?.drawings[ 0 ];
if ( sheet && drawing ) await removeDrawingFromSheet( ifc, sheet.id, drawing );
```

***

### removeImage()

```ts
function removeImage(file, id): Promise<void>;
```

Removes a picture, and its place on each sheet. The picture file stays.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `id` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addImage, openIfc, removeImage } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
await removeImage( ifc, await addImage( ifc, { name: 'Front view', width: 160, height: 90 } ) );
```

***

### removeImageFromSheet()

```ts
function removeImageFromSheet(
   file, 
   sheetId, 
   imageId
): Promise<void>;
```

Takes a picture off a sheet.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `sheetId` | `string` |
| `imageId` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addImage, addImageToSheet, addSheet, openIfc, removeImageFromSheet } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const sheet = await addSheet( ifc ), image = await addImage( ifc, { name: 'Front view', width: 160, height: 90 } );
await addImageToSheet( ifc, sheet, image );
await removeImageFromSheet( ifc, sheet, image );
```

***

### removeSchedule()

```ts
function removeSchedule(file, id): Promise<void>;
```

Removes a schedule, and takes it off each sheet.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `id` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addSchedule, openIfc, removeSchedule } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
await removeSchedule( ifc, await addSchedule( ifc, { ifcClass: 'IfcDoor' } ) );
```

***

### removeScheduleFromSheet()

```ts
function removeScheduleFromSheet(
   file, 
   sheetId, 
   scheduleId
): Promise<void>;
```

Takes a schedule off a sheet.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `sheetId` | `string` |
| `scheduleId` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { listSheets, openIfc, removeScheduleFromSheet } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const [ sheet ] = await listSheets( ifc );
const schedule = sheet?.schedules[ 0 ];
if ( sheet && schedule ) await removeScheduleFromSheet( ifc, sheet.id, schedule );
```

***

### removeSheet()

```ts
function removeSheet(file, id): Promise<void>;
```

Removes a sheet. Its drawings stay.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `id` | `string` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addSheet, openIfc, removeSheet } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
await removeSheet( ifc, await addSheet( ifc ) );
```

***

### scheduleSvg()

```ts
function scheduleSvg(table): string;
```

The SVG document of a schedule: a table with a title row and a row of
column names, in millimetres, to show on a page or to put on a sheet as a
drawing.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `table` | [`ScheduleTable`](#scheduletable) |

#### Returns

`string`

#### Example

```ts
import { scheduleSvg } from '@aeco-dev/bonsaiweb';

const svg = scheduleSvg( { name: 'Doors', columns: [ 'Count', 'Name', 'type' ], rows: [ [ '2', 'D01', 'Single 900' ] ] } );
console.log( svg.slice( 0, 60 ) );
```

***

### scheduleTable()

```ts
function scheduleTable(file, id): Promise<ScheduleTable>;
```

The rows of a schedule, as the model is now. With `group`, the rows with
the same values are one, and the first column is the count. Give the
table to scheduleSvg().

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `id` | `string` |

#### Returns

`Promise`\<[`ScheduleTable`](#scheduletable)\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addSchedule, openIfc, scheduleTable } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const table = await scheduleTable( ifc, await addSchedule( ifc, { ifcClass: 'IfcDoor' } ) );
console.table( table.rows );
```

***

### sectionCameraFromLine()

```ts
function sectionCameraFromLine(
   plan, 
   a, 
   b, 
   bounds, 
   margin?
): DrawingCamera;
```

The camera of a section on a line that the user draws on a plan, as the
section tool of Archicad: the plane stands on the line, from `a` to `b`,
and looks to the left of it. It covers the height of the model and sees
the model to its far side.

#### Parameters

| Parameter | Type | Default value | Description |
| ------ | ------ | ------ | ------ |
| `plan` | [`DrawingCamera`](#drawingcamera) | `undefined` | the camera of the plan |
| `a` | [`DrawingPoint`](#drawingpoint) | `undefined` | the start of the line, on the plane of the plan (metres) |
| `b` | [`DrawingPoint`](#drawingpoint) | `undefined` | the end of the line |
| `bounds` | [`Bounds`](#bounds) | `undefined` | the box of the model: modelBounds() gives it |
| `margin?` | `number` | `1` | above and below the model, in metres. The default is 1. |

#### Returns

[`DrawingCamera`](#drawingcamera)

#### Example

```ts
import { planCamera, sectionCameraFromLine } from '@aeco-dev/bonsaiweb';

const plan = planCamera( { min: [ 0, 0, 0 ], max: [ 10, 8, 3 ] }, 1.2 );
// a line across the plan, from west to east: the section looks north
const camera = sectionCameraFromLine( plan, { x: - 5, y: 0 }, { x: 5, y: 0 }, { min: [ 0, 0, 0 ], max: [ 10, 8, 3 ] } );
console.log( camera.zAxis, camera.width );   // [ 0, -1, 0 ] 10
```

***

### sectionOfCamera()

```ts
function sectionOfCamera(camera): object;
```

The section plane of the viewer that a drawing cuts on: give it to
setClipping() to see the cut of the drawing in 3D.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `camera` | [`DrawingCamera`](#drawingcamera) |

#### Returns

`object`

| Name | Type |
| ------ | ------ |
| `normal` | [`Vec3`](context.md#vec3) |
| `offset` | `number` |

#### Example

```ts
import { planCamera, sectionOfCamera } from '@aeco-dev/bonsaiweb';

const plane = sectionOfCamera( planCamera( { min: [ 0, 0, 0 ], max: [ 10, 8, 3 ] }, 1.2 ) );
console.log( plane );   // { normal: [ 0, 0, 1 ], offset: -1.2 }
```

***

### setSheetTitleblock()

```ts
function setSheetTitleblock(
   file, 
   sheetId, 
   id
): Promise<void>;
```

Gives a sheet a title block template of the file (appendTitleblock()
copies one from a library), or null for the default title block.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `sheetId` | `string` |
| `id` | `string` \| `null` |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { readFile, writeFile } from 'node:fs/promises';
import { addSheet, appendTitleblock, listTitleblocks, openIfc, setSheetTitleblock } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const library = await openIfc( new Uint8Array( await readFile( 'sheet-templates.ifc' ) ), 'sheet-templates.ifc' );
const a1 = ( await listTitleblocks( library ) ).find( ( template ) => template.name === 'A1 landscape' )!;
await setSheetTitleblock( ifc, await addSheet( ifc, { name: 'PLANS' } ), await appendTitleblock( ifc, library, a1.id ) );
await writeFile( 'model.ifc', ifc.toString() );
```

***

### sheetSvg()

```ts
function sheetSvg(
   paper, 
   drawings, 
   fields, 
   template?
): string;
```

The SVG of a sheet: the paper, the frame, the title block, and each
drawing at its place (millimetres from the top left of the paper). With a
title block template (readTitleblock() gives it), the sheet has the paper,
the frame and the title block of the template, and its fields show the
values of the sheet.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `paper` | [`Paper`](#paper) |
| `drawings` | [`SheetDrawing`](#sheetdrawing)[] |
| `fields` | [`TitleBlock`](#titleblock-1) |
| `template?` | [`Titleblock`](#titleblock) |

#### Returns

`string`

#### Example

```ts
import { readFile, writeFile } from 'node:fs/promises';
import { PAPERS, drawAnnotations, drawingSvg, drawLinework, listDrawings, openIfc, sheetSvg } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
const [ plan ] = await listDrawings( ifc );
if ( plan ) {

	const svg = await drawingSvg( await drawLinework( ifc, plan.id ), await drawAnnotations( ifc, plan.id ) );
	await writeFile( 'A01.svg', sheetSvg( PAPERS[ 3 ]!, [ { drawing: plan.id, x: 20, y: 20, svg } ], {
		project: 'House', title: plan.name, number: 'A01', scale: `1:${ plan.scale }`, date: '2026-12-12', drawnBy: 'MO',
	} ) );

}
```

***

### sheetTitleblock()

```ts
function sheetTitleblock(file, sheetId): Promise<string | null>;
```

The GlobalId of the title block template of a sheet, or null when the
sheet has the default title block.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `file` | `File` |
| `sheetId` | `string` |

#### Returns

`Promise`\<`string` \| `null`\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { listSheets, openIfc, sheetTitleblock } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
for ( const sheet of await listSheets( ifc ) ) console.log( sheet.id, await sheetTitleblock( ifc, sheet.id ) );
```

***

### splitCameras()

```ts
function splitCameras(
   camera, 
   scale, 
   frame, 
   overlap?
): DrawingCamera[];
```

The parts of a drawing that is too large for the paper: a grid of cameras
that each fit `frame` at the scale of the drawing, in rows from the top
left. The parts share `overlap` millimetres of paper with their neighbours.
A drawing that fits gives one camera, its own.

#### Parameters

| Parameter | Type | Default value | Description |
| ------ | ------ | ------ | ------ |
| `camera` | [`DrawingCamera`](#drawingcamera) | `undefined` | the camera of the drawing |
| `scale` | `number` | `undefined` | the N of 1:N |
| `frame` | [`PaperSize`](#papersize) | `undefined` | the room for one part on a sheet, in millimetres |
| `overlap?` | `number` | `0` | the paper that two parts side by side both show, in millimetres. The default is 0. |

#### Returns

[`DrawingCamera`](#drawingcamera)[]

#### Example

```ts
import { planCamera, splitCameras } from '@aeco-dev/bonsaiweb';

// a plan of 120 × 50 m at 1:100 is 1200 × 500 mm of paper: on A1 (about 780 × 500 mm of room), two parts
const camera = planCamera( { min: [ 0, 0, 0 ], max: [ 118, 48, 3 ] }, 1.2 );
const parts = splitCameras( camera, 100, { width: 780, height: 500 } );
console.log( parts.length, parts[ 0 ]!.width );   // 2 60
```

***

### splitDrawing()

```ts
function splitDrawing(
   file, 
   id, 
   frame, 
   overlap?
): Promise<string[]>;
```

Splits a drawing that is too large for its paper into parts that each fit
`frame` (millimetres) at its scale. Each part is a drawing with
EPset_Drawing.SplitOf: the whole drawing shows the box of each part, and
each part shows match lines to its neighbours and the annotations of the
whole drawing. Returns the GlobalIds of the parts, in rows from the top
left; none when the drawing fits.

#### Parameters

| Parameter | Type | Default value | Description |
| ------ | ------ | ------ | ------ |
| `file` | `File` | `undefined` | - |
| `id` | `string` | `undefined` | - |
| `frame` | [`PaperSize`](#papersize) | `undefined` | - |
| `overlap?` | `number` | `0` | the paper that two parts side by side both show, in millimetres. The default is 0. |

#### Returns

`Promise`\<`string`[]\>

#### Example

```ts
import { readFile } from 'node:fs/promises';
import { addDrawing, addDrawingToSheet, addSheet, modelBounds, openIfc, planCamera, splitDrawing } from '@aeco-dev/bonsaiweb';

const ifc = await openIfc( new Uint8Array( await readFile( 'site.ifc' ) ), 'site.ifc' );
const plan = await addDrawing( ifc, { name: 'SITE', camera: planCamera( ( await modelBounds( ifc ) )!, 1.2 ) } );
// A1 paper less its title block: each part goes on a sheet of its own
for ( const part of await splitDrawing( ifc, plan, { width: 780, height: 500 }, 10 ) ) {

	await addDrawingToSheet( ifc, await addSheet( ifc, { name: 'SITE' } ), part );

}
```

***

### standardTitleblocks()

```ts
function standardTitleblocks(): TitleblockSpec[];
```

The standard title block templates: A0 to A4 landscape, A3 and A4
portrait. Each one has an ISO 5457 frame, centring marks, grid zones and a
title block 180 mm wide. addTitleblock() puts one in a file; the file
apps/files/ifc/sheet-templates.ifc has all of them.

#### Returns

[`TitleblockSpec`](#titleblockspec)[]

#### Example

```ts
import { standardTitleblocks } from '@aeco-dev/bonsaiweb';

for ( const template of standardTitleblocks() ) console.log( template.name, template.paper.width, template.paper.height );
```

## Variables

### PAPERS

```ts
const PAPERS: readonly Paper[];
```

The ISO A paper sizes, landscape, in millimetres.

#### Example

```ts
import { PAPERS } from '@aeco-dev/bonsaiweb';

console.log( PAPERS.map( ( paper ) => `${ paper.name } ${ paper.width } × ${ paper.height }` ) );
```

## Interfaces

### AnnotationSpec

What addAnnotation() takes.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-kind"></a> `kind` | [`AnnotationKind`](#annotationkind) |
| <a id="property-points"></a> `points` | [`DrawingPoint`](#drawingpoint)[] |
| <a id="property-product"></a> `product?` | `string` \| `null` |
| <a id="property-text"></a> `text?` | `string` \| `null` |

***

### Bounds

A box in world axes, in metres.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-max"></a> `max` | [`Vec3`](context.md#vec3) |
| <a id="property-min"></a> `min` | [`Vec3`](context.md#vec3) |

***

### Drawing

A drawing of an IFC file: an IfcAnnotation of ObjectType DRAWING, as Bonsai writes it.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-annotations"></a> `annotations` | `string`[] | the GlobalIds of the annotations in the drawing group |
| <a id="property-camera"></a> `camera` | [`DrawingCamera`](#drawingcamera) | - |
| <a id="property-exclude"></a> `exclude` | `string` \| `null` | EPset_Drawing.Exclude: a selector query of the elements that the drawing does not show |
| <a id="property-id"></a> `id` | `string` | the GlobalId of the IfcAnnotation |
| <a id="property-include"></a> `include` | `string` \| `null` | EPset_Drawing.Include: a selector query of the elements that the drawing shows, or null for all |
| <a id="property-location"></a> `location` | `string` \| `null` | the Location of the document reference of the drawing: the path of its SVG file |
| <a id="property-markers"></a> `markers` | [`MarkerKind`](#markerkind)[] | the markers of the other drawings that the drawing shows: EPset_Drawing.ShowMarkers. The default is all. |
| <a id="property-name"></a> `name` | `string` | - |
| <a id="property-references"></a> `references` | [`DrawingReference`](#drawingreference)[] | the other models that the drawing shows under or over its own lines: EPset_Drawing.References |
| <a id="property-scale"></a> `scale` | `number` | the N of 1:N |
| <a id="property-splitof"></a> `splitOf` | `string` \| `null` | for a part of a split drawing, the GlobalId of the whole drawing: EPset_Drawing.SplitOf. Else null. |
| <a id="property-targetview"></a> `targetView` | [`TargetView`](#targetview) | - |

***

### DrawingAnnotation

An annotation of a drawing: an IfcAnnotation in the group of the drawing.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-id-1"></a> `id` | `string` | the GlobalId of the IfcAnnotation |
| <a id="property-kind-1"></a> `kind` | [`AnnotationKind`](#annotationkind) | - |
| <a id="property-points-1"></a> `points` | [`DrawingPoint`](#drawingpoint)[] | on the plane of the drawing, in metres |
| <a id="property-product-1"></a> `product` | `string` \| `null` | the GlobalId of the element that a tag names (IfcRelAssignsToProduct) |
| <a id="property-text-1"></a> `text` | `string` \| `null` | the text of a TEXT or TEXT_LEADER. `{{Name}}`, `{{Tag}}` or any query of the IfcOpenShell selector shows the value of the element of `product` |

***

### DrawingCamera

The camera of a drawing, in metres, in the axes of the IFC world (Z up).
The camera is on its plane at `origin` and looks along -zAxis, into the
model. The drawing shows a `width` × `height` rectangle around the origin,
and the model to `depth` behind the plane.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-depth"></a> `depth` | `number` | - |
| <a id="property-height"></a> `height` | `number` | - |
| <a id="property-origin"></a> `origin` | [`Vec3`](context.md#vec3) | - |
| <a id="property-width"></a> `width` | `number` | - |
| <a id="property-xaxis"></a> `xAxis` | [`Vec3`](context.md#vec3) | the direction of x on the drawing |
| <a id="property-zaxis"></a> `zAxis` | [`Vec3`](context.md#vec3) | the normal of the plane, to the camera: the camera looks along -zAxis |

***

### DrawingPoint

A point on the plane of a drawing, in metres: x to the right, y up, from the middle of the camera.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-x"></a> `x` | `number` |
| <a id="property-y"></a> `y` | `number` |

***

### DrawingReference

How a drawing shows another model, such as the structure under the
services: as thin grey lines, grey lines with grey cuts, or its own lines
pale (halftone). `over` puts it over the lines of the drawing.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-model"></a> `model` | `string` | the name of the file of the model, such as structure.ifc |
| <a id="property-over"></a> `over` | `boolean` | - |
| <a id="property-style"></a> `style` | [`ReferenceStyle`](#referencestyle) | - |
| <a id="property-visible"></a> `visible` | `boolean` | false hides it and keeps the choice |

***

### DrawingSpec

What addDrawing() takes.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-camera-1"></a> `camera` | [`DrawingCamera`](#drawingcamera) | - |
| <a id="property-exclude-1"></a> `exclude?` | `string` \| `null` | - |
| <a id="property-include-1"></a> `include?` | `string` \| `null` | - |
| <a id="property-name-1"></a> `name?` | `string` | - |
| <a id="property-scale-1"></a> `scale?` | `number` | the N of 1:N. The default is 100. |
| <a id="property-targetview-1"></a> `targetView?` | [`TargetView`](#targetview) | default: PLAN_VIEW when the camera looks down, else SECTION_VIEW |

***

### DrawingStyle

The stylesheet of the drawings, and the patterns, markers and symbols that it uses.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-css"></a> `css` | `string` | the stylesheet of Bonsai (default.css, GPL-3.0-or-later), then the rules of Bonsai Web |
| <a id="property-defs"></a> `defs` | `string` | one `<defs>`: the patterns, markers and symbols of Bonsai, then those of Bonsai Web |
| <a id="property-patterns"></a> `patterns` | `string`[] | the ids of the patterns: a cut with the class `material-<id>` takes the pattern, as in Bonsai |

***

### Linework

The linework of a drawing: what the IfcOpenShell SVG serializer drew, with the classes of Bonsai.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-elements"></a> `elements` | `string`[] | the GlobalIds of the elements that the drawing shows |
| <a id="property-height-1"></a> `height` | `number` | - |
| <a id="property-skipped"></a> `skipped?` | `string`[] | the GlobalIds of the elements with a slow shape that the drawing leaves out (option slowShapes: false) |
| <a id="property-svg"></a> `svg` | `string` | the <g> elements of the linework, in millimetres on the paper |
| <a id="property-width-1"></a> `width` | `number` | the paper size of the drawing, in millimetres |

***

### Paper

A paper size, in millimetres.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-height-2"></a> `height` | `number` |
| <a id="property-name-2"></a> `name` | `string` |
| <a id="property-width-2"></a> `width` | `number` |

***

### PaperSize

A size on the paper, in millimetres.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-height-3"></a> `height` | `number` |
| <a id="property-width-3"></a> `width` | `number` |

***

### Revision

A revision of a sheet: a row of the revision table over the title block.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-date"></a> `date` | `string` | - |
| <a id="property-description"></a> `description` | `string` | - |
| <a id="property-id-2"></a> `id` | `string` | A, B, C… |

***

### Schedule

A schedule: a table of the elements of one class, as Bonsai keeps it: an
IfcDocumentInformation of Scope SCHEDULE. Its Description has the class and
the columns.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-columns"></a> `columns` | `string`[] | the value of each column: an attribute (`Name`, `OverallWidth`), a property (`Pset_DoorCommon.FireRating`), `class`, `type` (the name of the type) or `storey` |
| <a id="property-group"></a> `group` | `boolean` | rows with the same values are one row, with a count |
| <a id="property-id-3"></a> `id` | `string` | the Identification of the schedule, such as S01 |
| <a id="property-ifcclass"></a> `ifcClass` | `string` | the IFC class of the rows, such as IfcDoor |
| <a id="property-name-3"></a> `name` | `string` | - |

***

### ScheduleSpec

What addSchedule() takes.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-columns-1"></a> `columns?` | `string`[] | the default is Name and type |
| <a id="property-group-1"></a> `group?` | `boolean` | the default is true |
| <a id="property-ifcclass-1"></a> `ifcClass` | `string` | - |
| <a id="property-name-4"></a> `name?` | `string` | - |

***

### ScheduleTable

The rows of a schedule: a text for each column. With `group`, the first column is the count.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-columns-2"></a> `columns` | `string`[] |
| <a id="property-name-5"></a> `name` | `string` |
| <a id="property-rows"></a> `rows` | `string`[][] |

***

### SectionPlane

A section plane as the viewer gives it: it cuts away where dot(normal, p) + offset > 0.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-normal"></a> `normal` | `ArrayLike`\<`number`\> |
| <a id="property-offset"></a> `offset` | `number` |

***

### Sheet

A sheet: an IfcDocumentInformation of Scope SHEET, as Bonsai writes it.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-drawings"></a> `drawings` | `string`[] | the GlobalIds of the drawings on the sheet, in their order |
| <a id="property-id-4"></a> `id` | `string` | the Identification of the sheet, such as A01 |
| <a id="property-images"></a> `images` | `string`[] | the Identifications of the pictures on the sheet, in their order |
| <a id="property-layout"></a> `layout` | `string` \| `null` | the Location of the LAYOUT reference: the path of the SVG of the sheet |
| <a id="property-name-6"></a> `name` | `string` | - |
| <a id="property-schedules"></a> `schedules` | `string`[] | the Identifications of the schedules on the sheet, in their order |

***

### SheetBox

A rectangle on a sheet, in millimetres from the top left of the paper.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-height-4"></a> `height` | `number` |
| <a id="property-width-4"></a> `width` | `number` |
| <a id="property-x-1"></a> `x` | `number` |
| <a id="property-y-1"></a> `y` | `number` |

***

### SheetDrawing

A drawing or a schedule on a sheet: its SVG document (drawingSvg() or scheduleSvg() gives it), its place, and its title.

#### Extends

- [`SheetView`](#sheetview)

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-drawing"></a> `drawing` | `string` | - |
| <a id="property-svg-1"></a> `svg` | `string` | - |
| <a id="property-title"></a> `title?` | `object` | the title under the view, as Archicad writes it: its number on the sheet, its name and its scale |
| `title.name` | `string` | - |
| `title.number` | `string` | - |
| `title.scale?` | `string` | - |
| <a id="property-x-2"></a> `x` | `number` | - |
| <a id="property-y-2"></a> `y` | `number` | - |

***

### SheetImage

A picture for sheets, such as a snapshot of the 3D model: an IfcDocumentInformation of Scope
REFERENCE, as Bonsai keeps a reference on a sheet. The file of the picture is at its Location,
relative to the IFC file.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-height-5"></a> `height` | `number` | - |
| <a id="property-id-5"></a> `id` | `string` | the Identification, such as R01 |
| <a id="property-location-1"></a> `location` | `string` | the path of the file, such as references/Snapshot 1.png |
| <a id="property-name-7"></a> `name` | `string` | - |
| <a id="property-width-5"></a> `width` | `number` | the size on the paper, in millimetres |

***

### SheetView

Where a drawing is on a sheet: its top left corner, in millimetres from the top left of the paper.

#### Extended by

- [`SheetDrawing`](#sheetdrawing)

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-drawing-1"></a> `drawing` | `string` |
| <a id="property-x-3"></a> `x` | `number` |
| <a id="property-y-3"></a> `y` | `number` |

***

### Storey

A building storey: its GlobalId, its name, and the height of its placement in world metres.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-elevation"></a> `elevation` | `number` |
| <a id="property-id-6"></a> `id` | `string` |
| <a id="property-name-8"></a> `name` | `string` |

***

### Titleblock

A title block template: an IfcTypeProduct of ApplicableOccurrence IfcAnnotation/TITLEBLOCK. A
library file holds templates; appendTitleblock() copies one into a file.

#### Extends

- [`TitleblockSpec`](#titleblockspec)

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-block"></a> `block` | [`SheetBox`](#sheetbox) | the title block: the revisions go on it |
| <a id="property-frame"></a> `frame` | [`SheetBox`](#sheetbox) | the inside of the frame: the room for the drawings |
| <a id="property-id-7"></a> `id` | `string` | the GlobalId of the type |
| <a id="property-lines"></a> `lines` | [`TitleblockLine`](#titleblockline)[] | - |
| <a id="property-name-9"></a> `name` | `string` | the name of the template, such as A3 landscape |
| <a id="property-paper"></a> `paper` | [`Paper`](#paper) | - |
| <a id="property-texts"></a> `texts` | [`TitleblockText`](#titleblocktext)[] | - |

***

### TitleBlock

The fields of the title block of a sheet.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-date-1"></a> `date` | `string` | - |
| <a id="property-drawnby"></a> `drawnBy` | `string` | - |
| <a id="property-number"></a> `number` | `string` | - |
| <a id="property-project"></a> `project` | `string` | - |
| <a id="property-revisions"></a> `revisions?` | [`Revision`](#revision)[] | the revisions of the sheet, oldest first. The last one shows in the title block. |
| <a id="property-scale-2"></a> `scale` | `string` | - |
| <a id="property-title-1"></a> `title` | `string` | - |

***

### TitleblockLine

A line of a title block template: its points, and its class (frame, block, cell or thin) that sets its weight.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-points-2"></a> `points` | \[`number`, `number`\][] |
| <a id="property-style-1"></a> `style` | `"frame"` \| `"block"` \| `"cell"` \| `"thin"` |

***

### TitleblockSpec

A title block template as addTitleblock() takes it. All lengths are millimetres of paper, from the top left.

#### Extended by

- [`Titleblock`](#titleblock)

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-block-1"></a> `block` | [`SheetBox`](#sheetbox) | the title block: the revisions go on it |
| <a id="property-frame-1"></a> `frame` | [`SheetBox`](#sheetbox) | the inside of the frame: the room for the drawings |
| <a id="property-lines-1"></a> `lines` | [`TitleblockLine`](#titleblockline)[] | - |
| <a id="property-name-10"></a> `name` | `string` | the name of the template, such as A3 landscape |
| <a id="property-paper-1"></a> `paper` | [`Paper`](#paper) | - |
| <a id="property-texts-1"></a> `texts` | [`TitleblockText`](#titleblocktext)[] | - |

***

### TitleblockText

A text of a title block template. A field in braces, such as {{title}},
takes the value of the sheet: project, title, number, revision, scale,
date, drawnBy, paper.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-align"></a> `align?` | `"start"` \| `"middle"` \| `"end"` | - |
| <a id="property-size"></a> `size` | `number` | the height of the letters |
| <a id="property-style-2"></a> `style?` | `"value"` \| `"label"` | - |
| <a id="property-text-2"></a> `text` | `string` | - |
| <a id="property-x-4"></a> `x` | `number` | the start of the base line |
| <a id="property-y-4"></a> `y` | `number` | - |

## Type Aliases

### AnnotationKind

```ts
type AnnotationKind = 
  | "TEXT"
  | "TEXT_LEADER"
  | "DIMENSION"
  | "ANGLE"
  | "SECTION_LEVEL"
  | "FILL_AREA"
  | "LINEWORK"
  | "REVISION_CLOUD"
  | "SYMBOL";
```

The ObjectType of an annotation, as Bonsai names it:

- TEXT: a text at one point. A text with `product` is a label of the element.
- TEXT_LEADER: a leader line, and its text at the last point.
- DIMENSION: a chain of points; each part shows its length in millimetres.
- ANGLE: three points, the corner in the middle; it shows the angle in degrees.
- SECTION_LEVEL: a level mark at the first point of a section or an elevation, its line to the second point; it shows the height above zero.
- FILL_AREA: a closed line, filled; it shows its area in square metres.
- LINEWORK: lines.
- REVISION_CLOUD: a closed line, drawn as a cloud.
- SYMBOL: a symbol at one point; its text names it: NORTH (a north arrow) or SCALE_BAR.

***

### DrawingChanges

```ts
type DrawingChanges = Partial<Pick<Drawing, 
  | "name"
  | "targetView"
  | "scale"
  | "camera"
  | "include"
  | "exclude"
  | "markers"
| "references">>;
```

What editDrawing() changes.

***

### MarkerKind

```ts
type MarkerKind = "SECTION" | "ELEVATION" | "DETAIL" | "STOREY" | "SPLIT";
```

The markers that a drawing shows of the other drawings, and the storey
levels on a section or an elevation. SPLIT is the box of each part on a
split drawing, and the match lines on a part.

***

### ReferenceStyle

```ts
type ReferenceStyle = "LINES" | "FILLED" | "HALFTONE";
```

How a reference model shows under or over a drawing: grey lines, grey cuts, or halftone.

***

### TargetView

```ts
type TargetView = "PLAN_VIEW" | "SECTION_VIEW" | "ELEVATION_VIEW";
```

The kind of view of a drawing: the value of EPset_Drawing.TargetView.
