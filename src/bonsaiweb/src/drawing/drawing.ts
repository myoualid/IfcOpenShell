// This file was generated with the assistance of an AI coding tool.
//
// Drawings, annotations and sheets as the package gives them: each function
// loads the IFC layer, and ifcopenshell with it, the first time a page calls
// one. They work on any ifcopenshell File, also in Node, with no engine. An
// edit of a live file goes in a step(), as any IFC edit.

import type { File } from '@aeco-dev/ifcopenshell';
import type * as Entities from '../ifc/drawing.js';
import type * as Svg from '../ifc/drawing-svg.js';
import type { Bounds, PaperSize } from './camera.js';
import { splitCameras } from './camera.js';
import type { AnnotationSpec, Drawing, DrawingAnnotation, DrawingCamera, ReferenceStyle, DrawingChanges, DrawingSpec, Linework, Schedule, ScheduleSpec, ScheduleTable, Sheet, SheetImage, Storey } from './types.js';

const entities = (): Promise<typeof Entities> => import( '../ifc/drawing.js' );
const svg = (): Promise<typeof Svg> => import( '../ifc/drawing-svg.js' );

/**
 * The drawings of an IFC file: each IfcAnnotation of ObjectType DRAWING,
 * also those that Bonsai made. Lengths are in metres.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { listDrawings, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * for ( const drawing of await listDrawings( ifc ) ) console.log( drawing.name, drawing.targetView, `1:${ drawing.scale }` );
 * ```
 */
export async function listDrawings( file: File ): Promise<Drawing[]> {

	return ( await entities() ).listDrawings( file );

}

/**
 * Adds a drawing as Bonsai does: the camera IfcAnnotation, its EPset_Drawing,
 * its group and its document. Returns its GlobalId.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addDrawing, modelBounds, openIfc, planCamera } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const bounds = await modelBounds( ifc );
 * if ( bounds ) console.log( await addDrawing( ifc, { name: 'GROUND FLOOR', camera: planCamera( bounds, bounds.min[ 2 ] + 1.2 ), scale: 50 } ) );
 * ```
 */
export async function addDrawing( file: File, spec: DrawingSpec ): Promise<string> {

	const layer = await entities();
	await layer.loadPsetTemplates( file );
	return layer.addDrawing( file, spec );

}

/**
 * Changes the name, the target view, the scale, the camera or the filters of
 * a drawing. A new name also changes the path of its SVG, on each sheet too.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { editDrawing, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const [ first ] = await listDrawings( ifc );
 * if ( first ) await editDrawing( ifc, first.id, { scale: 50, exclude: 'IfcFurniture' } );
 * ```
 */
export async function editDrawing( file: File, id: string, changes: DrawingChanges ): Promise<void> {

	const layer = await entities();
	await layer.loadPsetTemplates( file );
	return layer.editDrawing( file, id, changes );

}

/**
 * Splits a drawing that is too large for its paper into parts that each fit
 * `frame` (millimetres) at its scale. Each part is a drawing with
 * EPset_Drawing.SplitOf: the whole drawing shows the box of each part, and
 * each part shows match lines to its neighbours and the annotations of the
 * whole drawing. Returns the GlobalIds of the parts, in rows from the top
 * left; none when the drawing fits.
 *
 * @param overlap - the paper that two parts side by side both show, in millimetres. The default is 0.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addDrawing, addDrawingToSheet, addSheet, modelBounds, openIfc, planCamera, splitDrawing } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'site.ifc' ) ), 'site.ifc' );
 * const plan = await addDrawing( ifc, { name: 'SITE', camera: planCamera( ( await modelBounds( ifc ) )!, 1.2 ) } );
 * // A1 paper less its title block: each part goes on a sheet of its own
 * for ( const part of await splitDrawing( ifc, plan, { width: 780, height: 500 }, 10 ) ) {
 *
 * 	await addDrawingToSheet( ifc, await addSheet( ifc, { name: 'SITE' } ), part );
 *
 * }
 * ```
 */
export async function splitDrawing( file: File, id: string, frame: PaperSize, overlap = 0 ): Promise<string[]> {

	const layer = await entities();
	await layer.loadPsetTemplates( file );
	const whole = layer.readDrawing( file, id );
	return layer.splitDrawing( file, id, splitCameras( whole.camera, whole.scale, frame, overlap ) );

}

/**
 * Removes a drawing, its annotations, its group, its document and its place on each sheet.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { listDrawings, openIfc, removeDrawing } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const [ first ] = await listDrawings( ifc );
 * if ( first ) await removeDrawing( ifc, first.id );
 * ```
 */
export async function removeDrawing( file: File, id: string ): Promise<void> {

	return ( await entities() ).removeDrawing( file, id );

}

/**
 * The box of the elements of a file, in metres, in world axes, or null for a
 * file with no shapes. Give it to planCamera() or cameraFromSection().
 *
 * @param elements - the GlobalIds of the elements to measure, such as one space. The default is all the elements that a drawing shows.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { modelBounds, openIfc, planCamera } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * console.log( await modelBounds( ifc ) );   // { min: [ … ], max: [ … ] }
 *
 * // a plan of one space, cut 1.2 m above its floor
 * const space = ifc.byType( 'IfcSpace' )[ 0 ];
 * const room = space && await modelBounds( ifc, [ String( space.get( 'GlobalId' ) ) ] );
 * if ( room ) console.log( planCamera( room, room.min[ 2 ] + 1.2 ) );
 * ```
 */
export async function modelBounds( file: File, elements?: string[] ): Promise<Bounds | null> {

	return ( await entities() ).modelBounds( file, elements );

}

/**
 * A camera with the same plane, axes and depth that covers the elements it
 * sees between its plane and its depth, with a margin in metres. Use it
 * after a turn of the camera, or to show all of the model again.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addDrawing, fitCamera, mainAngle, modelBounds, openIfc, planCamera } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * // a plan turned to the grid of the building: it takes less paper than a plan along world X
 * const angle = await mainAngle( ifc ) * Math.PI / 180;
 * const plan = planCamera( ( await modelBounds( ifc ) )!, 1.2 );
 * const camera = await fitCamera( ifc, { ...plan, xAxis: [ Math.cos( angle ), Math.sin( angle ), 0 ] } );
 * await addDrawing( ifc, { name: 'PLAN', camera } );
 * ```
 */
export async function fitCamera( file: File, camera: DrawingCamera, margin = 1 ): Promise<DrawingCamera> {

	return ( await entities() ).fitCamera( file, camera, margin );

}

/**
 * The main direction of the elements in plan: the angle in degrees, from 0
 * to 90, from world X to the grid of the building. The horizontal axes of
 * the placements of the elements vote; the angle with the most votes wins.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { mainAngle, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * console.log( await mainAngle( ifc ) );   // such as 38.25: the grid is turned 38.25° from world X
 * ```
 */
export async function mainAngle( file: File ): Promise<number> {

	return ( await entities() ).mainAngle( file );

}

/**
 * The building storeys, from the lowest, with the height of each one in world metres.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addDrawing, listStoreys, modelBounds, openIfc, planCamera } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const bounds = ( await modelBounds( ifc ) )!;
 * // a plan of each storey, cut 1.2 m above its floor
 * for ( const storey of await listStoreys( ifc ) ) await addDrawing( ifc, { name: storey.name, camera: planCamera( bounds, storey.elevation + 1.2 ) } );
 * ```
 */
export async function listStoreys( file: File ): Promise<Storey[]> {

	return ( await entities() ).listStoreys( file );

}

/**
 * The pictures for sheets, such as snapshots of the 3D model. The IFC file keeps the path of each
 * picture file, relative to the IFC file; the file itself is kept apart.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { listImages, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * for ( const image of await listImages( ifc ) ) console.log( image.id, image.location, `${ image.width } × ${ image.height } mm` );
 * ```
 */
export async function listImages( file: File ): Promise<SheetImage[]> {

	return ( await entities() ).listImages( file );

}

/**
 * Adds a picture: R01, R02… Its Location is references/<name>.png. Returns its Identification.
 *
 * @param spec - the name, the size on the paper in millimetres, and the extension of the file
 *
 * @example
 * ```ts
 * import { readFile, writeFile, mkdir } from 'node:fs/promises';
 * import { addImage, listImages, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const id = await addImage( ifc, { name: 'Front view', width: 160, height: 90 } );
 * const image = ( await listImages( ifc ) ).find( ( item ) => item.id === id )!;
 * await mkdir( 'references', { recursive: true } );
 * await writeFile( image.location, await readFile( 'front.png' ) );   // references/Front view.png, next to the IFC file
 * ```
 */
export async function addImage( file: File, spec: { name: string, width: number, height: number, extension?: string } ): Promise<string> {

	return ( await entities() ).addImage( file, spec );

}

/**
 * Removes a picture, and its place on each sheet. The picture file stays.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addImage, openIfc, removeImage } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * await removeImage( ifc, await addImage( ifc, { name: 'Front view', width: 160, height: 90 } ) );
 * ```
 */
export async function removeImage( file: File, id: string ): Promise<void> {

	return ( await entities() ).removeImage( file, id );

}

/**
 * Puts a picture on a sheet: a REFERENCE reference, as Bonsai keeps one.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addImage, addImageToSheet, addSheet, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * await addImageToSheet( ifc, await addSheet( ifc ), await addImage( ifc, { name: 'Front view', width: 160, height: 90 } ) );
 * ```
 */
export async function addImageToSheet( file: File, sheetId: string, imageId: string ): Promise<void> {

	return ( await entities() ).addImageToSheet( file, sheetId, imageId );

}

/**
 * Takes a picture off a sheet.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addImage, addImageToSheet, addSheet, openIfc, removeImageFromSheet } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const sheet = await addSheet( ifc ), image = await addImage( ifc, { name: 'Front view', width: 160, height: 90 } );
 * await addImageToSheet( ifc, sheet, image );
 * await removeImageFromSheet( ifc, sheet, image );
 * ```
 */
export async function removeImageFromSheet( file: File, sheetId: string, imageId: string ): Promise<void> {

	return ( await entities() ).removeImageFromSheet( file, sheetId, imageId );

}

/**
 * The linework of a drawing: the IfcOpenShell SVG serializer cuts and
 * projects the elements, as for Bonsai. Each `<g>` has the `ifc:guid` of its
 * element and the classes of Bonsai: the IFC class, `material-*`, `cut` or
 * `projection`. The cuts of walls and slabs of one material join. The
 * coordinates are millimetres on the paper of the drawing.
 *
 * @param options - `exact`: exact hidden lines, slower. The default is the polygonal method.
 * `slowShapes: false` leaves out the elements with an IfcAdvancedBrep, which take seconds each:
 * `skipped` lists them.
 * `rooms`: a plan cuts the spaces too, and each one gets a stamp with its number, its name and its area.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { drawLinework, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const [ plan ] = await listDrawings( ifc );
 * if ( plan ) {
 *
 * 	const linework = await drawLinework( ifc, plan.id );
 * 	console.log( `${ linework.width } × ${ linework.height } mm`, linework.elements.length, 'elements' );
 *
 * }
 * ```
 */
export async function drawLinework( file: File, drawingId: string, options: { exact?: boolean, rooms?: boolean, slowShapes?: boolean } = {} ): Promise<Linework> {

	return ( await svg() ).drawLinework( file, drawingId, options );

}

/**
 * The lines of another model in a drawing, such as the structure under the
 * services: the elements of `reference` that the camera of the drawing sees,
 * matched by the georeferencing of the two files, in a layer
 * `<g class="reference <style>">`. Put it before the linework to show it
 * under, after it to show it over. Drawing.references keeps the choices of
 * a drawing.
 *
 * @param options - `name` of the model, `style`: LINES (thin grey, the default), FILLED (grey cuts) or HALFTONE (pale);
 * `slowShapes` and `exact` as in drawLinework()
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addDrawing, drawingStyle, drawLinework, drawReference, modelBounds, openIfc, planCamera } from '@aeco-dev/bonsaiweb';
 *
 * const services = await openIfc( new Uint8Array( await readFile( 'services.ifc' ) ), 'services.ifc' );
 * const structure = await openIfc( new Uint8Array( await readFile( 'structure.ifc' ) ), 'structure.ifc' );
 * const plan = await addDrawing( services, { name: 'PLAN', camera: planCamera( ( await modelBounds( services ) )!, 1.2 ) } );
 * const under = await drawReference( services, plan, structure, { name: 'structure.ifc', style: 'FILLED' } );
 * const own = await drawLinework( services, plan );
 * const page = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ own.width } ${ own.height }"><style><![CDATA[${ ( await drawingStyle() ).css }]]></style>${ under.svg }${ own.svg }</svg>`;
 * ```
 */
export async function drawReference( file: File, drawingId: string, reference: File, options: { name?: string, style?: ReferenceStyle, slowShapes?: boolean, exact?: boolean } = {} ): Promise<Linework> {

	return ( await svg() ).drawReference( file, drawingId, reference, options );

}

/**
 * The elements with a slow shape, by GlobalId: an IfcAdvancedBrep, also
 * through a mapped representation. OpenCASCADE takes seconds for each one,
 * and the other kernels give nothing: a drawing of many of them is slow.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { listSlowShapes, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * console.log( ( await listSlowShapes( ifc ) ).length );   // the elements that take seconds each to draw
 * ```
 */
export async function listSlowShapes( file: File ): Promise<string[]> {

	const layer = await entities();
	return layer.drawableElements( file ).filter( ( element ) => layer.isSlowShape( file, element ) ).map( ( element ) => String( element.get( 'GlobalId' ) ) );

}

/**
 * The SVG of the annotations of a drawing, in the millimetres of its paper:
 * a `<g class="annotation">` to put after the linework.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { drawAnnotations, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const [ plan ] = await listDrawings( ifc );
 * if ( plan ) console.log( await drawAnnotations( ifc, plan.id ) );
 * ```
 */
export async function drawAnnotations( file: File, drawingId: string ): Promise<string> {

	return ( await svg() ).drawAnnotations( file, drawingId );

}

/**
 * The annotations of a drawing. Points are on the plane of the drawing, in
 * metres, from the middle of the camera: x to the right, y up.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { listAnnotations, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const [ plan ] = await listDrawings( ifc );
 * if ( plan ) for ( const item of await listAnnotations( ifc, plan.id ) ) console.log( item.kind, item.text );
 * ```
 */
export async function listAnnotations( file: File, drawingId: string ): Promise<DrawingAnnotation[]> {

	return ( await entities() ).listAnnotations( file, drawingId );

}

/**
 * Adds an annotation to a drawing: a text, a dimension, a text with a leader,
 * or lines. A text with `product` is a tag: `{{Name}}` in its text shows the
 * name of the element. Returns its GlobalId.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addAnnotation, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const [ plan ] = await listDrawings( ifc );
 * if ( plan ) {
 *
 * 	await addAnnotation( ifc, plan.id, { kind: 'DIMENSION', points: [ { x: - 2, y: 3 }, { x: 2, y: 3 } ] } );
 * 	const wall = ifc.byType( 'IfcWall' )[ 0 ];
 * 	if ( wall ) await addAnnotation( ifc, plan.id, { kind: 'TEXT', points: [ { x: 0, y: 0 } ], text: '{{Name}}', product: String( wall.get( 'GlobalId' ) ) } );
 *
 * }
 * ```
 */
export async function addAnnotation( file: File, drawingId: string, spec: AnnotationSpec ): Promise<string> {

	return ( await entities() ).addAnnotation( file, drawingId, spec );

}

/**
 * Changes the points, the text or the tagged element of an annotation.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { editAnnotation, listAnnotations, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const [ plan ] = await listDrawings( ifc );
 * const [ first ] = plan ? await listAnnotations( ifc, plan.id ) : [];
 * if ( first ) await editAnnotation( ifc, first.id, { points: first.points.map( ( p ) => ( { x: p.x + 0.5, y: p.y } ) ) } );
 * ```
 */
export async function editAnnotation( file: File, id: string, changes: Partial<Omit<AnnotationSpec, 'kind'>> ): Promise<void> {

	return ( await entities() ).editAnnotation( file, id, changes );

}

/**
 * Removes an annotation.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { listAnnotations, listDrawings, openIfc, removeAnnotation } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const [ plan ] = await listDrawings( ifc );
 * const [ first ] = plan ? await listAnnotations( ifc, plan.id ) : [];
 * if ( first ) await removeAnnotation( ifc, first.id );
 * ```
 */
export async function removeAnnotation( file: File, id: string ): Promise<void> {

	return ( await entities() ).removeAnnotation( file, id );

}

/**
 * The sheets of an IFC file: each IfcDocumentInformation of Scope SHEET,
 * with its drawings in their order.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { listSheets, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * for ( const sheet of await listSheets( ifc ) ) console.log( sheet.id, sheet.name, sheet.drawings.length );
 * ```
 */
export async function listSheets( file: File ): Promise<Sheet[]> {

	return ( await entities() ).listSheets( file );

}

/**
 * Adds a sheet as Bonsai does, with its LAYOUT and TITLEBLOCK references.
 * Returns its Identification: A01, A02…
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addSheet, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * console.log( await addSheet( ifc, { name: 'PLANS' } ) );   // 'A01'
 * ```
 */
export async function addSheet( file: File, options: { name?: string } = {} ): Promise<string> {

	return ( await entities() ).addSheet( file, options );

}

/**
 * Changes the name of a sheet.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addSheet, editSheet, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * await editSheet( ifc, await addSheet( ifc ), { name: 'SECTIONS' } );
 * ```
 */
export async function editSheet( file: File, id: string, changes: { name: string } ): Promise<void> {

	return ( await entities() ).editSheet( file, id, changes );

}

/**
 * Removes a sheet. Its drawings stay.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addSheet, openIfc, removeSheet } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * await removeSheet( ifc, await addSheet( ifc ) );
 * ```
 */
export async function removeSheet( file: File, id: string ): Promise<void> {

	return ( await entities() ).removeSheet( file, id );

}

/**
 * Puts a drawing on a sheet: a DRAWING reference with the path of the
 * drawing's SVG, as Bonsai finds it. A drawing that is on the sheet stays once.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addDrawingToSheet, addSheet, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const sheet = await addSheet( ifc );
 * for ( const drawing of await listDrawings( ifc ) ) await addDrawingToSheet( ifc, sheet, drawing.id );
 * ```
 */
export async function addDrawingToSheet( file: File, sheetId: string, drawingId: string ): Promise<void> {

	return ( await entities() ).addDrawingToSheet( file, sheetId, drawingId );

}

/**
 * Takes a drawing off a sheet.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { listSheets, openIfc, removeDrawingFromSheet } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const [ sheet ] = await listSheets( ifc );
 * const drawing = sheet?.drawings[ 0 ];
 * if ( sheet && drawing ) await removeDrawingFromSheet( ifc, sheet.id, drawing );
 * ```
 */
export async function removeDrawingFromSheet( file: File, sheetId: string, drawingId: string ): Promise<void> {

	return ( await entities() ).removeDrawingFromSheet( file, sheetId, drawingId );

}

/**
 * The marks of the other drawings on a drawing, as Archicad shows them: on a
 * plan, the line of each section and elevation with its heads; the box of
 * each detail; on a section, the level of each storey. Each mark has
 * `data-drawing` with the GlobalId of its drawing. Put it with the
 * annotations in drawingSvg().
 *
 * @param options - `labels`: the text in the head of each drawing, by its GlobalId, such as 1/A01. The default is its name.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { drawAnnotations, drawingSvg, drawLinework, drawMarkers, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const [ plan ] = await listDrawings( ifc );
 * if ( plan ) console.log( await drawingSvg( await drawLinework( ifc, plan.id ), await drawMarkers( ifc, plan.id ) + await drawAnnotations( ifc, plan.id ) ) );
 * ```
 */
export async function drawMarkers( file: File, drawingId: string, options: { labels?: Record<string, string> } = {} ): Promise<string> {

	return ( await svg() ).drawMarkers( file, drawingId, options );

}

/**
 * The schedules of an IFC file: each IfcDocumentInformation of Scope
 * SCHEDULE. Bonsai lists them too.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { listSchedules, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * for ( const schedule of await listSchedules( ifc ) ) console.log( schedule.id, schedule.name, schedule.ifcClass );
 * ```
 */
export async function listSchedules( file: File ): Promise<Schedule[]> {

	return ( await entities() ).listSchedules( file );

}

/**
 * Adds a schedule of the elements of a class. Returns its Identification: S01, S02…
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addSchedule, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * console.log( await addSchedule( ifc, { ifcClass: 'IfcDoor', name: 'Doors', columns: [ 'Name', 'type', 'OverallWidth', 'OverallHeight' ] } ) );
 * ```
 */
export async function addSchedule( file: File, spec: ScheduleSpec ): Promise<string> {

	return ( await entities() ).addSchedule( file, spec );

}

/**
 * Changes the name, the class, the columns or the grouping of a schedule.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addSchedule, editSchedule, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const id = await addSchedule( ifc, { ifcClass: 'IfcWindow' } );
 * await editSchedule( ifc, id, { columns: [ 'Name', 'Pset_WindowCommon.IsExternal' ], group: false } );
 * ```
 */
export async function editSchedule( file: File, id: string, changes: Partial<Omit<Schedule, 'id'>> ): Promise<void> {

	return ( await entities() ).editSchedule( file, id, changes );

}

/**
 * Removes a schedule, and takes it off each sheet.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addSchedule, openIfc, removeSchedule } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * await removeSchedule( ifc, await addSchedule( ifc, { ifcClass: 'IfcDoor' } ) );
 * ```
 */
export async function removeSchedule( file: File, id: string ): Promise<void> {

	return ( await entities() ).removeSchedule( file, id );

}

/**
 * The rows of a schedule, as the model is now. With `group`, the rows with
 * the same values are one, and the first column is the count. Give the
 * table to scheduleSvg().
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addSchedule, openIfc, scheduleTable } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const table = await scheduleTable( ifc, await addSchedule( ifc, { ifcClass: 'IfcDoor' } ) );
 * console.table( table.rows );
 * ```
 */
export async function scheduleTable( file: File, id: string ): Promise<ScheduleTable> {

	return ( await svg() ).scheduleTable( file, id );

}

/**
 * The keys that a schedule column or a label can show for the elements of a
 * class: class, type, storey, the attributes with a value, and the
 * properties and quantities of the elements and their types.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { openIfc, propertyKeys } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * console.log( await propertyKeys( ifc, 'IfcDoor' ) );   // [ 'class', 'type', 'storey', 'Name', …, 'Pset_DoorCommon.FireRating' ]
 * ```
 */
export async function propertyKeys( file: File, ifcClass: string ): Promise<string[]> {

	return ( await svg() ).propertyKeys( file, ifcClass );

}

/**
 * Puts a schedule on a sheet, after its drawings.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addSchedule, addScheduleToSheet, addSheet, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * await addScheduleToSheet( ifc, await addSheet( ifc ), await addSchedule( ifc, { ifcClass: 'IfcDoor' } ) );
 * ```
 */
export async function addScheduleToSheet( file: File, sheetId: string, scheduleId: string ): Promise<void> {

	return ( await entities() ).addScheduleToSheet( file, sheetId, scheduleId );

}

/**
 * Takes a schedule off a sheet.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { listSheets, openIfc, removeScheduleFromSheet } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const [ sheet ] = await listSheets( ifc );
 * const schedule = sheet?.schedules[ 0 ];
 * if ( sheet && schedule ) await removeScheduleFromSheet( ifc, sheet.id, schedule );
 * ```
 */
export async function removeScheduleFromSheet( file: File, sheetId: string, scheduleId: string ): Promise<void> {

	return ( await entities() ).removeScheduleFromSheet( file, sheetId, scheduleId );

}
