// This file was generated with the assistance of an AI coding tool.
//
// Bonsai Web Drawings: the drawings and sheets of an IFC file, in a page
// that works as a PDF reader and editor.
//
//   top bar    open, save, print, export; the page number; the zoom; undo
//              and redo; find; the 3D model
//   tool bar   the tools in groups, as the toolbox of Archicad: select and
//              hand; text, callout and label; the dimensions (linear, chain,
//              angle, level); lines (line, rectangle, pen); fill and cloud;
//              symbols (north arrow, scale bar); views (a section on a line,
//              a detail of a rectangle). A group with a ▾ keeps the tool
//              that was used last
//   left       the book: plans, sections, elevations, details, schedules
//              and sheets, as thumbnails; a new page from a plan height, the
//              3D cut, a side of the model, or the elements of a class
//              (a schedule). Drag a drawing onto a sheet to place it
//   middle     the page on the desk. The lines are semantic SVG: each line
//              has the GlobalId of its element, so a click selects the
//              element in the 3D model too
//   right      the comments (the annotations of the page) and the properties
//              of the selection or of the page: what the page shows, room
//              stamps, the columns of a schedule, the revisions of a sheet
//
// A plan shows the marker of each section, elevation and detail: a
// double-click on it opens its page. A section shows the storey levels.
//
// The drawings, the annotations and the sheets are in the IFC file, as
// Bonsai writes them. Each edit is one undo step. Save writes the IFC file
// with the edits. The places of the drawings on a sheet, the fields of its
// title block and its revisions stay in this page only.
//
//   ?src=<address of an .ifc>   open this model at the start

import * as lib from '@aeco-dev/bonsaiweb';
import {
	PAPERS, addAnnotation, addDrawing, appendTitleblock, listTitleblocks, openIfc, readTitleblock, setSheetTitleblock, sheetTitleblock, addDrawingToSheet, addSchedule, addScheduleToSheet, addSheet, attachUndo, cameraFromSection, clashPointInViewer, createContext,
	createEngine, detailCamera, download, drawAnnotations, drawingStyle, drawingSvg, drawLinework, drawMarkers, editAnnotation, editDrawing, editSchedule, editSheet, exportModel,
	listAnnotations, listDrawings, listSchedules, listSheets, liveFile, loadModel, modelBounds, openLiveFile, opfsViewCache, placeViews, planCamera, propertyKeys, redo,
	removeAnnotation, removeDrawing, removeDrawingFromSheet, removeSchedule, removeScheduleFromSheet, removeSheet, scheduleSvg, scheduleTable, sectionCameraFromLine,
	sectionOfCamera, select, setClipping, sheetSvg, step, subscribe, undo, undoHistory, addImage, addImageToSheet, listImages, listStoreys, removeImage, removeImageFromSheet, setShading,
	snapshot, splitCameras, splitDrawing, fitCamera, mainAngle, drawReference, listSlowShapes,
} from '@aeco-dev/bonsaiweb';
import type { AnnotationKind, AnnotationSpec, Bounds, Drawing, DrawingReference, ReferenceStyle, DrawingAnnotation, DrawingPoint, Linework, MarkerKind, Paper, RenderMode, Revision, Schedule, Sheet, SheetImage, Titleblock, Vec3 } from '@aeco-dev/bonsaiweb';
import { el, icon, isTyping, spreadsheet } from '@aeco-dev/bonsaiweb/gui';

declare global {

	interface Window { bonsai: Record<string, unknown> }

}

// THE WORDS

// the sample: a truss footbridge, with the elements of the truss, the deck and the abutments
const SAMPLE = new URL( '../../files/ifc/footbridge.ifc', import.meta.url ).href;
/** the library of the sheet templates: A0 to A4 */
const TEMPLATES = new URL( '../../files/ifc/sheet-templates.ifc', import.meta.url ).href;
/** CSS pixels in a millimetre: at 100 % a page shows at its printed size */
const MM = 96 / 25.4;
const ZOOMS = [ 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4, 6, 8 ];
const VIEWS: Record<string, string> = { PLAN_VIEW: 'Plan', SECTION_VIEW: 'Section', ELEVATION_VIEW: 'Elevation' };
const SCALES = [ 20, 50, 100, 200, 500 ];
const KIND_NAMES: Record<AnnotationKind, string> = {
	TEXT: 'Text', TEXT_LEADER: 'Callout', DIMENSION: 'Dimension', ANGLE: 'Angle', SECTION_LEVEL: 'Level', FILL_AREA: 'Fill', LINEWORK: 'Line', REVISION_CLOUD: 'Cloud', SYMBOL: 'Symbol',
};
const KIND_ICONS: Record<AnnotationKind, string> = {
	TEXT: 'title', TEXT_LEADER: 'chat_bubble', DIMENSION: 'straighten', ANGLE: 'architecture', SECTION_LEVEL: 'height', FILL_AREA: 'format_color_fill', LINEWORK: 'pen_size_2',
	REVISION_CLOUD: 'cloud', SYMBOL: 'explore',
};
const SYMBOL_NAMES: Record<string, string> = { NORTH: 'North arrow', SCALE_BAR: 'Scale bar' };

type Tool = 'select' | 'hand' | 'text' | 'callout' | 'tag' | 'dimension' | 'chain' | 'angle' | 'level' | 'line' | 'rectangle' | 'pen' | 'fill' | 'cloud' | 'north' | 'scalebar' | 'section' | 'detail';
/** A tool, in its group of the tool bar. A group of more than one tool has a ▾ menu. */
interface ToolSpec { tool: Tool, group: string, icon: string, name: string, key: string, help: string }
const TOOLS: ToolSpec[] = [
	{ tool: 'select', group: 'select', icon: 'arrow_selector_tool', name: 'Select', key: 'v', help: 'Click a line to select its element. Drag a comment to move it. Double-click a text to change it, or a marker to open its page.' },
	{ tool: 'hand', group: 'hand', icon: 'pan_tool', name: 'Hand', key: 'h', help: 'Drag to move the page. Hold Space to use the hand with any tool.' },
	{ tool: 'text', group: 'text', icon: 'title', name: 'Text', key: 't', help: 'Click where the text goes, then type and press Enter.' },
	{ tool: 'callout', group: 'callout', icon: 'chat_bubble', name: 'Callout', key: 'c', help: 'Drag from the point to where the text goes, then type and press Enter.' },
	{ tool: 'tag', group: 'tag', icon: 'sell', name: 'Label', key: 'g', help: 'Click a line of an element. The label shows its name; choose what it shows at the right. It follows the model.' },
	{ tool: 'dimension', group: 'dimension', icon: 'straighten', name: 'Dimension', key: 'd', help: 'Drag from one point to the other. It snaps to corners and middles. Hold Shift for a straight one.' },
	{ tool: 'chain', group: 'dimension', icon: 'linear_scale', name: 'Chain dimension', key: 'j', help: 'Click each point of the chain. Double-click or press Enter to end it. Backspace takes the last point away.' },
	{ tool: 'angle', group: 'dimension', icon: 'architecture', name: 'Angle dimension', key: 'a', help: 'Click a point of the first line, the corner, then a point of the second line.' },
	{ tool: 'level', group: 'dimension', icon: 'height', name: 'Level dimension', key: 'e', help: 'On a section or an elevation, click a point: the mark shows its height above zero.' },
	{ tool: 'line', group: 'line', icon: 'pen_size_2', name: 'Line', key: 'l', help: 'Drag to draw a line. Hold Shift for a straight one.' },
	{ tool: 'rectangle', group: 'line', icon: 'rectangle', name: 'Rectangle', key: 'r', help: 'Drag to draw a rectangle.' },
	{ tool: 'pen', group: 'line', icon: 'draw', name: 'Pen', key: 'p', help: 'Draw by hand.' },
	{ tool: 'fill', group: 'fill', icon: 'format_color_fill', name: 'Fill', key: 'f', help: 'Click each corner of the area. Click the first corner, double-click or press Enter to close it. The fill shows its area.' },
	{ tool: 'cloud', group: 'cloud', icon: 'cloud', name: 'Cloud', key: 'k', help: 'Drag to put a revision cloud round a change.' },
	{ tool: 'north', group: 'symbol', icon: 'explore', name: 'North arrow', key: 'n', help: 'Click where the north arrow goes. It points to the north of the model.' },
	{ tool: 'scalebar', group: 'symbol', icon: 'linear_scale', name: 'Scale bar', key: 'b', help: 'Click where the scale bar goes. It follows the scale of the page.' },
	{ tool: 'section', group: 'view', icon: 'splitscreen_left', name: 'Section', key: 's', help: 'On a plan, drag a line across the model: a new section looks to the left of it. Its marker opens it.' },
	{ tool: 'detail', group: 'view', icon: 'crop_free', name: 'Detail', key: 'x', help: 'Drag a rectangle round a part of the page: a new detail at 1:20 shows it. Its marker opens it.' },
];
/** the tools that take clicks, one point after the other */
const CLICK_TOOLS: Tool[] = [ 'chain', 'angle', 'fill' ];
/** the tools that snap to the corners and middles of the lines */
const SNAP_TOOLS: Tool[] = [ 'dimension', 'chain', 'angle', 'fill', 'level', 'section' ];
/** the classes that a new schedule offers first */
const SCHEDULE_CLASSES = [ 'IfcDoor', 'IfcWindow', 'IfcSpace', 'IfcWall', 'IfcSlab', 'IfcColumn', 'IfcBeam', 'IfcStair', 'IfcRoof', 'IfcFurniture', 'IfcCovering', 'IfcRailing' ];
const COLUMN_NAMES: Record<string, string> = { class: 'Class', type: 'Type', storey: 'Storey' };
const columnName = ( key: string ): string => COLUMN_NAMES[ key ] ?? key.split( '.' ).at( - 1 )!.replace( /([a-z])([A-Z])/g, '$1 $2' );

const ELEVATIONS: Record<string, { name: string, normal: Vec3 }> = {
	north: { name: 'North elevation', normal: [ 0, 1, 0 ] },
	south: { name: 'South elevation', normal: [ 0, - 1, 0 ] },
	east: { name: 'East elevation', normal: [ 1, 0, 0 ] },
	west: { name: 'West elevation', normal: [ - 1, 0, 0 ] },
};

// THE CONTEXT

const viewer = el( 'div', { class: 'Viewer' } );
const engine = await createEngine( viewer, { viewCache: opfsViewCache() } );
const context = createContext( engine );
attachUndo( context );

/** A page: a drawing, a schedule, a 3D view (a picture) or a sheet. */
interface Page { kind: 'drawing' | 'schedule' | 'image' | 'sheet', id: string, name: string }

const state = {
	modelId: null as string | null,
	drawings: [] as Drawing[],
	sheets: [] as Sheet[],
	schedules: [] as Schedule[],
	images: [] as SheetImage[],
	/** the name of the IFC file: its pictures are in a folder of that name in the storage of the browser */
	modelName: '',
	annotations: [] as DrawingAnnotation[],
	page: null as Page | null,
	tool: 'select' as Tool,
	/** the tool that each group of the tool bar shows */
	choice: Object.fromEntries( TOOLS.map( ( spec ) => [ spec.group, spec.tool ] ).reverse() ) as Record<string, Tool>,
	/** the GlobalId of the element or the comment that is selected */
	selected: null as string | null,
	zoom: 1,
	/** the page fits the desk, also when the window changes: until the user zooms */
	fit: true,
	model3d: false,
	busy: '',
	find: '',
	/** the linework of each drawing; stale when the model changed */
	linework: new Map<string, Linework>(),
	stale: new Set<string>(),
	auto: true,
	exact: false,
	/** the last SVG of each page, for its thumbnail */
	thumbs: new Map<string, string>(),
	/** the places of the drawings on each sheet, its paper and its title block */
	layouts: new Map<string, Map<string, { x: number, y: number }>>(),
	papers: new Map<string, string>(),
	/** the title block template of each sheet that has one: the IFC file keeps it */
	templates: new Map<string, Titleblock>(),
	/** the templates of the library, when it is read */
	library: [] as Titleblock[],
	titles: new Map<string, { project: string, drawnBy: string, date: string }>(),
	revisions: new Map<string, Revision[]>(),
	/** the plans that show no room stamps */
	noRooms: new Set<string>(),
	bounds: null as Bounds | null,
	/** the other models: shown under or over the drawings, as each drawing chooses */
	references: [] as Array<{ name: string, file: Parameters<typeof drawReference>[ 2 ] }>,
	/** the lines of each other model in each drawing: drawing id → model name → lines */
	refLinework: new Map<string, Map<string, Linework>>(),
	/** draw the elements with slow shapes (IfcAdvancedBrep): off for a model with many of them */
	slow: true,
	slowCount: 0,
};

const file = (): ReturnType<typeof liveFile> => ( state.modelId ? liveFile( context, state.modelId ) : null );
/** The groups of the book, as the View Map of Archicad. */
const GROUPS: Array<{ key: string, name: string }> = [
	{ key: 'PLAN_VIEW', name: 'Plans' }, { key: 'SECTION_VIEW', name: 'Sections' }, { key: 'ELEVATION_VIEW', name: 'Elevations' }, { key: 'DETAIL', name: 'Details' },
	{ key: 'SCHEDULE', name: 'Schedules' }, { key: 'IMAGE', name: '3D views' }, { key: 'SHEET', name: 'Sheets' },
];

/** A detail: a drawing at a larger scale, in the box of a larger drawing on the same plane. */
function isDetail( item: Drawing ): boolean {

	const near = ( a: Drawing ): boolean => {

		const d = [ 0, 1, 2 ].map( ( i ) => item.camera.origin[ i ]! - a.camera.origin[ i ]! ) as Vec3;
		return Math.abs( dot( d, a.camera.zAxis ) ) < 0.5;

	};

	return state.drawings.some( ( other ) => other !== item && item.scale < other.scale && dot( other.camera.zAxis, item.camera.zAxis ) > 0.99 && other.camera.width > item.camera.width && other.camera.height > item.camera.height && near( other ) );

}

const groupOfPage = ( page: Page ): string => {

	if ( page.kind !== 'drawing' ) return page.kind.toUpperCase();
	const item = state.drawings.find( ( d ) => d.id === page.id );
	return ! item ? 'PLAN_VIEW' : isDetail( item ) ? 'DETAIL' : item.targetView;

};

const pages = (): Page[] => {

	const all = [
		...state.drawings.map( ( item ): Page => ( { kind: 'drawing', id: item.id, name: item.name } ) ),
		...state.schedules.map( ( item ): Page => ( { kind: 'schedule', id: item.id, name: item.name } ) ),
		...state.images.map( ( item ): Page => ( { kind: 'image', id: item.id, name: item.name } ) ),
		...state.sheets.map( ( item ): Page => ( { kind: 'sheet', id: item.id, name: `${ item.id } ${ item.name }` } ) ),
	];
	const order = GROUPS.map( ( group ) => group.key );
	return all.map( ( page, i ) => ( { page, i, group: order.indexOf( groupOfPage( page ) ) } ) ).sort( ( a, b ) => a.group - b.group || a.i - b.i ).map( ( item ) => item.page );

};

/** The reference of a drawing or a schedule, as Archicad numbers it: its place on its sheet, such as 2/A01; or null. */
function referenceOf( id: string ): string | null {

	for ( const item of state.sheets ) {

		const at = viewsOf( item ).indexOf( id );
		if ( at >= 0 ) return `${ at + 1 }/${ item.id }`;

	}

	return null;

}

/** The label in the marker of each drawing: its reference, or its number in the book. */
const markerLabels = (): Record<string, string> => Object.fromEntries( state.drawings.map( ( item, i ) => [ item.id, referenceOf( item.id ) ?? String( i + 1 ) ] ) );
const pageKey = ( page: Page | null ): string => ( page ? `${ page.kind }:${ page.id }` : '' );
const drawing = (): Drawing | null => ( state.page?.kind === 'drawing' ? state.drawings.find( ( item ) => item.id === state.page!.id ) ?? null : null );
const sheet = (): Sheet | null => ( state.page?.kind === 'sheet' ? state.sheets.find( ( item ) => item.id === state.page!.id ) ?? null : null );
const schedule = (): Schedule | null => ( state.page?.kind === 'schedule' ? state.schedules.find( ( item ) => item.id === state.page!.id ) ?? null : null );
const image = (): SheetImage | null => ( state.page?.kind === 'image' ? state.images.find( ( item ) => item.id === state.page!.id ) ?? null : null );
const paperOf = ( id: string ): Paper => state.templates.get( id )?.paper ?? PAPERS.find( ( item ) => item.name === ( state.papers.get( id ) ?? 'A3' ) )!;

/** The library of the sheet templates, read once. */
let libraryFile: Promise<NonNullable<ReturnType<typeof liveFile>>> | null = null;
function templateLibrary(): Promise<NonNullable<ReturnType<typeof liveFile>>> {

	libraryFile ??= fetch( TEMPLATES ).then( async ( response ) => {

		if ( ! response.ok ) throw new Error( `The sheet templates did not load (${ response.status }).` );
		const library = await openIfc( new Uint8Array( await response.arrayBuffer() ), 'sheet-templates.ifc' ) as unknown as NonNullable<ReturnType<typeof liveFile>>;
		state.library = await listTitleblocks( library );
		return library;

	} );
	libraryFile.catch( () => ( libraryFile = null ) );
	return libraryFile;

}

const titleOf = ( id: string ): { project: string, drawnBy: string, date: string } => {

	if ( ! state.titles.has( id ) ) state.titles.set( id, { project: String( file()?.byType( 'IfcProject' )[ 0 ]?.get( 'Name' ) ?? '' ), drawnBy: '', date: new Date().toISOString().slice( 0, 10 ) } );
	return state.titles.get( id )!;

};

async function busy<T>( note: string, work: () => Promise<T> ): Promise<T | undefined> {

	state.busy = note;
	paintChrome();
	try {

		return await work();

	} catch ( error ) {

		console.error( error );
		toast( ( error as Error ).message );
		return undefined;

	} finally {

		state.busy = '';
		paintChrome();

	}

}

const toastBox = el( 'div', { class: 'Toast', hidden: true, role: 'status' } );
let toastTimer = 0;
function toast( message: string ): void {

	toastBox.textContent = message;
	toastBox.hidden = false;
	clearTimeout( toastTimer );
	toastTimer = window.setTimeout( () => {

		toastBox.hidden = true;

	}, 4000 );

}

// READ AND EDIT

/** Reads the drawings, the sheets and the comments of the live file again: after an open, an edit, an undo. */
async function reread(): Promise<void> {

	const current = file();
	state.drawings = current ? await listDrawings( current ) : [];
	state.sheets = current ? await listSheets( current ) : [];
	state.schedules = current ? await listSchedules( current ) : [];
	state.images = current ? await listImages( current ) : [];
	for ( const item of state.images ) await imageUrl( item.location );
	state.templates.clear();
	for ( const sheet of state.sheets ) {

		const id = current ? await sheetTitleblock( current, sheet.id ) : null;
		if ( current && id ) state.templates.set( sheet.id, await readTitleblock( current, id ) );

	}

	const all = pages();
	state.page = all.find( ( item ) => pageKey( item ) === pageKey( state.page ) ) ?? all[ 0 ] ?? null;
	const shown = drawing();
	state.annotations = current && shown ? await listAnnotations( current, shown.id ) : [];
	if ( state.selected && ! state.annotations.some( ( a ) => a.id === state.selected ) && ! elementExists( state.selected ) ) state.selected = null;
	await paintPage();
	paintChrome();

}

/** An edit that changes no element (a comment, a sheet, a name): the linework stays. */
let keepLinework = false;

/** One edit of the live file: one undo step. */
async function edit( label: string, change: ( file: NonNullable<ReturnType<typeof liveFile>> ) => Promise<unknown>, keep = false ): Promise<void> {

	const current = file();
	if ( ! current ) return;
	keepLinework = keep;
	try {

		await step( context, label, () => change( current ) );

	} catch ( error ) {

		toast( ( error as Error ).message );

	}

}

async function open( files: Array<globalThis.File | string> ): Promise<void> {

	// the first file is the model of the drawings; the others are other models, to show under them
	const [ first, ...others ] = files;
	if ( ! first ) return;
	for ( const item of [ first ] ) {

		await busy( `Opening ${ typeof item === 'string' ? decodeURIComponent( item.split( '/' ).pop() ?? '' ) : item.name }…`, async () => {

			const { modelIds } = await loadModel( context, item );
			state.modelName = ( typeof item === 'string' ? decodeURIComponent( item.split( '/' ).pop() ?? '' ) : item.name ).replace( /\.ifc$/i, '' ) || 'model';
			for ( const id of modelIds ) await openLiveFile( context, id );
			state.modelId = modelIds.at( - 1 ) ?? state.modelId;

		} );

	}

	const current = file();
	state.bounds = current ? await modelBounds( current ) : null;
	state.slowCount = current ? ( await listSlowShapes( current ) ).length : 0;
	state.slow = state.slowCount <= 50;
	if ( ! state.slow ) toast( `${ state.slowCount } elements have slow shapes (curved fittings). The drawings leave them out; draw them with Slow shapes at the right.` );
	state.linework.clear();
	state.refLinework.clear();
	state.thumbs.clear();
	await reread();
	if ( others.length ) await addReferences( others, false );
	// a model with no drawing starts with a plan of its lowest storey; a model with no storey (a bridge) with the elevation of its long side
	if ( current && ! state.drawings.length && state.bounds ) {

		const bounds = state.bounds;
		const storey = ( await listStoreys( current ) ).find( ( item ) => item.elevation >= bounds.min[ 2 ] - 0.1 && item.elevation < bounds.max[ 2 ] );
		if ( storey ) await newDrawing( `${ storey.name } plan`, planCamera( { min: [ bounds.min[ 0 ], bounds.min[ 1 ], Math.max( bounds.min[ 2 ], storey.elevation - 0.5 ) ], max: bounds.max }, storey.elevation + 1.2 ), 'PLAN_VIEW' );
		else await newElevation( bounds.max[ 0 ] - bounds.min[ 0 ] >= bounds.max[ 1 ] - bounds.min[ 1 ] ? 'south' : 'west' );

	} else fitPage();

}

/** The name of a file or of an address, without its folder. */
const nameOf = ( item: globalThis.File | string ): string => typeof item === 'string' ? decodeURIComponent( item.split( '/' ).pop() ?? '' ) : item.name;

/**
 * Adds other models of the same site, such as the structure: the 3D view shows them,
 * and each drawing can show them under or over its lines. The two models must share
 * their georeferencing. The drawing on the page shows a new model at once.
 */
async function addReferences( files: Array<globalThis.File | string>, show = true ): Promise<void> {

	const added: string[] = [];
	for ( const item of files ) {

		const name = nameOf( item );
		if ( state.references.some( ( ref ) => ref.name === name ) ) continue;
		await busy( `Opening ${ name }…`, async () => {

			const bytes = new Uint8Array( typeof item === 'string' ? await ( await fetch( item ) ).arrayBuffer() : await item.arrayBuffer() );
			state.references.push( { name, file: await openIfc( bytes, name ) as Parameters<typeof drawReference>[ 2 ] } );
			// in the 3D view too, for the snapshots
			await loadModel( context, typeof item === 'string' ? item : new globalThis.File( [ bytes ], name ) ).catch( () => undefined );
			const count = ( await listSlowShapes( state.references.at( - 1 )!.file ) ).length;
			state.slowCount += count;
			if ( state.slowCount > 50 && state.slow ) {

				state.slow = false;
				toast( `${ name } has ${ count } elements with slow shapes (curved fittings). The drawings leave them out; draw them with Slow shapes at the right.` );

			}

			added.push( name );

		} );

	}

	const shown = drawing();
	if ( show && shown && added.length ) await setReferences( shown, [ ...shown.references.filter( ( ref ) => ! added.includes( ref.model ) ), ...added.map( ( model ): DrawingReference => ( { model, style: 'LINES', over: false, visible: true } ) ) ] );
	else paintSide();

}

/** Changes the other models that a drawing shows: one undo step, the IFC file keeps it. */
async function setReferences( item: Drawing, references: DrawingReference[] ): Promise<void> {

	await edit( 'Other models', ( f ) => editDrawing( f, item.id, { references } ), true );

}

/** The other models of a drawing: shown or not, in which style, under or over its lines. */
function referenceChoices( item: Drawing ): HTMLElement[] {

	const names = [ ...new Set( [ ...state.references.map( ( ref ) => ref.name ), ...item.references.map( ( ref ) => ref.model ) ] ) ];
	const rows = names.map( ( model ) => {

		const own = item.references.find( ( ref ) => ref.model === model ) ?? { model, style: 'LINES' as ReferenceStyle, over: false, visible: false };
		const change = ( changes: Partial<DrawingReference> ): void => void setReferences( item, [ ...item.references.filter( ( ref ) => ref.model !== model ), { ...own, ...changes } ] );
		const loaded = state.references.some( ( ref ) => ref.name === model );
		return el( 'div', { class: 'RefModel' },
			toggle( model, own.visible && loaded, ( on ) => change( { visible: on } ) ),
			...( loaded ? [ el( 'div', { class: 'Pair' },
				choice( { LINES: 'Grey lines', FILLED: 'Grey, filled cuts', HALFTONE: 'Halftone' }, own.style, ( value ) => change( { style: value as ReferenceStyle, visible: true } ) ),
				choice( { under: 'Under the drawing', over: 'Over the drawing' }, own.over ? 'over' : 'under', ( value ) => change( { over: value === 'over', visible: true } ) ),
			) ] : [ el( 'p', { class: 'Muted Small' }, 'Not open now. Add it with Other models, at the top.' ) ] ),
		);

	} );
	return [
		...( rows.length ? rows : [ el( 'p', { class: 'Muted Small' }, 'Show another model of the same site under this drawing, such as the structure under the services.' ) ] ),
		el( 'div', { class: 'Row' }, iconTool( 'layers', 'Add other models of the same site', () => referenceInput.click(), 'Add a model' ) ),
	];

}

const referenceInput = el( 'input', { type: 'file', accept: '.ifc', multiple: true, hidden: true } );
referenceInput.addEventListener( 'change', () => {

	const files = [ ...referenceInput.files ?? [] ];
	referenceInput.value = '';
	void addReferences( files );

} );

async function save(): Promise<void> {

	if ( ! state.modelId ) return;
	const id = state.modelId;
	const written = await busy( 'Saving…', () => exportModel( context, id, 'ifc' ) );
	if ( written ) download( written, written.name );

}

// THE 3D MODEL: the viewer draws the world moved (and maybe turned) about its origin

/** The map from world metres to viewer coordinates: p → R p + t. */
function viewerMap(): { r: Vec3[], t: Vec3 } | null {

	const t = clashPointInViewer( context, [ 0, 0, 0 ] );
	if ( ! t ) return null;
	const r = ( [[ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ]] as Vec3[] ).map( ( axis ) => {

		const p = clashPointInViewer( context, axis )!;
		return [ p[ 0 ] - t[ 0 ], p[ 1 ] - t[ 1 ], p[ 2 ] - t[ 2 ] ] as Vec3;

	} );
	return { r, t };

}

const dot = ( a: Vec3, b: Vec3 ): number => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const sub3 = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];
const cross3 = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];

/** The section plane of the 3D view, in world metres. */
function sectionPlane(): { normal: Vec3, offset: number } | null {

	const planes = engine.viewer?.getSectionPlanes() as Array<{ normal: ArrayLike<number>, offset: number }> | undefined;
	const plane = planes?.[ 0 ];
	const map = viewerMap();
	if ( ! plane || ! map ) return null;
	const n: Vec3 = [ plane.normal[ 0 ]!, plane.normal[ 1 ]!, plane.normal[ 2 ]! ];
	// n·(R p + t) + d = (Rᵀ n)·p + (n·t + d)
	return { normal: map.r.map( ( column ) => dot( column, n ) ) as Vec3, offset: dot( n, map.t ) + plane.offset };

}

/** Shows the cut of a drawing in the 3D model. */
function showCut( item: Drawing ): void {

	const map = viewerMap();
	if ( ! map ) return;
	const world = sectionOfCamera( item.camera );
	const normal = [ 0, 1, 2 ].map( ( i ) => map.r[ 0 ]![ i ]! * world.normal[ 0 ] + map.r[ 1 ]![ i ]! * world.normal[ 1 ] + map.r[ 2 ]![ i ]! * world.normal[ 2 ] ) as Vec3;
	setClipping( context, { enabled: true, planes: [ { normal, offset: world.offset - dot( normal, map.t ) } ] } );
	setModel3d( true );

}

function setModel3d( on: boolean ): void {

	state.model3d = on;
	paintChrome();

}

// NEW PAGES

async function newDrawing( name: string, camera: Drawing[ 'camera' ], targetView?: Drawing[ 'targetView' ] ): Promise<void> {

	let id = '';
	await edit( `New page: ${ name }`, async ( current ) => {

		id = await addDrawing( current, { name, camera, targetView } );

	} );
	if ( id ) await goTo( { kind: 'drawing', id, name } );

}

async function newPlan( height: number ): Promise<void> {

	const bounds = state.bounds;
	if ( ! bounds ) return;
	await newDrawing( `Plan at ${ height.toFixed( 2 ) } m`, planCamera( bounds, bounds.min[ 2 ] + height ), 'PLAN_VIEW' );

}

/** A plan of each storey, cut `height` above its floor. Each plan sees down to 0.5 m under its floor. */
async function newStoreyPlans( height: number ): Promise<void> {

	const current = file(), bounds = state.bounds;
	if ( ! current || ! bounds ) return;
	const storeys = await listStoreys( current );
	if ( ! storeys.length ) {

		toast( 'The model has no storeys.' );
		return;

	}

	let first = '';
	await edit( `New plans of ${ storeys.length } storeys`, async ( f ) => {

		for ( const storey of storeys ) {

			const below: Bounds = { min: [ bounds.min[ 0 ], bounds.min[ 1 ], Math.max( bounds.min[ 2 ], storey.elevation - 0.5 ) ], max: bounds.max };
			const id = await addDrawing( f, { name: storey.name, camera: planCamera( below, storey.elevation + height ), targetView: 'PLAN_VIEW' } );
			first ||= id;

		}

	} );
	if ( first ) await goTo( { kind: 'drawing', id: first, name: '' } );

}

/** A plan of each space at 1:50, cut `height` above its floor, with the walls round it. */
async function newSpacePlans( height: number ): Promise<void> {

	const current = file();
	if ( ! current ) return;
	const spaces = current.byType( 'IfcSpace' );
	const plans = await busy( `Measuring ${ spaces.length } spaces…`, async () => {

		const found: Array<{ name: string, camera: Drawing[ 'camera' ] }> = [];
		for ( const space of spaces ) {

			const box = await modelBounds( current, [ String( space.get( 'GlobalId' ) ) ] );
			const name = [ space.get( 'Name' ), space.get( 'LongName' ) ].filter( ( part ) => typeof part === 'string' && part ).join( ' ' ) || 'Space';
			if ( box ) found.push( { name, camera: planCamera( box, box.min[ 2 ] + height, 0.6 ) } );

		}

		return found;

	} );
	if ( ! plans?.length ) {

		toast( 'The spaces of the model have no shapes.' );
		return;

	}

	let first = '';
	await edit( `New plans of ${ plans.length } spaces`, async ( f ) => {

		for ( const plan of plans ) {

			const id = await addDrawing( f, { name: plan.name, camera: plan.camera, targetView: 'PLAN_VIEW', scale: 50 } );
			first ||= id;

		}

	} );
	if ( first ) await goTo( { kind: 'drawing', id: first, name: '' } );

}

async function newSection(): Promise<void> {

	const bounds = state.bounds, plane = sectionPlane();
	if ( ! bounds ) return;
	if ( ! plane ) {

		setModel3d( true );
		setClipping( context, { enabled: true } );
		toast( 'Click a face in the 3D model to cut it there. Then choose Section from the 3D cut again.' );
		return;

	}

	const camera = cameraFromSection( plane, bounds );
	await newDrawing( Math.abs( camera.zAxis[ 2 ] ) > 0.99 ? 'Plan' : 'Section', camera );

}

async function newElevation( side: string ): Promise<void> {

	const bounds = state.bounds, spec = ELEVATIONS[ side ];
	if ( ! bounds || ! spec ) return;
	// the plane is 0.5 m out of the model: the camera sees all of it, and cuts nothing
	const far = Math.max( ...[ bounds.min, bounds.max ].map( ( p ) => dot( spec.normal, p ) ) ) + 0.5;
	await newDrawing( spec.name, cameraFromSection( { normal: spec.normal, offset: - far }, bounds ), 'ELEVATION_VIEW' );

}

/** The next free name of a kind: Section A, Section B… or Detail 1, Detail 2… */
function nextName( base: string, letters: boolean ): string {

	const used = new Set( state.drawings.map( ( item ) => item.name ) );
	for ( let i = 0; ; i ++ ) {

		const name = `${ base } ${ letters ? String.fromCharCode( 65 + ( i % 26 ) ) + ( i >= 26 ? Math.floor( i / 26 ) : '' ) : i + 1 }`;
		if ( ! used.has( name ) ) return name;

	}

}

/** A section on a line of the plan that shows: its marker stays on the plan. */
async function newSectionOnLine( plan: Drawing, a: DrawingPoint, b: DrawingPoint ): Promise<void> {

	const bounds = state.bounds;
	if ( ! bounds ) return;
	const name = nextName( 'Section', true );
	await edit( `New section: ${ name }`, ( current ) => addDrawing( current, { name, camera: sectionCameraFromLine( plan.camera, a, b, bounds ), targetView: 'SECTION_VIEW', scale: plan.scale } ), true );
	toast( `${ name } is in the book. Double-click its marker to open it.` );

}

/** A detail of a rectangle of the drawing that shows, at 1:20. */
async function newDetail( item: Drawing, a: DrawingPoint, b: DrawingPoint ): Promise<void> {

	const name = nextName( 'Detail', false );
	await edit( `New detail: ${ name }`, ( current ) => addDrawing( current, { name, camera: detailCamera( item.camera, a, b ), targetView: item.targetView, scale: Math.min( 20, item.scale ) } ), true );
	toast( `${ name } is in the book. Double-click its marker to open it.` );

}

/** A schedule of the elements of a class. */
async function newSchedule( ifcClass: string ): Promise<void> {

	let id = '';
	const name = `${ ifcClass.replace( /^Ifc/, '' ) } schedule`;
	const columns = ifcClass === 'IfcSpace' ? [ 'Name', 'LongName', 'storey' ] : ifcClass === 'IfcDoor' || ifcClass === 'IfcWindow' ? [ 'type', 'OverallWidth', 'OverallHeight', 'storey' ] : [ 'type', 'storey' ];
	await edit( `New page: ${ name }`, async ( current ) => {

		id = await addSchedule( current, { ifcClass, name, columns } );

	}, true );
	if ( id ) await goTo( { kind: 'schedule', id, name } );

}

async function newSheet(): Promise<void> {

	let id = '';
	const shown = drawing(), shownSchedule = schedule(), shownImage = image();
	await edit( 'New sheet', async ( current ) => {

		id = await addSheet( current, { name: 'Sheet' } );
		if ( shown ) await addDrawingToSheet( current, id, shown.id );
		if ( shownSchedule ) await addScheduleToSheet( current, id, shownSchedule.id );
		if ( shownImage ) await addImageToSheet( current, id, shownImage.id );

	}, true );
	if ( id ) await goTo( { kind: 'sheet', id, name: id } );

}

// THE PAGE

const page = el( 'div', { class: 'Page' } );
const desk = el( 'div', { class: 'Desk' }, page );

/** The linework of a drawing: made when it is not there, or is stale and auto update is on. */
async function lineworkOf( item: Drawing, force = false, quiet = false ): Promise<Linework | null> {

	const current = file();
	if ( ! current ) return null;
	const have = state.linework.get( item.id );
	if ( have && ! force && ! ( state.auto && state.stale.has( item.id ) ) ) return have;
	const rooms = item.targetView === 'PLAN_VIEW' && ! state.noRooms.has( item.id );
	const work = (): Promise<Linework> => drawLinework( current, item.id, { exact: state.exact, rooms, slowShapes: state.slow } );
	const made = quiet ? await work().catch( () => undefined ) : await busy( `Drawing ${ item.name }…`, work );
	if ( made ) {

		state.linework.set( item.id, made );
		state.stale.delete( item.id );
		// the other models follow the camera of the drawing
		state.refLinework.delete( item.id );

	}

	return made ?? have ?? null;

}

/** The SVG document of a drawing, with the markers of the other drawings and its comments as they are now. */
async function svgOf( item: Drawing, quiet = false ): Promise<string> {

	const current = file();
	const linework = await lineworkOf( item, false, quiet );
	if ( ! current || ! linework ) return '';
	const under: string[] = [], over: string[] = [];
	for ( const choice of item.references ) {

		const lines = choice.visible ? await referenceOf3( item, choice.model, quiet ) : null;
		if ( lines ) ( choice.over ? over : under ).push( lines.svg.replace( /^<g class="reference \w+"/, `<g class="reference ${ choice.style }"` ) );

	}

	return await drawingSvg( { ...linework, svg: [ ...under, linework.svg, ...over ].join( '\n' ) }, `${ await drawMarkers( current, item.id, { labels: markerLabels() } ) }\n${ await drawAnnotations( current, item.id ) }` );

}

/** The lines of another model in a drawing: made once for each camera of the drawing. */
async function referenceOf3( item: Drawing, model: string, quiet: boolean ): Promise<Linework | null> {

	const current = file(), other = state.references.find( ( ref ) => ref.name === model );
	if ( ! current || ! other ) return null;
	const have = state.refLinework.get( item.id )?.get( model );
	if ( have ) return have;
	const work = (): Promise<Linework> => drawReference( current, item.id, other.file, { name: model, slowShapes: state.slow, exact: state.exact } );
	const made = quiet ? await work().catch( () => undefined ) : await busy( `Drawing ${ model } in ${ item.name }…`, work );
	if ( ! made ) return null;
	if ( ! state.refLinework.has( item.id ) ) state.refLinework.set( item.id, new Map() );
	state.refLinework.get( item.id )!.set( model, made );
	return made;

}

/** The SVG document of a schedule, with its rows as the model is now. */
async function scheduleDocument( item: Schedule ): Promise<string> {

	const current = file();
	return current ? scheduleSvg( await scheduleTable( current, item.id ) ) : '';

}

/** The drawings, the schedules and the pictures of a sheet, in their order. */
function viewsOf( item: Sheet ): string[] {

	return [ ...item.drawings, ...item.schedules, ...item.images ];

}

// THE PICTURES: the storage of the browser keeps each file at its Location, in a folder for the model

/** Where the files are written: the storage of the browser while the page is open, a folder when the user exports. */
let exporting = false;
const imageUrls = new Map<string, string>();

async function modelFolder( path: string[], create: boolean ): Promise<FileSystemDirectoryHandle> {

	let folder = await ( await navigator.storage.getDirectory() ).getDirectoryHandle( 'bonsai-drawings', { create: true } );
	for ( const part of [ state.modelName || 'model', ...path ] ) folder = await folder.getDirectoryHandle( part, { create } );
	return folder;

}

/** Keeps the file of a picture at its Location. */
async function storeImage( location: string, blob: Blob ): Promise<void> {

	const parts = location.split( '/' );
	const handle = await ( await modelFolder( parts.slice( 0, - 1 ), true ) ).getFileHandle( parts.at( - 1 )!, { create: true } );
	const writable = await handle.createWritable();
	await writable.write( blob );
	await writable.close();
	const before = imageUrls.get( location );
	if ( before ) URL.revokeObjectURL( before );
	imageUrls.set( location, URL.createObjectURL( blob ) );

}

/** The file of a picture, from the storage of the browser; or null when it is not there. */
async function imageBlob( location: string ): Promise<Blob | null> {

	try {

		const parts = location.split( '/' );
		return await ( await ( await modelFolder( parts.slice( 0, - 1 ), false ) ).getFileHandle( parts.at( - 1 )! ) ).getFile();

	} catch {

		return null;

	}

}

async function imageUrl( location: string ): Promise<string | null> {

	if ( ! imageUrls.has( location ) ) {

		const blob = await imageBlob( location );
		if ( blob ) imageUrls.set( location, URL.createObjectURL( blob ) );

	}

	return imageUrls.get( location ) ?? null;

}

/**
 * The SVG of a picture at its size on the paper. On the page it shows the file from the storage of
 * the browser; in an export, the path of the file from the folder of the sheets, as Bonsai writes it.
 */
function imageDocument( item: SheetImage ): string {

	const href = exporting ? `../${ item.location }` : imageUrls.get( item.location ) ?? item.location;
	const quote = ( text: string ): string => text.replace( /&/g, '&amp;' ).replace( /"/g, '&quot;' ).replace( /</g, '&lt;' );
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${ item.width }mm" height="${ item.height }mm" viewBox="0 0 ${ item.width } ${ item.height }"><g class="picture"><rect width="${ item.width }" height="${ item.height }" fill="#fff"/><image href="${ quote( href ) }" width="${ item.width }" height="${ item.height }" preserveAspectRatio="xMidYMid meet"/></g></svg>`;

}

const RENDER_MODES: Record<RenderMode, string> = { shaded: 'Shaded', shadedEdges: 'Shaded with edges', technical: 'Technical', clay: 'Clay', xray: 'X-ray' };
const renderMode = (): RenderMode => ( ( context as unknown as { render?: { mode?: RenderMode } } ).render?.mode ?? 'shaded' );

/** A 3D view: a snapshot of the 3D model as it shows, in its render mode, as a page that goes on sheets. */
async function newSnapshot(): Promise<void> {

	if ( ! state.model3d ) {

		setModel3d( true );
		toast( 'Turn the model to the view you want and choose its look, then click Snapshot above the 3D model.' );
		return;

	}

	// the picture keeps the shape of the 3D view, at most 160 × 110 mm on the paper
	const box = viewer.getBoundingClientRect();
	const ratio = box.height / Math.max( 1, box.width );
	const width = Math.round( Math.min( 160, 110 / ratio ) ), height = Math.round( width * ratio );
	const blob = await busy( 'Taking the snapshot…', () => snapshot( context, { scale: 2, transparent: false, background: '#ffffff', type: 'image/png' } ) );
	if ( ! blob ) return;
	const used = new Set( state.images.map( ( item ) => item.name ) );
	let n = 1;
	while ( used.has( `3D view ${ n }` ) ) n ++;
	const name = `3D view ${ n }`;
	let id = '';
	await edit( `New 3D view: ${ name }`, async ( current ) => {

		id = await addImage( current, { name, width, height } );
		const location = ( await listImages( current ) ).find( ( item ) => item.id === id )!.location;
		await storeImage( location, blob );

	}, true );
	if ( id ) await goTo( { kind: 'image', id, name } );

}

/** A CSV of the rows of a schedule. */
async function scheduleCsv( item: Schedule ): Promise<string> {

	const current = file();
	if ( ! current ) return '';
	const table = await scheduleTable( current, item.id );
	const cell = ( text: string ): string => ( /[",\n]/.test( text ) ? `"${ text.replace( /"/g, '""' ) }"` : text );
	return [ table.columns, ...table.rows ].map( ( row ) => row.map( cell ).join( ',' ) ).join( '\n' );

}

/**
 * Writes the model and its documents to a folder, as Bonsai lays them out: the IFC file, then
 * drawings/, layouts/ (the sheets), schedules/ and references/ (the pictures), at the paths that the
 * IFC file keeps. A sheet shows its pictures by their path from layouts/.
 */
async function exportFolder(): Promise<void> {

	const pick = ( window as unknown as { showDirectoryPicker?: ( options: { mode: string } ) => Promise<FileSystemDirectoryHandle> } ).showDirectoryPicker;
	if ( ! pick || ! state.modelId ) {

		toast( 'This browser cannot write a folder. Use Edge or Chrome, or save the pages one by one.' );
		return;

	}

	let root: FileSystemDirectoryHandle;
	try {

		root = await pick( { mode: 'readwrite' } );

	} catch {

		return;

	}

	const write = async ( path: string, data: Blob | string ): Promise<void> => {

		const parts = path.split( '/' );
		let folder = root;
		for ( const part of parts.slice( 0, - 1 ) ) folder = await folder.getDirectoryHandle( part, { create: true } );
		const writable = await ( await folder.getFileHandle( parts.at( - 1 )!, { create: true } ) ).createWritable();
		await writable.write( data );
		await writable.close();

	};

	const id = state.modelId;
	const count = await busy( 'Writing the folder…', async () => {

		let written = 0;
		await write( `${ state.modelName || 'model' }.ifc`, await exportModel( context, id, 'ifc' ) );
		for ( const item of state.drawings ) {

			if ( ! item.location ) continue;
			await write( item.location, await svgOf( item ) );
			written ++;

		}

		for ( const item of state.schedules ) {

			// the path that the IFC file keeps: schedules/<name>.csv, with the letters that Bonsai keeps in a file name
			await write( `schedules/${ [ ...item.name ].filter( ( c ) => /[\p{L}\p{N}._\- ]/u.test( c ) ).join( '' ) }.csv`, await scheduleCsv( item ) );
			written ++;

		}

		for ( const item of state.images ) {

			const blob = await imageBlob( item.location );
			if ( ! blob ) continue;
			await write( item.location, blob );
			written ++;

		}

		exporting = true;
		try {

			for ( const item of state.sheets ) {

				await write( item.layout ?? `layouts/${ item.id }.svg`, await sheetDocument( item ) );
				written ++;

			}

		} finally {

			exporting = false;

		}

		return written;

	} );
	if ( count !== undefined ) toast( `The IFC file and ${ count } documents are in the folder ${ root.name }.` );

}

/** The places of the drawings on a sheet: those that the user dragged, and a row for the others. */
function layoutOf( item: Sheet, svgs: Map<string, string> ): Array<{ drawing: string, x: number, y: number }> {

	const placed = state.layouts.get( item.id ) ?? new Map<string, { x: number, y: number }>();
	state.layouts.set( item.id, placed );
	const sizeOf = ( id: string ): { width: number, height: number } => {

		const head = /width="([\d.]+)mm" height="([\d.]+)mm"/.exec( svgs.get( id ) ?? '' );
		return { width: Number( head?.[ 1 ] ?? 0 ), height: Number( head?.[ 2 ] ?? 0 ) };

	};

	const sizes = viewsOf( item ).filter( ( id ) => ! placed.has( id ) ).map( ( id ) => ( { drawing: id, ...sizeOf( id ) } ) );
	// the new views go in rows under the views that have a place, and their titles
	const below = Math.max( 0, ...[ ...placed.entries() ].filter( ( [ id ] ) => viewsOf( item ).includes( id ) ).map( ( [ id, at ] ) => at.y + sizeOf( id ).height + 12 - 10 ) );
	for ( const place of placeViews( paperOf( item.id ), sizes, state.templates.get( item.id )?.frame ) ) placed.set( place.drawing, { x: place.x, y: place.y + below } );
	return viewsOf( item ).map( ( id ) => ( { drawing: id, ...placed.get( id )! } ) );

}

async function sheetDocument( item: Sheet ): Promise<string> {

	const svgs = new Map<string, string>();
	for ( const id of item.drawings ) {

		const shown = state.drawings.find( ( d ) => d.id === id );
		if ( shown ) svgs.set( id, await svgOf( shown ) );

	}

	for ( const id of item.schedules ) {

		const shown = state.schedules.find( ( d ) => d.id === id );
		if ( shown ) svgs.set( id, await scheduleDocument( shown ) );

	}

	for ( const id of item.images ) {

		const shown = state.images.find( ( d ) => d.id === id );
		if ( shown ) svgs.set( id, imageDocument( shown ) );

	}

	const title = titleOf( item.id );
	const scales = [ ...new Set( item.drawings.map( ( id ) => state.drawings.find( ( d ) => d.id === id )?.scale ).filter( Boolean ) ) ];
	// each drawing has its title under it: its number on the sheet, its name and its scale
	const titleFor = ( id: string, i: number ): { number: string, name: string, scale?: string } | undefined => {

		const shown = state.drawings.find( ( d ) => d.id === id );
		return shown ? { number: String( i + 1 ), name: shown.name, scale: `1:${ shown.scale }` } : undefined;

	};

	return sheetSvg( paperOf( item.id ), layoutOf( item, svgs ).filter( ( place ) => svgs.has( place.drawing ) ).map( ( place, i ) => ( { ...place, svg: svgs.get( place.drawing )!, title: titleFor( place.drawing, i ) } ) ), {
		project: title.project, title: item.name, number: item.id, scale: scales.map( ( n ) => `1:${ n }` ).join( ', ' ), date: title.date, drawnBy: title.drawnBy,
		revisions: state.revisions.get( item.id ) ?? [],
	}, state.templates.get( item.id ) );

}

/** The SVG of the page that shows. */
async function pageDocument(): Promise<string> {

	const shownSheet = sheet(), shown = drawing(), shownSchedule = schedule(), shownImage = image();
	return shownSheet ? sheetDocument( shownSheet ) : shown ? svgOf( shown ) : shownSchedule ? scheduleDocument( shownSchedule ) : shownImage ? imageDocument( shownImage ) : '';

}

const svgElement = (): SVGSVGElement | null => page.querySelector( ':scope > svg' );

let painting = Promise.resolve();
/** Draws the page again: after an edit, a new page. */
function paintPage( force = false ): Promise<void> {

	painting = painting.then( async () => {

		const shown = drawing();
		if ( force && shown ) await lineworkOf( shown, true );
		const text = await pageDocument();
		if ( ! text ) {

			page.replaceChildren( el( 'div', { class: 'Blank' }, file() ? 'No page yet. Make one with New page.' : '' ) );
			return;

		}

		state.thumbs.set( pageKey( state.page ), text );
		page.innerHTML = text;
		const svg = svgElement();
		if ( ! svg ) return;
		// wide lines that only the pointer sees: thin comments are easy to pick
		for ( const path of svg.querySelectorAll( '.annotation path' ) ) {

			const hit = path.cloneNode() as SVGPathElement;
			hit.removeAttribute( 'marker-start' );
			hit.classList.add( 'Hit' );
			path.after( hit );

		}

		// a view on a sheet takes the pointer in all of its box, not only on its lines
		for ( const view of svg.querySelectorAll( 'g.placed > svg.view' ) ) {

			view.insertAdjacentHTML( 'beforebegin', `<rect class="ViewHit" x="${ view.getAttribute( 'x' ) }" y="${ view.getAttribute( 'y' ) }" width="${ view.getAttribute( 'width' ) }" height="${ view.getAttribute( 'height' ) }"/>` );

		}

		svg.insertAdjacentHTML( 'beforeend', '<g class="Preview"></g>' );
		if ( state.fit ) fitPage();
		else sizePage();
		mark();
		readStyles();
		snapPoints = null;
		paintThumbs();
		fillThumbs();

	} ).catch( ( error ) => console.error( error ) );
	return painting;

}

/** Draws the thumbnails of the pages that the user did not open yet, one by one, after the page. */
let filling = false;
function fillThumbs(): void {

	if ( filling ) return;
	const missing = pages().find( ( item ) => ! state.thumbs.has( pageKey( item ) ) );
	if ( ! missing ) return;
	filling = true;
	setTimeout( () => {

		painting = painting.then( async () => {

			const key = pageKey( missing );
			const shown = missing.kind === 'drawing' ? state.drawings.find( ( d ) => d.id === missing.id ) : undefined;
			const listed = missing.kind === 'schedule' ? state.schedules.find( ( d ) => d.id === missing.id ) : undefined;
			const listedSheet = missing.kind === 'sheet' ? state.sheets.find( ( d ) => d.id === missing.id ) : undefined;
			const listedImage = missing.kind === 'image' ? state.images.find( ( d ) => d.id === missing.id ) : undefined;
			const text = shown ? await svgOf( shown, true ) : listed ? await scheduleDocument( listed ) : listedSheet ? await sheetDocument( listedSheet ) : listedImage ? imageDocument( listedImage ) : '';
			// a page that has no picture gets an empty one: the next page goes on
			state.thumbs.set( key, text || ' ' );
			paintThumbs();

		} ).catch( ( error ) => console.error( error ) ).finally( () => {

			filling = false;
			fillThumbs();

		} );

	}, 300 );

}

/** The page in pixels at the zoom. */
function sizePage(): void {

	zoomLabel.textContent = `${ Math.round( state.zoom * 100 ) } %`;
	const svg = svgElement();
	if ( ! svg ) return;
	const [ , , width, height ] = ( svg.getAttribute( 'viewBox' ) ?? '0 0 0 0' ).split( ' ' ).map( Number );
	svg.setAttribute( 'width', String( width! * MM * state.zoom ) );
	svg.setAttribute( 'height', String( height! * MM * state.zoom ) );
	paintOverlays();

}

// ON TOP OF THE PAGE: the crop frame of a drawing, the align bar of the views of a sheet

interface Box { x: number, y: number, width: number, height: number }
/** pixels on the screen of a millimetre of paper */
const px = (): number => MM * state.zoom;

/** the crop frame: on while the user crops the drawing; in mm of paper, from the top left of the page */
let cropping = false;
let cropBox: Box | null = null;
const cropFrame = el( 'div', { class: 'CropBox' }, ...[ 'move', 'n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw' ].map( ( edge ) => {

	const node = el( 'div', { class: edge === 'move' ? 'CropMove' : `CropHandle ${ edge }` } );
	node.dataset.edge = edge;
	return node;

} ) );
const cropNote = el( 'div', { class: 'CropNote' }, 'Drag the edges to show more or less of the model. Drag inside to move the frame.', el( 'button', { class: 'Btn', type: 'button', onclick: () => setCropping( false ) }, 'Done' ) );

/** the views of the sheet that the user picked: the align bar shows over them */
const picked = new Set<string>();
const alignBar = el( 'div', { class: 'AlignBar', role: 'toolbar' } );
alignBar.setAttribute( 'aria-label', 'Align' );

function setCropping( on: boolean ): void {

	const item = drawing();
	cropping = on && Boolean( item );
	cropBox = null;
	if ( item && cropping ) {

		const [ , , width, height ] = ( svgElement()?.getAttribute( 'viewBox' ) ?? '0 0 0 0' ).split( ' ' ).map( Number );
		cropBox = { x: 0, y: 0, width: width!, height: height! };

	}

	paintOverlays();
	paintSide();

}

function paintOverlays(): void {

	const k = px();
	const place = ( node: HTMLElement, box: Box ): void => {

		Object.assign( node.style, { left: `${ box.x * k }px`, top: `${ box.y * k }px`, width: `${ box.width * k }px`, height: `${ box.height * k }px` } );

	};

	if ( cropping && cropBox && drawing() ) {

		place( cropFrame, cropBox );
		if ( ! page.contains( cropFrame ) ) page.append( cropFrame, cropNote );

	} else {

		cropFrame.remove();
		cropNote.remove();

	}

	const shownSheet = sheet();
	for ( const id of [ ...picked ] ) if ( ! shownSheet || ! viewsOf( shownSheet ).includes( id ) ) picked.delete( id );
	const svg = svgElement();
	svg?.querySelector( '.Picks' )?.remove();
	const boxes = [ ...picked ].map( viewBox ).filter( ( box ): box is Box => Boolean( box ) );
	if ( ! svg || ! boxes.length ) {

		alignBar.remove();
		return;

	}

	svg.insertAdjacentHTML( 'beforeend', `<g class="Picks">${ boxes.map( ( box ) => `<rect x="${ box.x - 1 }" y="${ box.y - 1 }" width="${ box.width + 2 }" height="${ box.height + 2 }"/>` ).join( '' ) }</g>` );
	const all = union( boxes );
	const many = boxes.length > 1, spread = boxes.length > 2;
	const button = ( name: string, text: string, how: string ): HTMLButtonElement => tip( el( 'button', { class: 'Btn', type: 'button', onclick: () => alignPicked( how ) }, icon( name ) ), text );
	alignBar.replaceChildren(
		el( 'span', { class: 'AlignNote' }, many ? `${ boxes.length } views` : 'In the frame' ),
		button( 'align_horizontal_left', many ? 'Align the left sides' : 'To the left of the frame', 'left' ),
		button( 'align_horizontal_center', many ? 'Align the middles, across' : 'To the middle of the frame, across', 'center' ),
		button( 'align_horizontal_right', many ? 'Align the right sides' : 'To the right of the frame', 'right' ),
		button( 'align_vertical_top', many ? 'Align the tops' : 'To the top of the frame', 'top' ),
		button( 'align_vertical_center', many ? 'Align the middles, up and down' : 'To the middle of the frame, up and down', 'middle' ),
		button( 'align_vertical_bottom', many ? 'Align the bottoms' : 'To the bottom of the frame', 'bottom' ),
		...( spread ? [ button( 'horizontal_distribute', 'Same space between them, across', 'spreadX' ), button( 'vertical_distribute', 'Same space between them, up and down', 'spreadY' ) ] : [] ),
	);
	Object.assign( alignBar.style, { left: `${ all.x * k }px`, top: `${ Math.max( 0, all.y * k - 46 ) }px` } );
	if ( ! page.contains( alignBar ) ) page.append( alignBar );

}

const union = ( boxes: Box[] ): Box => {

	const x = Math.min( ...boxes.map( ( b ) => b.x ) ), y = Math.min( ...boxes.map( ( b ) => b.y ) );
	return { x, y, width: Math.max( ...boxes.map( ( b ) => b.x + b.width ) ) - x, height: Math.max( ...boxes.map( ( b ) => b.y + b.height ) ) - y };

};

/** The box of a view on the sheet that shows, in mm. */
function viewBox( id: string ): Box | null {

	const view = svgElement()?.querySelector( `svg.view[data-drawing="${ CSS.escape( id ) }"]` );
	if ( ! view ) return null;
	return { x: Number( view.getAttribute( 'x' ) ), y: Number( view.getAttribute( 'y' ) ), width: Number( view.getAttribute( 'width' ) ), height: Number( view.getAttribute( 'height' ) ) };

}

/** The room for the views on a sheet: the frame of its template, or 10 mm from the edges. */
function sheetArea( item: Sheet ): Box {

	const paper = paperOf( item.id );
	return state.templates.get( item.id )?.frame ?? { x: 10, y: 10, width: paper.width - 20, height: paper.height - 20 };

}

/** Lines up the views that the user picked: with each other, or one view in the frame. */
function alignPicked( how: string ): void {

	const shownSheet = sheet();
	if ( ! shownSheet ) return;
	const items = [ ...picked ].map( ( id ) => ( { id, box: viewBox( id )! } ) ).filter( ( item ) => item.box );
	if ( ! items.length ) return;
	const to = items.length > 1 ? union( items.map( ( item ) => item.box ) ) : sheetArea( shownSheet );
	const placed = state.layouts.get( shownSheet.id )!;
	if ( how === 'spreadX' || how === 'spreadY' ) {

		const across = how === 'spreadX';
		items.sort( ( a, b ) => ( across ? a.box.x - b.box.x : a.box.y - b.box.y ) );
		const used = items.reduce( ( sum, item ) => sum + ( across ? item.box.width : item.box.height ), 0 );
		const gap = ( ( across ? to.width : to.height ) - used ) / ( items.length - 1 );
		let at = across ? to.x : to.y;
		for ( const item of items ) {

			placed.set( item.id, across ? { x: Math.round( at ), y: item.box.y } : { x: item.box.x, y: Math.round( at ) } );
			at += ( across ? item.box.width : item.box.height ) + gap;

		}

	} else {

		for ( const { id, box } of items ) {

			const x = how === 'left' ? to.x : how === 'center' ? to.x + ( to.width - box.width ) / 2 : how === 'right' ? to.x + to.width - box.width : box.x;
			const y = how === 'top' ? to.y : how === 'middle' ? to.y + ( to.height - box.height ) / 2 : how === 'bottom' ? to.y + to.height - box.height : box.y;
			placed.set( id, { x: Math.round( x ), y: Math.round( y ) } );

		}

	}

	void paintPage();

}

/**
 * The snap of a box that moves: to the sides and middles of the other boxes and of the frame, when
 * one of them is within 6 pixels. It gives the move with the snap, and the guide lines to show.
 */
function guideSnap( moving: Box, others: Box[], dx: number, dy: number, size: { width: number, height: number } ): { dx: number, dy: number, lines: string } {

	const reach = 6 / px();
	const xs = ( b: Box ): number[] => [ b.x, b.x + b.width / 2, b.x + b.width ];
	const ys = ( b: Box ): number[] => [ b.y, b.y + b.height / 2, b.y + b.height ];
	const best = ( own: number[], targets: number[], shift: number ): { by: number, at: number | null } => {

		let by = shift, at: number | null = null, distance = reach;
		for ( const o of own ) for ( const t of targets ) {

			const d = Math.abs( o + shift - t );
			if ( d < distance ) {

				distance = d;
				by = t - o;
				at = t;

			}

		}

		return { by, at };

	};

	const sx = best( xs( moving ), others.flatMap( xs ), dx ), sy = best( ys( moving ), others.flatMap( ys ), dy );
	const lines = [
		sx.at === null ? '' : `<path class="Guide" d="M${ sx.at },0 V${ size.height }"/>`,
		sy.at === null ? '' : `<path class="Guide" d="M0,${ sy.at } H${ size.width }"/>`,
	].join( '' );
	return { dx: sx.by, dy: sy.by, lines };

}

/** The size of the page that shows, in mm. */
function pageSize(): { width: number, height: number } {

	const [ , , width, height ] = ( svgElement()?.getAttribute( 'viewBox' ) ?? '0 0 0 0' ).split( ' ' ).map( Number );
	return { width: width!, height: height! };

}

// the crop frame follows the pointer; the drawing takes its new box when the pointer lets go
let cropDrag: { edge: string, from: { x: number, y: number }, box: Box } | null = null;
cropFrame.addEventListener( 'pointerdown', ( event ) => {

	const edge = ( event.target as HTMLElement ).dataset.edge;
	if ( ! edge || ! cropBox ) return;
	cropDrag = { edge, from: { x: event.clientX, y: event.clientY }, box: { ...cropBox } };
	cropFrame.setPointerCapture( event.pointerId );
	event.stopPropagation();
	event.preventDefault();

} );
cropFrame.addEventListener( 'pointermove', ( event ) => {

	if ( ! cropDrag ) return;
	const dx = ( event.clientX - cropDrag.from.x ) / px(), dy = ( event.clientY - cropDrag.from.y ) / px();
	const { edge, box } = cropDrag;
	let { x, y, width, height } = box;
	if ( edge === 'move' ) {

		x += dx;
		y += dy;

	}

	if ( edge.includes( 'w' ) ) {

		x = Math.min( box.x + dx, box.x + box.width - 10 );
		width = box.x + box.width - x;

	}

	if ( edge.includes( 'e' ) ) width = Math.max( 10, box.width + dx );
	if ( edge.includes( 'n' ) ) {

		y = Math.min( box.y + dy, box.y + box.height - 10 );
		height = box.y + box.height - y;

	}

	if ( edge.includes( 's' ) ) height = Math.max( 10, box.height + dy );
	cropBox = { x, y, width, height };
	paintOverlays();

} );
cropFrame.addEventListener( 'pointerup', () => {

	const item = drawing(), box = cropBox;
	if ( ! cropDrag || ! item || ! box ) return;
	const moved = JSON.stringify( cropDrag.box ) !== JSON.stringify( box );
	cropDrag = null;
	if ( ! moved ) return;
	// the corners of the frame on the plane of the drawing: the camera takes that box; the comments stay on the model
	const a = fromPaper( item, { x: box.x, y: box.y + box.height } ), b = fromPaper( item, { x: box.x + box.width, y: box.y } );
	state.linework.delete( item.id );
	void edit( 'Crop the drawing', ( f ) => editDrawing( f, item.id, { camera: detailCamera( item.camera, a, b ) } ) ).then( () => painting ).then( () => {

		// the frame goes round the new page, while the user still crops
		if ( cropping ) setCropping( true );

	} );

} );

/** The camera of a drawing round all of the model again, on the same plane, with a margin of 1 m. */
function fitToModel( item: Drawing ): void {

	const current = file();
	if ( ! current ) return;
	state.linework.delete( item.id );
	void edit( 'Show all of the model', async ( f ) => editDrawing( f, item.id, { camera: await fitCamera( f, item.camera ) } ) ).then( () => painting ).then( fitPage );

}

/** The main angle of the elements of the model, in degrees: measured once for each model. */
let gridAngle: { file: unknown, angle: number } | null = null;
async function modelAngle(): Promise<number> {

	const current = file();
	if ( ! current ) return 0;
	if ( gridAngle?.file !== current ) gridAngle = { file: current, angle: await mainAngle( current ) };
	return gridAngle.angle;

}

/** The angle of a plan from world X, from 0 to 90 degrees. */
const planAngle = ( item: Drawing ): number => ( ( Math.atan2( item.camera.xAxis[ 1 ], item.camera.xAxis[ 0 ] ) * 180 / Math.PI ) % 90 + 90 ) % 90;

/** Turns a plan to the grid of the building, and fits it to the model: a turned building then takes less paper. */
function turnToGrid( item: Drawing, angle: number ): void {

	const a = angle * Math.PI / 180;
	state.linework.delete( item.id );
	void edit( `Turn ${ item.name } to the grid`, async ( f ) => editDrawing( f, item.id, { camera: await fitCamera( f, { ...item.camera, xAxis: [ Math.cos( a ), Math.sin( a ), 0 ] } ) } ) ).then( () => painting ).then( fitPage );

}

/** Marks the selection and what Find found. */
function mark(): void {

	const svg = svgElement();
	const query = state.find.trim().toLowerCase();
	let found = 0;
	if ( svg ) {

		for ( const group of svg.querySelectorAll( '.selected, .found' ) ) group.classList.remove( 'selected', 'found' );
		if ( state.selected ) for ( const group of svg.querySelectorAll( `[ifc\\:guid="${ CSS.escape( state.selected ) }"], .marker[data-drawing="${ CSS.escape( state.selected ) }"]` ) ) group.classList.add( 'selected' );
		if ( query ) {

			for ( const group of svg.querySelectorAll( 'g[ifc\\:guid]' ) ) {

				const words = `${ group.getAttribute( 'ifc:name' ) ?? '' } ${ group.getAttribute( 'class' ) ?? '' } ${ group.textContent ?? '' }`.toLowerCase();
				if ( words.includes( query ) ) {

					group.classList.add( 'found' );
					found ++;

				}

			}

		}

	}

	findCount.textContent = query ? `${ found } found` : '';

}

function setZoom( zoom: number, around?: { x: number, y: number }, fit = false ): void {

	state.fit = fit;
	const before = state.zoom;
	state.zoom = Math.min( 8, Math.max( 0.1, zoom ) );
	// keep the point under the pointer where it is
	const box = desk.getBoundingClientRect();
	const at = around ?? { x: box.left + box.width / 2, y: box.top + box.height / 2 };
	const x = desk.scrollLeft + at.x - box.left, y = desk.scrollTop + at.y - box.top;
	sizePage();
	const k = state.zoom / before;
	desk.scrollLeft = x * k - ( at.x - box.left );
	desk.scrollTop = y * k - ( at.y - box.top );

}

const zoomStep = ( up: boolean ): void => setZoom( up ? ZOOMS.find( ( z ) => z > state.zoom + 1e-6 ) ?? 8 : [ ...ZOOMS ].reverse().find( ( z ) => z < state.zoom - 1e-6 ) ?? 0.1 );

function fitPage(): void {

	const svg = svgElement();
	const [ , , width, height ] = ( svg?.getAttribute( 'viewBox' ) ?? '0 0 0 0' ).split( ' ' ).map( Number );
	// a small page, such as a schedule, fits at twice its size at most
	if ( width && height && desk.clientWidth ) setZoom( Math.min( 2, ( desk.clientWidth - 64 ) / ( width * MM ), ( desk.clientHeight - 64 ) / ( height * MM ) ), undefined, true );
	else state.fit = true;

}

async function goTo( next: Page | null ): Promise<void> {

	state.page = next;
	state.selected = null;
	state.fit = true;
	const current = file();
	const shown = drawing();
	state.annotations = current && shown ? await listAnnotations( current, shown.id ) : [];
	await paintPage();
	fitPage();
	paintChrome();

}

const stepPage = ( by: number ): void => {

	const all = pages();
	const at = all.findIndex( ( item ) => pageKey( item ) === pageKey( state.page ) );
	const next = all[ Math.min( all.length - 1, Math.max( 0, at + by ) ) ];
	if ( next && pageKey( next ) !== pageKey( state.page ) ) void goTo( next );

};

// POINTS ON THE PAGE

/** A point of a drawing (metres from the middle of the camera, y up) on its paper (mm from the top left). */
function toPaper( item: Drawing, p: DrawingPoint ): DrawingPoint {

	const k = 1000 / item.scale;
	return { x: ( p.x + item.camera.width / 2 ) * k, y: ( item.camera.height / 2 - p.y ) * k };

}

function fromPaper( item: Drawing, p: DrawingPoint ): DrawingPoint {

	const k = item.scale / 1000;
	return { x: p.x * k - item.camera.width / 2, y: item.camera.height / 2 - p.y * k };

}

/** The place of a pointer on the paper, in millimetres. */
function paperPoint( event: { clientX: number, clientY: number } ): DrawingPoint | null {

	const matrix = svgElement()?.getScreenCTM()?.inverse();
	if ( ! matrix ) return null;
	const point = new DOMPoint( event.clientX, event.clientY ).matrixTransform( matrix );
	return { x: point.x, y: point.y };

}

/** A point of the paper on the screen. */
function screenPoint( p: DrawingPoint ): { x: number, y: number } | null {

	const matrix = svgElement()?.getScreenCTM();
	if ( ! matrix ) return null;
	const point = new DOMPoint( p.x, p.y ).matrixTransform( matrix );
	return { x: point.x, y: point.y };

}

/** The corners of the linework, for the snap. */
let snapPoints: DrawingPoint[] | null = null;
function snap( p: DrawingPoint ): DrawingPoint {

	if ( ! snapPoints ) {

		snapPoints = [];
		for ( const path of svgElement()?.querySelectorAll( '.linework path, .annotation path:not(.Hit)' ) ?? [] ) {

			for ( const part of ( path.getAttribute( 'd' ) ?? '' ).split( /(?=M)/ ) ) {

				const corners = [ ...part.matchAll( /(-?[\d.]+)[ ,](-?[\d.]+)/g ) ].map( ( m ) => ( { x: Number( m[ 1 ] ), y: Number( m[ 2 ] ) } ) );
				snapPoints.push( ...corners );
				// the middle of each side
				for ( let i = 0; i + 1 < corners.length; i ++ ) snapPoints.push( { x: ( corners[ i ]!.x + corners[ i + 1 ]!.x ) / 2, y: ( corners[ i ]!.y + corners[ i + 1 ]!.y ) / 2 } );

			}

		}

	}

	const reach = 8 / ( MM * state.zoom );
	let best: DrawingPoint = p, distance = reach;
	for ( const q of snapPoints ) {

		const d = Math.hypot( q.x - p.x, q.y - p.y );
		if ( d < distance ) {

			best = q;
			distance = d;

		}

	}

	snapped = best !== p;
	return best;

}

/** whether the last snap() found a point: the preview marks it */
let snapped = false;
const snapMark = ( p: DrawingPoint ): string => ( snapped ? `<rect class="Snap" x="${ p.x - 0.8 }" y="${ p.y - 0.8 }" width="1.6" height="1.6"/>` : '' );

/** The points that a click tool has so far: a chain, an angle, a fill. */
let pending: { tool: Tool, points: DrawingPoint[] } | null = null;

/** Ends a click tool: a chain or a fill with its points, or nothing. */
function finishPending( keep = true ): void {

	const done = pending;
	pending = null;
	preview( '' );
	const item = drawing();
	if ( ! done || ! item || ! keep ) return;
	const model = done.points.map( ( p ) => fromPaper( item, p ) );
	if ( done.tool === 'chain' && model.length >= 2 ) void addComment( { kind: 'DIMENSION', points: model } );
	else if ( done.tool === 'fill' && model.length >= 3 ) void addComment( { kind: 'FILL_AREA', points: model } );

}

function previewPending( at: DrawingPoint ): void {

	if ( ! pending ) return;
	const points = [ ...pending.points, at ];
	const texts = pending.tool === 'chain' ? points.slice( 1 ).map( ( p, i ) => `<text x="${ ( p.x + points[ i ]!.x ) / 2 }" y="${ ( p.y + points[ i ]!.y ) / 2 - 1 }" text-anchor="middle">${ lengthText( points[ i ]!, p ) }</text>` ).join( '' ) : '';
	preview( `<path d="${ pathOf( points, pending.tool === 'fill' ) }"/>${ texts }${ snapMark( at ) }` );

}

/** Shift keeps a line straight: across or up. */
const straight = ( from: DrawingPoint, to: DrawingPoint, shift: boolean ): DrawingPoint => ( ! shift ? to : Math.abs( to.x - from.x ) > Math.abs( to.y - from.y ) ? { x: to.x, y: from.y } : { x: from.x, y: to.y } );

const groupAt = ( target: EventTarget | null ): Element | null => ( target as Element | null )?.closest?.( 'g[ifc\\:guid]' ) ?? null;
/** The marker of a section, an elevation or a detail under the pointer: its drawing. */
const markerAt = ( target: EventTarget | null ): string | null => ( ( target as Element | null )?.closest?.( '.marker[data-drawing]' ) as HTMLElement | SVGElement | null )?.dataset.drawing ?? null;

/** The element or comment under the pointer, or the nearest one within 8 pixels: thin lines are easy to hit. */
function groupNear( event: MouseEvent ): Element | null {

	const hit = groupAt( event.target );
	if ( hit ) return hit;
	for ( const reach of [ 3, 6, 8 ] ) {

		for ( let turn = 0; turn < 8; turn ++ ) {

			const angle = turn * Math.PI / 4;
			const found = groupAt( document.elementFromPoint( event.clientX + Math.cos( angle ) * reach, event.clientY + Math.sin( angle ) * reach ) );
			if ( found && page.contains( found ) ) return found;

		}

	}

	return null;

}

// DRAWING WITH THE TOOLS

/** The gesture that goes on: a drag on the page. */
let gesture: {
	tool: Tool, start: DrawingPoint, now: DrawingPoint, points: DrawingPoint[],
	/** a comment that the select tool drags */
	moving?: { id: string, group: Element },
	/** the hand: where the scroll was */
	scroll?: { left: number, top: number, x: number, y: number },
	/** the views that the user drags on a sheet, and their boxes at the start */
	view?: { ids: string[], boxes: Box[], dx?: number, dy?: number },
} | null = null;
let space = false;

const preview = ( markup: string ): void => {

	const group = svgElement()?.querySelector( '.Preview' );
	if ( group ) group.innerHTML = markup;

};

const pathOf = ( points: DrawingPoint[], closed = false ): string => `M${ points.map( ( p ) => `${ p.x.toFixed( 2 ) },${ p.y.toFixed( 2 ) }` ).join( ' L' ) }${ closed ? ' Z' : '' }`;
const box = ( a: DrawingPoint, b: DrawingPoint ): DrawingPoint[] => [ a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }, a ];

page.addEventListener( 'pointerdown', ( event ) => {

	// the bars on top of the page have their own buttons
	if ( alignBar.contains( event.target as Node ) || cropNote.contains( event.target as Node ) ) return;

	if ( event.button === 1 || ( event.button === 0 && ( state.tool === 'hand' || space ) ) ) {

		gesture = { tool: 'hand', start: { x: 0, y: 0 }, now: { x: 0, y: 0 }, points: [], scroll: { left: desk.scrollLeft, top: desk.scrollTop, x: event.clientX, y: event.clientY } };
		page.setPointerCapture( event.pointerId );
		app.classList.add( 'is-grabbing' );
		event.preventDefault();
		return;

	}

	if ( event.button !== 0 ) return;
	const at = paperPoint( event );
	if ( ! at ) return;
	closeEditor();

	// a sheet: drag a drawing to its place
	if ( state.page?.kind === 'sheet' ) {

		const group = ( event.target as Element ).closest?.( 'g.placed' ) as SVGGElement | null;
		const id = group?.dataset.drawing;
		if ( ! id ) {

			picked.clear();
			paintOverlays();
			return;

		}

		// Shift picks more than one view; a drag moves all of the picked views
		if ( event.shiftKey ) {

			if ( picked.has( id ) ) picked.delete( id );
			else picked.add( id );
			paintOverlays();
			return;

		}

		if ( ! picked.has( id ) ) {

			picked.clear();
			picked.add( id );

		}

		gesture = { tool: 'select', start: at, now: at, points: [], view: { ids: [ ...picked ], boxes: [ ...picked ].map( viewBox ).filter( ( box ): box is Box => Boolean( box ) ) } };
		alignBar.remove();
		page.setPointerCapture( event.pointerId );
		return;

	}

	const item = drawing();
	if ( ! item ) return;
	const group = groupNear( event );
	const guid = group?.getAttribute( 'ifc:guid' ) ?? null;
	const isComment = Boolean( group?.classList.contains( 'IfcAnnotation' ) );

	if ( CLICK_TOOLS.includes( state.tool ) ) {

		const p = snap( at );
		pending ??= { tool: state.tool, points: [] };
		const first = pending.points[ 0 ], last = pending.points.at( - 1 );
		const near = ( q?: DrawingPoint ): boolean => Boolean( q ) && Math.hypot( q!.x - p.x, q!.y - p.y ) < 4 / ( MM * state.zoom );
		// a click on the first corner closes a fill; a click on the last point ends a chain
		if ( ( state.tool === 'fill' && pending.points.length >= 3 && near( first ) ) || ( state.tool === 'chain' && pending.points.length >= 2 && near( last ) ) ) {

			finishPending();
			return;

		}

		pending.points.push( p );
		if ( state.tool === 'angle' && pending.points.length === 3 ) {

			const points = pending.points.map( ( q ) => fromPaper( item, q ) );
			pending = null;
			preview( '' );
			void addComment( { kind: 'ANGLE', points } );

		} else previewPending( p );
		event.preventDefault();
		return;

	}

	if ( state.tool === 'level' || state.tool === 'north' || state.tool === 'scalebar' ) {

		if ( state.tool === 'level' && item.targetView === 'PLAN_VIEW' ) {

			toast( 'A level shows a height: use it on a section or an elevation.' );
			return;

		}

		const p = state.tool === 'level' ? snap( at ) : at;
		if ( state.tool === 'level' ) void addComment( { kind: 'SECTION_LEVEL', points: [ fromPaper( item, p ), fromPaper( item, { x: p.x + 14, y: p.y } ) ] } );
		else void addComment( { kind: 'SYMBOL', points: [ fromPaper( item, p ) ], text: state.tool === 'north' ? 'NORTH' : 'SCALE_BAR' } );
		return;

	}

	if ( state.tool === 'section' && item.targetView !== 'PLAN_VIEW' ) {

		toast( 'Draw a section on a plan.' );
		return;

	}

	if ( state.tool === 'select' ) {

		const marker = guid ? null : markerAt( event.target );
		if ( marker ) {

			selectItem( marker );
			return;

		}

		selectItem( guid );
		if ( guid && isComment ) {

			gesture = { tool: 'select', start: at, now: at, points: [], moving: { id: guid, group: group! } };
			page.setPointerCapture( event.pointerId );

		}

		return;

	}

	if ( state.tool === 'tag' ) {

		if ( ! guid || isComment ) {

			toast( 'Click a line of an element to tag it.' );
			return;

		}

		void addComment( { kind: 'TEXT', points: [ fromPaper( item, at ) ], text: '{{Name}}', product: guid } );
		return;

	}

	if ( state.tool === 'text' ) {

		openEditor( at, '', ( text ) => addComment( { kind: 'TEXT', points: [ fromPaper( item, at ) ], text } ) );
		event.preventDefault();
		return;

	}

	const start = SNAP_TOOLS.includes( state.tool ) ? snap( at ) : at;
	gesture = { tool: state.tool, start, now: start, points: [ start ] };
	page.setPointerCapture( event.pointerId );

} );

page.addEventListener( 'pointermove', ( event ) => {

	if ( pending && ! gesture ) {

		const raw = paperPoint( event );
		const last = pending.points.at( - 1 );
		if ( raw && last ) previewPending( straight( last, snap( raw ), event.shiftKey ) );
		return;

	}

	if ( ! gesture ) return;
	if ( gesture.scroll ) {

		desk.scrollLeft = gesture.scroll.left - ( event.clientX - gesture.scroll.x );
		desk.scrollTop = gesture.scroll.top - ( event.clientY - gesture.scroll.y );
		return;

	}

	const raw = paperPoint( event );
	if ( ! raw ) return;
	const at = SNAP_TOOLS.includes( gesture.tool ) ? straight( gesture.start, snap( raw ), event.shiftKey ) : gesture.tool === 'line' ? straight( gesture.start, raw, event.shiftKey ) : raw;
	gesture.now = at;
	const dx = at.x - gesture.start.x, dy = at.y - gesture.start.y;
	if ( gesture.view ) {

		// the views and their titles move as one; they snap to the other views and to the frame (Alt: no snap)
		const { ids, boxes } = gesture.view;
		const shownSheet = sheet()!;
		const others = viewsOf( shownSheet ).filter( ( id ) => ! ids.includes( id ) ).map( viewBox ).filter( ( box ): box is Box => Boolean( box ) );
		const snapped = event.altKey || ! boxes.length ? { dx, dy, lines: '' } : guideSnap( union( boxes ), [ ...others, sheetArea( shownSheet ) ], dx, dy, pageSize() );
		gesture.view.dx = Math.round( snapped.dx );
		gesture.view.dy = Math.round( snapped.dy );
		for ( const id of ids ) svgElement()?.querySelector( `g.placed[data-drawing="${ CSS.escape( id ) }"]` )?.setAttribute( 'transform', `translate(${ gesture.view.dx } ${ gesture.view.dy })` );
		preview( snapped.lines );
		return;

	}

	if ( gesture.moving ) {

		// a comment snaps to the sides and middles of the other comments (Alt: no snap)
		const group = gesture.moving.group as SVGGraphicsElement;
		group.removeAttribute( 'transform' );
		const own = group.getBBox();
		const others = event.altKey ? [] : [ ...svgElement()?.querySelectorAll( 'g.IfcAnnotation' ) ?? [] ].filter( ( other ) => other !== group ).map( ( other ) => ( other as SVGGraphicsElement ).getBBox() ).filter( ( box ) => box.width || box.height );
		const snapped = others.length ? guideSnap( own, others, dx, dy, pageSize() ) : { dx, dy, lines: '' };
		gesture.now = { x: gesture.start.x + snapped.dx, y: gesture.start.y + snapped.dy };
		group.setAttribute( 'transform', `translate(${ snapped.dx } ${ snapped.dy })` );
		preview( snapped.lines );
		return;

	}

	if ( gesture.tool === 'pen' ) gesture.points.push( at );
	const { start } = gesture;
	switch ( gesture.tool ) {

		case 'line': case 'callout': preview( `<path d="${ pathOf( [ start, at ] ) }"/>` ); break;
		case 'dimension': preview( `<path d="${ pathOf( [ start, at ] ) }"/><text x="${ ( start.x + at.x ) / 2 }" y="${ ( start.y + at.y ) / 2 - 1 }" text-anchor="middle">${ lengthText( start, at ) }</text>${ snapMark( at ) }` ); break;
		case 'section': preview( `<path class="SectionLine" d="${ pathOf( [ start, at ] ) }"/>${ snapMark( at ) }` ); break;
		case 'rectangle': case 'cloud': case 'detail': preview( `<path d="${ pathOf( box( start, at ), true ) }"/>` ); break;
		case 'pen': preview( `<path d="${ pathOf( gesture.points ) }"/>` ); break;

	}

} );

page.addEventListener( 'pointerup', () => {

	const done = gesture;
	gesture = null;
	app.classList.remove( 'is-grabbing' );
	preview( '' );
	if ( ! done || done.scroll ) return;
	const item = drawing();
	const moved = Math.hypot( done.now.x - done.start.x, done.now.y - done.start.y ) > 0.5;

	if ( done.view && state.page?.kind === 'sheet' ) {

		const placed = state.layouts.get( state.page.id );
		const { ids, boxes, dx = 0, dy = 0 } = done.view;
		if ( placed && ( dx || dy ) ) ids.forEach( ( id, i ) => boxes[ i ] && placed.set( id, { x: boxes[ i ]!.x + dx, y: boxes[ i ]!.y + dy } ) );
		void paintPage();
		return;

	}

	if ( ! item ) return;
	if ( done.moving ) {

		const comment = state.annotations.find( ( a ) => a.id === done.moving!.id );
		if ( comment && moved ) {

			const shift = { x: ( done.now.x - done.start.x ) * item.scale / 1000, y: - ( done.now.y - done.start.y ) * item.scale / 1000 };
			void edit( 'Move comment', ( current ) => editAnnotation( current, comment.id, { points: comment.points.map( ( p ) => ( { x: p.x + shift.x, y: p.y + shift.y } ) ) } ), true );

		} else done.moving.group.removeAttribute( 'transform' );
		return;

	}

	if ( ! moved && done.tool !== 'pen' ) {

		if ( done.tool !== 'select' ) toast( TOOLS.find( ( t ) => t.tool === done.tool )?.help ?? '' );
		return;

	}

	const a = done.start, b = done.now;
	const model = ( points: DrawingPoint[] ): DrawingPoint[] => points.map( ( p ) => fromPaper( item, p ) );
	switch ( done.tool ) {

		case 'line': void addComment( { kind: 'LINEWORK', points: model( [ a, b ] ) } ); break;
		case 'rectangle': void addComment( { kind: 'LINEWORK', points: model( box( a, b ) ) } ); break;
		case 'cloud': void addComment( { kind: 'REVISION_CLOUD', points: model( box( a, b ) ) } ); break;
		case 'dimension': void addComment( { kind: 'DIMENSION', points: model( [ a, b ] ) } ); break;
		case 'section': {

			const [ ma, mb ] = model( [ a, b ] );
			void newSectionOnLine( item, ma!, mb! );
			break;

		}

		case 'detail': {

			const [ ma, mb ] = model( [ a, b ] );
			void newDetail( item, ma!, mb! );
			break;

		}

		case 'callout': openEditor( b, '', ( text ) => addComment( { kind: 'TEXT_LEADER', points: model( [ a, b ] ), text } ) ); break;
		case 'pen': {

			const points = simplify( done.points, 0.3 );
			if ( points.length >= 2 ) void addComment( { kind: 'LINEWORK', points: model( points ) } );
			break;

		}

	}

} );

page.addEventListener( 'dblclick', ( event ) => {

	if ( pending ) {

		// the clicks of the double-click put the last point twice
		pending.points = pending.points.filter( ( p, i, all ) => i === 0 || Math.hypot( p.x - all[ i - 1 ]!.x, p.y - all[ i - 1 ]!.y ) > 1e-6 );
		finishPending();
		return;

	}

	const marker = markerAt( event.target );
	const target = marker ? state.drawings.find( ( d ) => d.id === marker ) : null;
	if ( target ) {

		void goTo( { kind: 'drawing', id: target.id, name: target.name } );
		return;

	}

	const group = groupAt( event.target );
	const comment = state.annotations.find( ( a ) => a.id === group?.getAttribute( 'ifc:guid' ) );
	const item = drawing();
	if ( ! comment || comment.text === null || ! item ) return;
	openEditor( toPaper( item, comment.points.at( - 1 )! ), comment.text, ( text ) => edit( 'Change text', ( current ) => editAnnotation( current, comment.id, { text } ), true ) );

} );

desk.addEventListener( 'dragover', ( event ) => {

	if ( state.page?.kind === 'sheet' && event.dataTransfer?.types.includes( 'application/x-bonsai-view' ) ) {

		event.preventDefault();
		event.dataTransfer.dropEffect = 'copy';

	}

} );

desk.addEventListener( 'drop', ( event ) => {

	const shownSheet = sheet();
	const data = event.dataTransfer?.getData( 'application/x-bonsai-view' );
	if ( ! shownSheet || ! data ) return;
	event.preventDefault();
	const { kind, id } = JSON.parse( data ) as { kind: string, id: string };
	const at = paperPoint( event );
	if ( at ) {

		const placed = state.layouts.get( shownSheet.id ) ?? new Map();
		placed.set( id, { x: Math.round( at.x ), y: Math.round( at.y ) } );
		state.layouts.set( shownSheet.id, placed );

	}

	void edit( 'Place on sheet', ( current ) => ( kind === 'schedule' ? addScheduleToSheet( current, shownSheet.id, id ) : kind === 'image' ? addImageToSheet( current, shownSheet.id, id ) : addDrawingToSheet( current, shownSheet.id, id ) ), true );

} );

desk.addEventListener( 'wheel', ( event ) => {

	if ( ! event.ctrlKey ) return;
	event.preventDefault();
	setZoom( state.zoom * ( event.deltaY < 0 ? 1.12 : 1 / 1.12 ), { x: event.clientX, y: event.clientY } );

}, { passive: false } );

/** Fewer points along a line drawn by hand: those that move it more than `tolerance` mm. */
function simplify( points: DrawingPoint[], tolerance: number ): DrawingPoint[] {

	if ( points.length < 3 ) return points;
	const first = points[ 0 ]!, last = points.at( - 1 )!;
	const length = Math.hypot( last.x - first.x, last.y - first.y ) || 1;
	let far = 0, at = 0;
	for ( let i = 1; i < points.length - 1; i ++ ) {

		const p = points[ i ]!;
		const d = Math.abs( ( last.x - first.x ) * ( first.y - p.y ) - ( first.x - p.x ) * ( last.y - first.y ) ) / length;
		if ( d > far ) {

			far = d;
			at = i;

		}

	}

	return far > tolerance ? [ ...simplify( points.slice( 0, at + 1 ), tolerance ).slice( 0, - 1 ), ...simplify( points.slice( at ), tolerance ) ] : [ first, last ];

}

const lengthText = ( a: DrawingPoint, b: DrawingPoint ): string => {

	const item = drawing();
	return item ? String( Math.round( Math.hypot( b.x - a.x, b.y - a.y ) * item.scale ) ) : '';

};

async function addComment( spec: AnnotationSpec ): Promise<void> {

	const item = drawing();
	if ( ! item ) return;
	let id = '';
	await edit( `Add ${ spec.product ? 'tag' : KIND_NAMES[ spec.kind ].toLowerCase() }`, async ( current ) => {

		id = await addAnnotation( current, item.id, spec );

	}, true );
	await painting;
	if ( id ) selectItem( id );

}

// THE TEXT EDITOR: a box on the page where the text goes

const editor = el( 'textarea', { class: 'Editor', rows: 1, hidden: true, placeholder: 'Type, then press Enter' } );
let commit: ( ( text: string ) => Promise<unknown> ) | null = null;

function openEditor( at: DrawingPoint, text: string, done: ( text: string ) => Promise<unknown> ): void {

	const screen = screenPoint( at );
	if ( ! screen ) return;
	commit = done;
	editor.value = text;
	editor.hidden = false;
	editor.style.left = `${ screen.x }px`;
	editor.style.top = `${ screen.y }px`;
	editor.style.fontSize = `${ Math.max( 13, 2.5 * MM * state.zoom ) }px`;
	// at once, so that the first key goes into the text; and again after the click, which may move the focus
	editor.focus();
	setTimeout( () => editor.focus(), 0 );

}

function closeEditor( keep = true ): void {

	if ( editor.hidden ) return;
	const text = editor.value.trim();
	const done = commit;
	commit = null;
	editor.hidden = true;
	if ( keep && text && done ) void done( text );

}

editor.addEventListener( 'keydown', ( event ) => {

	if ( event.key === 'Enter' && ! event.shiftKey ) {

		event.preventDefault();
		closeEditor();

	} else if ( event.key === 'Escape' ) closeEditor( false );
	event.stopPropagation();

} );
editor.addEventListener( 'blur', () => closeEditor() );

// SELECTION

function elementExists( guid: string ): boolean {

	try {

		return Boolean( file()?.byGuid( guid ) );

	} catch {

		return false;

	}

}

function selectItem( guid: string | null ): void {

	state.selected = guid;
	// the 3D model selects the elements; a comment is not in it
	const element = guid && elementExists( guid ) ? file()!.byGuid( guid ) : null;
	if ( guid && element && ! element.isA( 'IfcAnnotation' ) ) Promise.resolve( select( context, [ guid ] ) ).catch( () => undefined );
	mark();
	paintSide();

}

async function removeSelected(): Promise<void> {

	const id = state.selected;
	if ( ! id || ! state.annotations.some( ( a ) => a.id === id ) ) return;
	state.selected = null;
	await edit( 'Delete comment', ( current ) => removeAnnotation( current, id ), true );

}

async function duplicateSelected(): Promise<void> {

	const comment = state.annotations.find( ( a ) => a.id === state.selected );
	const item = drawing();
	if ( ! comment || ! item ) return;
	const shift = 5 * item.scale / 1000;
	await addComment( { kind: comment.kind, points: comment.points.map( ( p ) => ( { x: p.x + shift, y: p.y - shift } ) ), text: comment.text ?? undefined, product: comment.product ?? undefined } );

}

// EXPORT AND PRINT

async function exportSvg(): Promise<void> {

	exporting = true;
	let text: string;
	try {

		text = await pageDocument();

	} finally {

		exporting = false;

	}

	if ( text && state.page ) download( new Blob( [ text ], { type: 'image/svg+xml' } ), `${ state.page.name }.svg` );

}

/** Prints SVG pages, each at its paper size: the browser prints them to one PDF. */
function printPages( title: string, documents: string[] ): void {

	const sizes = documents.map( ( text ) => /width="([\d.]+)mm" height="([\d.]+)mm"/.exec( text ) ).map( ( size ) => ( size ? `${ size[ 1 ] }mm ${ size[ 2 ] }mm` : 'auto' ) );
	if ( ! documents.length ) return;
	// a named page for each paper size
	const names = [ ...new Set( sizes ) ];
	const rules = names.map( ( size, i ) => `@page p${ i } { size: ${ size }; margin: 0 } .p${ i } { page: p${ i } }` ).join( '\n' );
	const body = documents.map( ( text, i ) => `<div class="p${ names.indexOf( sizes[ i ]! ) }">${ text }</div>` ).join( '' );
	const frame = el( 'iframe', { class: 'PrintFrame' } );
	document.body.append( frame );
	const doc = frame.contentDocument!;
	doc.open();
	doc.write( `<!DOCTYPE html><title>${ title }</title><style>${ rules } html, body { margin: 0 } div { break-after: page } div:last-child { break-after: auto } svg { display: block }</style>${ body }` );
	doc.close();
	frame.contentWindow!.focus();
	frame.contentWindow!.print();
	setTimeout( () => frame.remove(), 1000 );

}

/** Prints the page that shows. */
async function print(): Promise<void> {

	const text = await pageDocument();
	if ( text && state.page ) printPages( state.page.name, [ text ] );

}

/** Prints each sheet of the book, in its order, as one document: the PDF set of the project. */
async function printSheets(): Promise<void> {

	if ( ! state.sheets.length ) {

		toast( 'The book has no sheet yet. Make one with New page.' );
		return;

	}

	const documents = await busy( 'Making the sheets…', async () => {

		const out: string[] = [];
		for ( const item of state.sheets ) out.push( await sheetDocument( item ) );
		return out;

	} );
	if ( documents ) printPages( context.models.find( ( m ) => m.id === state.modelId )?.name ?? 'Sheets', documents );

}

const printMenu = el( 'div', { class: 'Menu PrintMenu', hidden: true, role: 'menu' } );

// THE CHROME: plain buttons with an icon and a tooltip

function tip<T extends HTMLElement>( element: T, text: string ): T {

	element.title = text;
	element.setAttribute( 'aria-label', text.split( ' (' )[ 0 ]! );
	return element;

}

const iconTool = ( name: string, text: string, action: () => void, label = '' ): HTMLButtonElement => tip( el( 'button', { class: 'Btn', type: 'button', onclick: action }, icon( name ), ...( label ? [ el( 'span', {}, label ) ] : [] ) ), text );

const fileInput = el( 'input', { type: 'file', accept: '.ifc', multiple: true, hidden: true } );
fileInput.addEventListener( 'change', () => {

	const files = [ ...fileInput.files ?? [] ];
	fileInput.value = '';
	void open( files );

} );

// the top bar
const undoButton = iconTool( 'undo', 'Undo (Ctrl+Z)', () => void undo( context ) );
const redoButton = iconTool( 'redo', 'Redo (Ctrl+Y)', () => void redo( context ) );
const pageInput = tip( el( 'input', { class: 'PageNumber', type: 'text', inputMode: 'numeric' } ), 'Page number' );
pageInput.addEventListener( 'change', () => {

	const next = pages()[ Number( pageInput.value ) - 1 ];
	if ( next ) void goTo( next );
	else paintChrome();

} );
const pageCount = el( 'span', { class: 'Muted' } );
const zoomLabel = tip( el( 'button', { class: 'Btn Zoom', type: 'button', onclick: () => setZoom( 1 ) }, '100 %' ), 'Actual size (Ctrl+1)' );
const findInput = tip( el( 'input', { class: 'Find', type: 'search', placeholder: 'Find on the page' } ), 'Find elements and text on the page (Ctrl+F)' );
findInput.addEventListener( 'input', () => {

	state.find = findInput.value;
	mark();
	svgElement()?.querySelector( '.found' )?.scrollIntoView( { block: 'center', inline: 'center' } );

} );
const findCount = el( 'span', { class: 'Muted' } );
const modelButton = iconTool( 'view_in_ar', 'Show the 3D model', () => setModel3d( ! state.model3d ), '3D model' );
const title = el( 'div', { class: 'Title' } );

const topBar = el( 'header', { class: 'TopBar' },
	el( 'div', { class: 'Group' },
		iconTool( 'folder_open', 'Open an IFC file (Ctrl+O). Choose more files to show them under the drawings', () => fileInput.click() ),
		iconTool( 'layers', 'Other models: add models of the same site, such as the structure, to show under or over the drawings', () => referenceInput.click() ),
		iconTool( 'save', 'Save the IFC file (Ctrl+S)', () => void save() ),
		el( 'div', { class: 'PrintWrap' }, iconTool( 'print', 'Print or save as PDF (Ctrl+P)', () => {

			printMenu.replaceChildren(
				el( 'button', { type: 'button', role: 'menuitem', onclick: () => void ( printMenu.hidden = true, print() ) }, icon( 'print' ), el( 'span', {}, 'This page' ), el( 'kbd', {}, 'Ctrl+P' ) ),
				el( 'button', { type: 'button', role: 'menuitem', onclick: () => void ( printMenu.hidden = true, printSheets() ) }, icon( 'library_books' ), el( 'span', {}, `All sheets as one PDF (${ state.sheets.length })` ) ),
			);
			setTimeout( () => ( printMenu.hidden = false ), 0 );

		} ), printMenu ),
		iconTool( 'download', 'Download the page as SVG', () => void exportSvg() ),
		iconTool( 'drive_folder_upload', 'Export the model with all its drawings, sheets, schedules and 3D views to a folder', () => void exportFolder() ),
	),
	title,
	el( 'div', { class: 'Group' },
		iconTool( 'keyboard_arrow_up', 'Page before (Page Up)', () => stepPage( - 1 ) ),
		pageInput, pageCount,
		iconTool( 'keyboard_arrow_down', 'Page after (Page Down)', () => stepPage( 1 ) ),
	),
	el( 'div', { class: 'Group' },
		iconTool( 'remove', 'Zoom out (Ctrl+-)', () => zoomStep( false ) ),
		zoomLabel,
		iconTool( 'add', 'Zoom in (Ctrl+=)', () => zoomStep( true ) ),
		iconTool( 'fit_page', 'Fit the page (Ctrl+0)', fitPage ),
	),
	el( 'div', { class: 'Group' }, undoButton, redoButton ),
	el( 'label', { class: 'FindBox' }, icon( 'search' ), findInput, findCount ),
	modelButton,
);

// the tool bar: a button for each group; a group of more tools has a ▾ menu, and shows the tool used last
const GROUP_NAMES: Record<string, string> = { dimension: 'dimensions', line: 'lines', symbol: 'symbols', view: 'views' };
/** a line between the groups after these */
const BREAKS = new Set( [ 'hand', 'tag', 'dimension', 'cloud', 'symbol' ] );
const toolMenu = el( 'div', { class: 'Menu ToolMenu', hidden: true, role: 'menu' } );
const toolGroups = [ ...new Set( TOOLS.map( ( spec ) => spec.group ) ) ].map( ( group ) => {

	const main = el( 'button', { class: 'Tool', type: 'button', onclick: () => setTool( state.choice[ group ]! ) } );
	main.dataset.group = group;
	const wrap = el( 'div', { class: 'ToolGroup' }, main );
	const specs = TOOLS.filter( ( spec ) => spec.group === group );
	if ( specs.length > 1 ) {

		const more = tip( el( 'button', { class: 'ToolMore', type: 'button', onclick: ( event: MouseEvent ) => {

			event.stopPropagation();
			openToolMenu( specs, wrap );

		} }, icon( 'arrow_drop_down' ) ), `More ${ GROUP_NAMES[ group ] ?? group }` );
		wrap.append( more );

	}

	return { group, main, wrap };

} );

function openToolMenu( specs: ToolSpec[], anchor: HTMLElement ): void {

	toolMenu.replaceChildren( ...specs.map( ( spec ) => el( 'button', { type: 'button', role: 'menuitem', onclick: () => {

		toolMenu.hidden = true;
		setTool( spec.tool );

	} }, icon( spec.icon ), el( 'span', {}, spec.name ), el( 'kbd', {}, spec.key.toUpperCase() ) ) ) );
	const box = anchor.getBoundingClientRect();
	toolMenu.style.left = `${ box.left }px`;
	toolMenu.style.top = `${ box.bottom + 4 }px`;
	toolMenu.hidden = false;

}

function paintTools(): void {

	const active = TOOLS.find( ( spec ) => spec.tool === state.tool )!;
	for ( const { group, main } of toolGroups ) {

		const spec = TOOLS.find( ( item ) => item.tool === state.choice[ group ] )!;
		main.replaceChildren( icon( spec.icon ), el( 'span', {}, spec.name.replace( / dimension$/, '' ) ) );
		tip( main, `${ spec.name } (${ spec.key.toUpperCase() })` );
		main.dataset.tool = spec.tool;
		main.setAttribute( 'aria-pressed', String( active.group === group ) );

	}

}

const toolHelp = el( 'div', { class: 'ToolHelp' } );
const toolBar = el( 'div', { class: 'ToolBar', role: 'toolbar' }, ...toolGroups.flatMap( ( { group, wrap } ) => ( BREAKS.has( group ) ? [ wrap, el( 'span', { class: 'Sep' } ) ] : [ wrap ] ) ) );
toolBar.setAttribute( 'aria-label', 'Tools' );

function setTool( tool: Tool ): void {

	if ( pending && pending.tool !== tool ) finishPending( false );
	state.tool = tool;
	const spec = TOOLS.find( ( item ) => item.tool === tool );
	if ( spec ) state.choice[ spec.group ] = tool;
	closeEditor();
	paintChrome();

}

// THE PAGES (left)

const thumbs = el( 'div', { class: 'Thumbs' } );
const newMenu = el( 'div', { class: 'Menu', hidden: true, role: 'menu' } );
const heightInput = tip( el( 'input', { type: 'number', value: '1.2', step: '0.1', class: 'Height' } ), 'Height of the cut above the lowest point of the model, in metres' );
heightInput.addEventListener( 'click', ( event ) => event.stopPropagation() );
const menuItem = ( name: string, text: string, action: () => void, extra?: HTMLElement ): HTMLElement => el( 'div', { class: 'MenuItem' },
	el( 'button', { type: 'button', role: 'menuitem', onclick: () => {

		newMenu.hidden = true;
		action();

	} }, icon( name ), el( 'span', {}, text ) ), ...( extra ? [ extra ] : [] ) );
/** The classes that a schedule can list, with their count in the model: the usual ones first. */
function scheduleClasses(): Array<[ string, number ]> {

	const current = file();
	if ( ! current ) return [];
	const counts = new Map<string, number>();
	for ( const element of current.byType( 'IfcElement' ) ) counts.set( element.isA(), ( counts.get( element.isA() ) ?? 0 ) + 1 );
	counts.set( 'IfcSpace', current.byType( 'IfcSpace' ).length );
	const known = SCHEDULE_CLASSES.filter( ( name ) => counts.get( name ) );
	const others = [ ...counts.keys() ].filter( ( name ) => counts.get( name ) && ! known.includes( name ) && ! name.includes( 'Opening' ) ).sort();
	return [ ...known, ...others ].map( ( name ) => [ name, counts.get( name )! ] );

}

const plural = ( ifcClass: string ): string => ifcClass.replace( /^Ifc/, '' ).replace( /([a-z])([A-Z])/g, '$1 $2' ).replace( /y$/, 'ie' ) + 's';

function paintNewMenu(): void {

	const classes = scheduleClasses();
	const storeyCount = file()?.byType( 'IfcBuildingStorey' ).length ?? 0, spaceCount = file()?.byType( 'IfcSpace' ).length ?? 0;
	newMenu.replaceChildren(
		el( 'div', { class: 'MenuHead' }, 'Drawing' ),
		menuItem( 'floor', 'Floor plan, cut at', () => void newPlan( Number( heightInput.value || 1.2 ) ), el( 'span', { class: 'Inline' }, heightInput, 'm' ) ),
		...( storeyCount ? [ menuItem( 'stacks', `A plan of each storey (${ storeyCount })`, () => void newStoreyPlans( Number( heightInput.value || 1.2 ) ) ) ] : [] ),
		...( spaceCount ? [ menuItem( 'meeting_room', `A plan of each space (${ spaceCount })`, () => void newSpacePlans( Number( heightInput.value || 1.2 ) ) ) ] : [] ),
		menuItem( 'content_cut', 'Section from the 3D cut', () => void newSection() ),
		...Object.entries( ELEVATIONS ).map( ( [ side, spec ] ) => menuItem( 'domain', spec.name, () => void newElevation( side ) ) ),
		menuItem( 'photo_camera', '3D view: a snapshot of the 3D model', () => void newSnapshot() ),
		el( 'div', { class: 'MenuSep' } ),
		el( 'div', { class: 'MenuHead' }, 'Schedule' ),
		...( classes.length ? classes.slice( 0, 8 ).map( ( [ name, count ] ) => menuItem( 'table', `${ plural( name ) } (${ count })`, () => void newSchedule( name ) ) ) : [ el( 'p', { class: 'Muted Small MenuNote' }, 'The model has no elements to list.' ) ] ),
		el( 'div', { class: 'MenuSep' } ),
		menuItem( 'description', drawing() || schedule() || image() ? 'Sheet with this page' : 'Empty sheet', () => void newSheet() ),
	);

}

const newButton = el( 'button', { class: 'Btn Primary NewPage', type: 'button', onclick: ( event: MouseEvent ) => {

	event.stopPropagation();
	if ( newMenu.hidden ) paintNewMenu();
	newMenu.hidden = ! newMenu.hidden;

} }, icon( 'add' ), el( 'span', {}, 'New page' ) );
document.addEventListener( 'click', ( event ) => {

	if ( ! newMenu.contains( event.target as Node ) ) newMenu.hidden = true;
	if ( ! toolMenu.contains( event.target as Node ) ) toolMenu.hidden = true;
	if ( ! printMenu.contains( event.target as Node ) ) printMenu.hidden = true;

} );

const pagesPanel = el( 'aside', { class: 'Pages' }, el( 'div', { class: 'PanelHead' }, el( 'span', {}, 'Pages' ) ), el( 'div', { class: 'NewWrap' }, newButton, newMenu ), thumbs );

function paintThumbs(): void {

	let heading = '';
	thumbs.replaceChildren( ...pages().flatMap( ( item, i ) => {

		const key = pageKey( item );
		const group = groupOfPage( item );
		const head = group !== heading ? [ el( 'div', { class: 'BookHead' }, GROUPS.find( ( g ) => g.key === group )?.name ?? '' ) ] : [];
		heading = group;
		const picture = el( 'div', { class: 'ThumbPicture' } );
		const text = state.thumbs.get( key );
		if ( text?.trim() ) {

			picture.innerHTML = text;
			const svg = picture.querySelector( 'svg' );
			svg?.removeAttribute( 'width' );
			svg?.removeAttribute( 'height' );
			svg?.querySelector( '.Preview' )?.remove();

		} else picture.append( icon( item.kind === 'sheet' ? 'description' : item.kind === 'schedule' ? 'table' : item.kind === 'image' ? 'photo_camera' : 'architecture' ) );
		const reference = item.kind === 'sheet' ? null : referenceOf( item.id );
		const button = el( 'button', { class: 'Thumb', type: 'button', onclick: () => void goTo( item ) }, picture, el( 'span', { class: 'ThumbName' },
			el( 'b', {}, String( i + 1 ) ), el( 'span', {}, item.name ), ...( reference ? [ tip( el( 'span', { class: 'Ref' }, reference ), `On the sheet ${ reference.split( '/' )[ 1 ] }` ) ] : [] ) ) );
		button.setAttribute( 'aria-current', String( key === pageKey( state.page ) ) );
		if ( item.kind !== 'sheet' ) {

			// drag a drawing or a schedule onto a sheet to place it there
			button.draggable = true;
			button.addEventListener( 'dragstart', ( event ) => event.dataTransfer?.setData( 'application/x-bonsai-view', JSON.stringify( { kind: item.kind, id: item.id } ) ) );

		}

		return [ ...head, button ];

	} ) );

}

// THE COMMENTS AND THE PROPERTIES (right)

const side = el( 'aside', { class: 'Side' } );

const labelled = ( name: string, control: HTMLElement ): HTMLElement => el( 'label', { class: 'Field' }, el( 'span', {}, name ), control );
const input = ( value: string, done: ( value: string ) => void ): HTMLInputElement => {

	const item = el( 'input', { type: 'text', value } );
	item.addEventListener( 'change', () => done( item.value ) );
	return item;

};

/**
 * The title block template of a sheet: a plain frame, or a template of the library. A template goes
 * into the IFC file with its sheet; it gives the paper, the frame and the title block.
 */
function templateChoice( sheet: Sheet ): HTMLSelectElement {

	const own = state.templates.get( sheet.id );
	const names = [ ...new Set( [ ...state.library.map( ( template ) => template.name ), ...( own ? [ own.name ] : [] ) ] ) ];
	const options: Record<string, string> = { '': 'Plain frame' };
	for ( const name of names ) options[ name ] = name;
	if ( ! state.library.length ) void templateLibrary().then( () => paintSide(), ( error ) => toast( ( error as Error ).message ) );
	return choice( options, own?.name ?? '', ( name ) => {

		state.layouts.delete( sheet.id );
		void edit( name ? 'Sheet template' : 'Plain frame', async ( f ) => {

			if ( ! name ) return setSheetTitleblock( f, sheet.id, null );
			const library = await templateLibrary();
			const template = state.library.find( ( item ) => item.name === name );
			if ( ! template ) throw new Error( `There is no template ${ name }.` );
			await setSheetTitleblock( f, sheet.id, await appendTitleblock( f, library, template.id ) );

		}, true ).then( fitPage );

	} );

}

const pressed = ( button: HTMLButtonElement, on: boolean ): HTMLButtonElement => {

	button.setAttribute( 'aria-pressed', String( on ) );
	return button;

};

/** The markers that a drawing shows: the IFC file keeps the choice with the drawing. */
function markerChoices( item: Drawing ): HTMLElement[] {

	const names: Array<[ MarkerKind, string ]> = item.targetView === 'PLAN_VIEW'
		? [[ 'SECTION', 'Sections' ], [ 'ELEVATION', 'Elevations' ], [ 'DETAIL', 'Details' ]]
		: [[ 'DETAIL', 'Details' ], [ 'STOREY', 'Storey levels' ]];
	if ( item.splitOf || state.drawings.some( ( other ) => other.splitOf === item.id ) ) names.push( [ 'SPLIT', item.splitOf ? 'Match lines' : 'Boxes of the parts' ] );
	return names.map( ( [ kind, name ] ) => toggle( name, item.markers.includes( kind ), ( on ) => {

		const markers = on ? [ ...item.markers, kind ] : item.markers.filter( ( other ) => other !== kind );
		void edit( on ? `Show ${ name.toLowerCase() }` : `Hide ${ name.toLowerCase() }`, ( f ) => editDrawing( f, item.id, { markers } ), true );

	} ) );

}

/** The sheet that the parts of a split go on: a template of the library, or a plain paper; and the overlap of the parts. */
const splitting = { sheet: 'A1 landscape', overlap: 10 };

/** The room for one drawing on a sheet: the frame, less the title block and the title of the view. */
function roomOn( sheet: string ): { width: number, height: number } | null {

	const template = state.library.find( ( item ) => item.name === sheet );
	if ( template ) return { width: template.frame.width - 10, height: template.frame.height - template.block.height - 22 };
	const paper = PAPERS.find( ( item ) => item.name === sheet );
	return paper ? { width: paper.width - 30, height: paper.height - 20 - 32 - 22 } : null;

}

/**
 * Fit on sheets: a drawing that is larger than the room of the sheet splits into
 * parts, one sheet each. The parts have the same scale; the whole drawing shows
 * the box of each part, each part shows match lines to its neighbours.
 */
function splitChoices( item: Drawing ): HTMLElement[] {

	const whole = item.splitOf ? state.drawings.find( ( other ) => other.id === item.splitOf ) : undefined;
	if ( item.splitOf ) return [ el( 'p', { class: 'Muted Small' }, whole ? `A part of ${ whole.name }. Its comments show here too; change them on the whole drawing.` : 'A part of a drawing that is not in the file now.' ),
		...( whole ? [ el( 'div', { class: 'Row' }, iconTool( 'open_in_full', `Open ${ whole.name }`, () => void goTo( { kind: 'drawing', id: whole.id, name: whole.name } ), 'Whole drawing' ) ) ] : [] ) ];

	if ( ! state.library.length ) void templateLibrary().then( () => paintSide(), () => undefined );
	const sheets: Record<string, string> = {};
	for ( const template of state.library ) sheets[ template.name ] = template.name;
	for ( const paper of PAPERS ) sheets[ paper.name ] = `${ paper.name }, plain frame`;
	if ( ! sheets[ splitting.sheet ] ) splitting.sheet = Object.keys( sheets ).find( ( name ) => name.startsWith( 'A1' ) ) ?? 'A1';
	const room = roomOn( splitting.sheet );
	const paper = { width: Math.round( item.camera.width * 1000 / item.scale ), height: Math.round( item.camera.height * 1000 / item.scale ) };
	const parts = room ? splitCameras( item.camera, item.scale, room, splitting.overlap ) : [ item.camera ];
	// the parts of the first row have the height of the first part
	const columns = parts.filter( ( part ) => Math.abs( dot( sub3( part.origin, parts[ 0 ]!.origin ), cross3( item.camera.zAxis, item.camera.xAxis ) ) ) < 1e-6 ).length;
	const done = state.drawings.filter( ( other ) => other.splitOf === item.id ).length;
	const say = parts.length < 2 ? 'It fits on one sheet.' : `It needs ${ parts.length } sheets: ${ columns } × ${ parts.length / columns }.`;
	// a plan along world X of a building that is turned takes more paper: offer to turn it to the grid
	const turn: HTMLElement[] = [];
	if ( item.targetView === 'PLAN_VIEW' && gridAngle?.file === file() ) {

		const off = Math.abs( planAngle( item ) - gridAngle!.angle ) % 90;
		if ( Math.min( off, 90 - off ) > 0.5 ) turn.push( el( 'p', { class: 'Muted Small' }, `The grid of the building is at ${ + gridAngle!.angle.toFixed( 2 ) }° to world X. Turned to the grid, the drawing takes less paper.` ),
			el( 'div', { class: 'Row' }, iconTool( 'rotate_right', `Turn the drawing to the grid of the building (${ + gridAngle!.angle.toFixed( 2 ) }°) and fit it to the model`, () => turnToGrid( item, gridAngle!.angle ), 'Turn to the grid' ) ) );

	} else if ( item.targetView === 'PLAN_VIEW' ) void modelAngle().then( () => paintSide() );
	return [
		el( 'p', { class: 'Muted Small' }, `On paper ${ paper.width } × ${ paper.height } mm at 1:${ item.scale }. ${ say }` ),
		...turn,
		el( 'div', { class: 'Pair' },
			labelled( 'Sheet', choice( sheets, splitting.sheet, ( value ) => {

				splitting.sheet = value;
				paintSide();

			} ) ),
			labelled( 'Overlap', choice( { 0: 'None', 10: '10 mm', 20: '20 mm', 50: '50 mm' }, String( splitting.overlap ), ( value ) => {

				splitting.overlap = Number( value );
				paintSide();

			} ) ),
		),
		...( done ? [ el( 'p', { class: 'Muted Small' }, `Split into ${ done } parts. Their boxes show on this drawing. To split it again, delete the parts first.` ) ] : [] ),
		...( ! done && parts.length > 1 && room ? [ el( 'div', { class: 'Row' }, iconTool( 'splitscreen', `Split into ${ parts.length } parts at 1:${ item.scale }, each on a ${ splitting.sheet } sheet of its own`, () => void splitOnSheets( item, room ), `Split into ${ parts.length } sheets` ) ) ] : [] ),
	];

}

/** Splits a drawing into parts, and puts each part on a sheet of its own. */
async function splitOnSheets( item: Drawing, room: { width: number, height: number } ): Promise<void> {

	const sheet = splitting.sheet;
	const template = state.library.find( ( other ) => other.name === sheet );
	const made: string[] = [];
	await edit( `Split ${ item.name }`, async ( f ) => {

		const parts = await splitDrawing( f, item.id, room, splitting.overlap );
		const type = template ? await appendTitleblock( f, await templateLibrary(), template.id ) : null;
		for ( const [ index, part ] of parts.entries() ) {

			const id = await addSheet( f, { name: `${ item.name } ${ index + 1 }/${ parts.length }` } );
			if ( type ) await setSheetTitleblock( f, id, type );
			await addDrawingToSheet( f, id, part );
			made.push( id );

		}

	}, true );
	if ( ! template ) for ( const id of made ) state.papers.set( id, sheet );
	if ( made.length ) toast( `${ made.length } sheets, one for each part of ${ item.name }.` );
	paintSide();

}

const choice = ( options: Record<string, string>, value: string, done: ( value: string ) => void ): HTMLSelectElement => {

	const item = el( 'select', {}, ...Object.entries( options ).map( ( [ key, text ] ) => el( 'option', { value: key, selected: key === value }, text ) ) );
	item.addEventListener( 'change', () => done( item.value ) );
	return item;

};

const toggle = ( name: string, value: boolean, done: ( value: boolean ) => void ): HTMLElement => {

	const item = el( 'input', { type: 'checkbox', checked: value } );
	item.addEventListener( 'change', () => done( item.checked ) );
	return el( 'label', { class: 'Check' }, item, el( 'span', {}, name ) );

};

// THE STYLES: what each class of the page draws with. The stylesheet is the
// one of Bonsai (default.css), then the rules of Bonsai Web: the table reads
// the styles that the page shows, so it is true for any stylesheet.

interface StyleRow { id: string, group: string, fill: string, name: string, kind: string, line: string }

/** A sample of a fill on paper: 9 × 3.5 mm, so a pattern shows at its true size. */
const swatch = ( fill: string ): HTMLElement => {

	const sample = el( 'span', { class: 'Swatch' } );
	sample.innerHTML = `<svg width="36" height="14" viewBox="0 0 9 3.5"><rect width="9" height="3.5" fill="${ fill.replaceAll( '"', '' ) }" stroke="#000" stroke-width="0.25"/></svg>`;
	return sample;

};

const styleColumns = ( name: string, kind: string ): { key: string, title: string, width?: string, align?: 'end', sortable?: boolean, render?: ( row: StyleRow ) => HTMLElement }[] => [
	{ key: 'fill', title: 'Fill', width: '3.4rem', sortable: false, render: ( row ) => swatch( row.fill ) },
	{ key: 'name', title: name }, { key: 'kind', title: kind },
	...( name === 'Material' ? [ { key: 'line', title: 'Line', width: '4.2rem', align: 'end' as const } ] : [] ),
];
const pageStyles = spreadsheet<StyleRow>( [], { columns: styleColumns( 'Material', 'Class' ), numbers: false, group: ( row ) => row.group, empty: 'No lines on this page.' } );
const patternStyles = spreadsheet<StyleRow>( [], { columns: styleColumns( 'Pattern', 'Class of the material' ), numbers: false, group: ( row ) => row.group, groupsClosed: true } );

/** Fills the tables of the styles from the page that shows. */
function readStyles(): void {

	const svg = svgElement();
	const rows: StyleRow[] = [], seen = new Set<string>();
	for ( const group of drawing() && svg ? svg.querySelectorAll( '.linework g[ifc\\:guid]' ) : [] ) {

		if ( group.closest( '.reference' ) ) continue;
		const classes = [ ...group.classList ];
		const cut = classes.includes( 'cut' ), kind = classes.find( ( name ) => name.startsWith( 'Ifc' ) ) ?? '';
		const material = classes.find( ( name ) => name.startsWith( 'material-' ) )?.slice( 9 ).replace( /^null$/, '' ) ?? '';
		const id = `${ cut }/${ kind }/${ material }`, path = group.querySelector( 'path' );
		if ( seen.has( id ) || ! path ) continue;
		seen.add( id );
		const style = getComputedStyle( path );
		rows.push( { id, group: cut ? 'Cut' : 'Projection', fill: cut ? style.fill : 'none', name: material.replaceAll( '_', ' ' ) || '–', kind: kind.replace( /^Ifc/, '' ), line: `${ parseFloat( style.strokeWidth ).toFixed( 2 ) } mm` } );

	}

	pageStyles.update( rows );

}

/** The section of the styles: the table of the page, the patterns of the stylesheet, and the stylesheet to download. */
function styleChoices(): HTMLElement[] {

	readStyles();
	void drawingStyle().then( ( style ) => patternStyles.update( style.patterns.map( ( id ) => ( { id, group: `Patterns of the stylesheet (${ style.patterns.length })`, fill: `url(#${ id })`, name: id, kind: `material-${ id }`, line: '' } ) ) ) );
	return [
		el( 'p', { class: 'Muted Small' }, 'The stylesheet of Bonsai (default.css), then the rules of Bonsai Web. A material named as a pattern takes that pattern.' ),
		pageStyles, patternStyles,
		el( 'div', { class: 'Row' },
			iconTool( 'download', 'Download the stylesheet: the one of Bonsai, then the rules of Bonsai Web', () => void drawingStyle().then( ( style ) => download( new Blob( [ style.css ], { type: 'text/css' } ), 'drawing.css' ) ), 'Stylesheet' ),
			iconTool( 'download', 'Download the patterns, markers and symbols that the stylesheet uses, in one SVG file', () => void drawingStyle().then( ( style ) => download( new Blob( [ `<svg xmlns="http://www.w3.org/2000/svg">\n${ style.defs }\n</svg>\n` ], { type: 'image/svg+xml' } ), 'drawing-defs.svg' ) ), 'Patterns' ),
		),
	];

}

const section = ( name: string, ...children: HTMLElement[] ): HTMLElement => el( 'section', { class: 'SideSection' }, el( 'h2', {}, name ), ...children );

function elementName( guid: string ): string {

	try {

		const element = file()?.byGuid( guid );
		return element ? String( element.get( 'Name' ) || element.isA() ) : guid;

	} catch {

		return guid;

	}

}

/** The keys that a label or a column can show, by class: loaded once, then the panel paints again. */
const keysOf = new Map<string, string[]>();
function keysFor( ifcClass: string ): string[] {

	const have = keysOf.get( ifcClass );
	if ( have ) return have;
	keysOf.set( ifcClass, [] );
	const current = file();
	if ( current ) void propertyKeys( current, ifcClass ).then( ( keys ) => {

		keysOf.set( ifcClass, keys );
		paintSide();

	} );
	return [];

}

const modelArea = ( points: DrawingPoint[] ): number => Math.abs( points.reduce( ( sum, p, i ) => {

	const q = points[ ( i + 1 ) % points.length ]!;
	return sum + p.x * q.y - q.x * p.y;

}, 0 ) / 2 );

function commentText( comment: DrawingAnnotation ): string {

	if ( comment.product ) return elementName( comment.product );
	if ( comment.kind === 'SYMBOL' ) return SYMBOL_NAMES[ comment.text ?? '' ] ?? comment.text ?? '';
	if ( comment.text !== null ) return comment.text;
	const [ a, b, c ] = comment.points;
	if ( comment.kind === 'DIMENSION' && a && b ) return comment.points.slice( 1 ).map( ( p, i ) => Math.round( Math.hypot( p.x - comment.points[ i ]!.x, p.y - comment.points[ i ]!.y ) * 1000 ) ).join( ' + ' ) + ' mm';
	if ( comment.kind === 'FILL_AREA' ) return `${ modelArea( comment.points ).toFixed( 2 ) } m²`;
	if ( comment.kind === 'ANGLE' && a && b && c ) {

		let angle = Math.abs( Math.atan2( c.y - b.y, c.x - b.x ) - Math.atan2( a.y - b.y, a.x - b.x ) ) * 180 / Math.PI;
		if ( angle > 180 ) angle = 360 - angle;
		return `${ + angle.toFixed( 1 ) }°`;

	}

	return '';

}

/** What the page shows: the classes of the elements that it can draw, with their count. */
function drawableClasses(): Array<[ string, number ]> {

	const current = file();
	if ( ! current ) return [];
	const counts = new Map<string, number>();
	for ( const element of current.byType( 'IfcProduct' ) ) {

		if ( ! element.get( 'Representation' ) || [ 'IfcOpeningElement', 'IfcSpace', 'IfcAnnotation', 'IfcVirtualElement', 'IfcGrid', 'IfcSpatialStructureElement' ].some( ( name ) => element.isA( name ) ) ) continue;
		counts.set( element.isA(), ( counts.get( element.isA() ) ?? 0 ) + 1 );

	}

	return [ ...counts.entries() ].sort( ( a, b ) => a[ 0 ].localeCompare( b[ 0 ] ) );

}

const classList = ( text: string | null ): string[] => ( text ?? '' ).split( ',' ).map( ( item ) => item.trim() ).filter( Boolean );

function paintSide(): void {

	const shown = drawing(), shownSheet = sheet(), shownSchedule = schedule(), shownImage = image(), current = file();
	const parts: HTMLElement[] = [];
	const comment = state.annotations.find( ( a ) => a.id === state.selected );
	const marked = ! comment && shown ? state.drawings.find( ( item ) => item.id === state.selected && item.id !== shown.id ) : undefined;

	if ( comment ) {

		const label = comment.product && current && elementExists( comment.product ) ? current.byGuid( comment.product ) : null;
		const shows = /^\{\{([^}]+)\}\}$/.exec( comment.text ?? '' )?.[ 1 ] ?? '';
		parts.push( section( label ? 'Label' : KIND_NAMES[ comment.kind ],
			...( label ? [
				labelled( 'Shows', choice( Object.fromEntries( [[ '', 'Text of my own' ], ...[ ...new Set( [ 'Name', ...keysFor( label.isA() ), ...( shows ? [ shows ] : [] ) ] ) ].map( ( key ) => [ key, columnName( key ) ] ) ] ), shows, ( key ) => {

					if ( key ) void edit( 'Change label', ( f ) => editAnnotation( f, comment.id, { text: `{{${ key }}}` } ), true );

				} ) ),
				el( 'p', { class: 'Muted Small' }, `Labels ${ elementName( comment.product! ) }. The label follows the model.` ),
			] : [] ),
			...( comment.text !== null && comment.kind !== 'SYMBOL' ? [ labelled( 'Text', input( comment.text, ( text ) => void edit( 'Change text', ( f ) => editAnnotation( f, comment.id, { text } ), true ) ) ) ] : [] ),
			...( comment.kind === 'SYMBOL' ? [ labelled( 'Symbol', choice( SYMBOL_NAMES, comment.text ?? 'NORTH', ( text ) => void edit( 'Change symbol', ( f ) => editAnnotation( f, comment.id, { text } ), true ) ) ) ] : [] ),
			...( comment.text === null ? [ el( 'p', { class: 'Value' }, commentText( comment ) ) ] : [] ),
			el( 'div', { class: 'Row' },
				iconTool( 'content_copy', 'Duplicate (Ctrl+D)', () => void duplicateSelected(), 'Duplicate' ),
				iconTool( 'delete', 'Delete (Del)', () => void removeSelected(), 'Delete' ),
			),
		) );

	} else if ( marked ) {

		parts.push( section( marked.name,
			el( 'p', { class: 'Muted Small' }, `The marker of ${ VIEWS[ marked.targetView ]?.toLowerCase() ?? 'drawing' } ${ marked.name }, at 1:${ marked.scale }.` ),
			el( 'div', { class: 'Row' },
				iconTool( 'open_in_new', 'Open its page (double-click the marker)', () => void goTo( { kind: 'drawing', id: marked.id, name: marked.name } ), 'Open' ),
				iconTool( 'delete', 'Delete this drawing', () => {

					if ( confirm( `Delete the page ${ marked.name } and its comments?` ) ) void edit( 'Delete page', ( f ) => removeDrawing( f, marked.id ), true );

				}, 'Delete' ),
			),
		) );

	} else if ( state.selected && current && elementExists( state.selected ) ) {

		const element = current.byGuid( state.selected );
		const facts: Array<[ string, string ]> = [[ 'Name', String( element.get( 'Name' ) ?? '' ) ], [ 'Class', element.isA() ], [ 'Type', String( element.get( 'ObjectType' ) ?? '' ) ], [ 'GlobalId', state.selected ]];
		parts.push( section( 'Element',
			el( 'dl', { class: 'Facts' }, ...facts.filter( ( [ , v ] ) => v ).flatMap( ( [ k, v ] ) => [ el( 'dt', {}, k ), el( 'dd', {}, v ) ] ) ),
			el( 'div', { class: 'Row' },
				iconTool( 'sell', 'Label this element', () => setTool( 'tag' ), 'Label' ),
				iconTool( 'view_in_ar', 'Show it in the 3D model', () => {

					select( context, [ state.selected! ] );
					setModel3d( true );

				}, 'Show in 3D' ),
			),
		) );

	}

	if ( shown ) {

		parts.push( section( `Comments (${ state.annotations.length })`, state.annotations.length
			? el( 'ul', { class: 'Comments' }, ...state.annotations.map( ( a ) => {

				const row = el( 'button', { type: 'button', onclick: () => selectItem( a.id ) },
					icon( a.product ? 'sell' : KIND_ICONS[ a.kind ] ), el( 'span', { class: 'CommentKind' }, a.product ? 'Label' : KIND_NAMES[ a.kind ] ), el( 'span', { class: 'CommentText' }, commentText( a ) ) );
				row.setAttribute( 'aria-current', String( a.id === state.selected ) );
				return el( 'li', {}, row );

			} ) )
			: el( 'p', { class: 'Muted' }, 'No comment yet. Choose a tool above the page.' ) ) );

		const hidden = new Set( classList( shown.exclude ) );
		const classes = drawableClasses();
		const setShown = ( name: string, on: boolean ): void => {

			const next = new Set( hidden );
			if ( on ) next.delete( name );
			else next.add( name );
			state.stale.add( shown.id );
			void edit( on ? `Show ${ plural( name ).toLowerCase() }` : `Hide ${ plural( name ).toLowerCase() }`, ( f ) => editDrawing( f, shown.id, { exclude: [ ...next ].join( ', ' ) || null } ) );

		};

		const reference = referenceOf( shown.id );
		parts.push( section( 'Page',
			labelled( 'Name', input( shown.name, ( name ) => void edit( 'Rename page', ( f ) => editDrawing( f, shown.id, { name } ), true ) ) ),
			el( 'div', { class: 'Pair' },
				labelled( 'Scale', choice( Object.fromEntries( [ ...new Set( [ ...SCALES, shown.scale ] ) ].sort( ( a, b ) => a - b ).map( ( n ) => [ String( n ), `1:${ n }` ] ) ), String( shown.scale ), ( value ) => {

					state.linework.delete( shown.id );
					void edit( 'Change scale', ( f ) => editDrawing( f, shown.id, { scale: Number( value ) } ) ).then( () => painting ).then( fitPage );

				} ) ),
				labelled( 'View', choice( VIEWS, shown.targetView, ( value ) => void edit( 'Change view', ( f ) => editDrawing( f, shown.id, { targetView: value as Drawing[ 'targetView' ] } ), true ) ) ),
			),
			el( 'p', { class: 'Muted Small' }, reference ? `On the sheet ${ reference.split( '/' )[ 1 ] }, as drawing ${ reference.split( '/' )[ 0 ] }.` : 'On no sheet yet. Drag its page onto a sheet, or make a sheet with New page.' ),
			...( shown.targetView === 'PLAN_VIEW' ? [ toggle( 'Room stamps: number, name and area', ! state.noRooms.has( shown.id ), ( on ) => {

				if ( on ) state.noRooms.delete( shown.id );
				else state.noRooms.add( shown.id );
				state.linework.delete( shown.id );
				void paintPage();

			} ) ] : [] ),
			toggle( 'Update with the model', state.auto, ( on ) => {

				state.auto = on;
				void paintPage();

			} ),
			toggle( 'Exact lines (slower)', state.exact, ( on ) => {

				state.exact = on;
				state.linework.clear();
				state.refLinework.clear();
				void paintPage();

			} ),
			...( state.slowCount ? [ toggle( `Slow shapes: ${ state.slowCount } curved fittings (seconds each)`, state.slow, ( on ) => {

				state.slow = on;
				state.linework.clear();
				state.refLinework.clear();
				state.thumbs.clear();
				void paintPage();

			} ) ] : [] ),
			...( state.linework.get( shown.id )?.skipped?.length ? [ el( 'p', { class: 'Muted Small' }, `${ state.linework.get( shown.id )!.skipped!.length } elements with slow shapes are left out of this drawing.` ) ] : [] ),
			el( 'div', { class: 'Row' },
				pressed( iconTool( 'crop', 'Crop: drag the edges of the drawing to show more or less of the model', () => setCropping( ! cropping ), 'Crop' ), cropping ),
				iconTool( 'fit_screen', 'Show all of the model again', () => fitToModel( shown ), 'Fit model' ),
				iconTool( 'refresh', 'Draw the lines again from the model', () => void paintPage( true ), 'Redraw' ),
				iconTool( 'content_cut', 'Show the cut in the 3D model', () => showCut( shown ), 'Show cut' ),
				iconTool( 'delete', 'Delete this page', () => {

					if ( confirm( `Delete the page ${ shown.name } and its comments?` ) ) void edit( 'Delete page', ( f ) => removeDrawing( f, shown.id ), true );

				}, 'Delete' ),
			),
		), section( 'Markers',
			...markerChoices( shown ),
		), section( 'Other models',
			...referenceChoices( shown ),
		), section( shown.splitOf ? 'Part' : 'Fit on sheets',
			...splitChoices( shown ),
		), section( 'Styles',
			...styleChoices(),
		), section( 'Shows',
			el( 'div', { class: 'Checks' }, ...classes.map( ( [ name, count ] ) => toggle( `${ plural( name ) } (${ count })`, ! hidden.has( name ), ( on ) => setShown( name, on ) ) ) ),
		) );

	}

	if ( shownImage ) {

		const reference = referenceOf( shownImage.id );
		parts.push( section( '3D view',
			el( 'dl', { class: 'Facts' }, el( 'dt', {}, 'File' ), el( 'dd', {}, shownImage.location ), el( 'dt', {}, 'On paper' ), el( 'dd', {}, `${ shownImage.width } × ${ shownImage.height } mm` ) ),
			...( imageUrls.has( shownImage.location ) ? [] : [ el( 'p', { class: 'Muted Small' }, 'The picture is not in this browser. Put the file at this path next to the IFC file, or take the snapshot again.' ) ] ),
			el( 'p', { class: 'Muted Small' }, reference ? `On the sheet ${ reference.split( '/' )[ 1 ] }, as drawing ${ reference.split( '/' )[ 0 ] }.` : 'On no sheet yet. Drag its page onto a sheet.' ),
			el( 'div', { class: 'Row' },
				iconTool( 'view_in_ar', 'Show the 3D model, to take another snapshot', () => setModel3d( true ), '3D model' ),
				iconTool( 'delete', 'Delete this 3D view', () => {

					if ( confirm( `Delete the 3D view ${ shownImage.name }?` ) ) void edit( 'Delete 3D view', ( f ) => removeImage( f, shownImage.id ), true );

				}, 'Delete' ),
			),
		) );

	}

	if ( shownSchedule && current ) {

		const keys = keysFor( shownSchedule.ifcClass );
		const change = ( label: string, changes: Partial<Omit<Schedule, 'id'>> ): void => void edit( label, ( f ) => editSchedule( f, shownSchedule.id, changes ), true );
		const move = ( i: number, by: number ): void => {

			const columns = [ ...shownSchedule.columns ];
			const [ item ] = columns.splice( i, 1 );
			columns.splice( i + by, 0, item! );
			change( 'Move column', { columns } );

		};

		const add = choice( Object.fromEntries( [[ '', 'Add a column…' ], ...keys.filter( ( key ) => ! shownSchedule.columns.includes( key ) ).map( ( key ) => [ key, `${ columnName( key ) }${ key.includes( '.' ) ? ` (${ key.split( '.' )[ 0 ] })` : '' }` ] ) ] ), '', ( key ) => {

			if ( key ) change( 'Add column', { columns: [ ...shownSchedule.columns, key ] } );

		} );
		parts.push( section( 'Schedule',
			labelled( 'Name', input( shownSchedule.name, ( name ) => change( 'Rename schedule', { name } ) ) ),
			labelled( 'Lists', choice( Object.fromEntries( [ ...new Set( [ shownSchedule.ifcClass, ...scheduleClasses().map( ( [ name ] ) => name ) ] ) ].map( ( name ) => [ name, plural( name ) ] ) ), shownSchedule.ifcClass, ( ifcClass ) => change( 'Change schedule', { ifcClass } ) ) ),
			toggle( 'Same rows as one, with a count', shownSchedule.group, ( group ) => change( 'Change schedule', { group } ) ),
			el( 'p', { class: 'Muted Small' }, referenceOf( shownSchedule.id ) ? `On the sheet ${ referenceOf( shownSchedule.id )!.split( '/' )[ 1 ] }.` : 'On no sheet yet. Drag its page onto a sheet.' ),
			el( 'div', { class: 'Row' }, iconTool( 'delete', 'Delete this schedule', () => {

				if ( confirm( `Delete the schedule ${ shownSchedule.name }?` ) ) void edit( 'Delete schedule', ( f ) => removeSchedule( f, shownSchedule.id ), true );

			}, 'Delete' ) ),
		), section( 'Columns',
			el( 'ul', { class: 'Columns' }, ...shownSchedule.columns.map( ( key, i ) => el( 'li', {},
				el( 'span', { class: 'ColumnName' }, columnName( key ), ...( key.includes( '.' ) ? [ el( 'small', {}, key.split( '.' )[ 0 ] ) ] : [] ) ),
				Object.assign( iconTool( 'arrow_upward', 'Move it to the left', () => move( i, - 1 ) ), { disabled: i === 0 } ),
				Object.assign( iconTool( 'arrow_downward', 'Move it to the right', () => move( i, 1 ) ), { disabled: i === shownSchedule.columns.length - 1 } ),
				iconTool( 'close', 'Remove the column', () => change( 'Remove column', { columns: shownSchedule.columns.filter( ( _, j ) => j !== i ) } ) ),
			) ) ),
			add,
		) );

	}

	if ( shownSheet ) {

		const titleData = titleOf( shownSheet.id );
		const changeTitle = ( key: 'project' | 'drawnBy' | 'date' ) => ( value: string ): void => {

			titleData[ key ] = value;
			void paintPage();

		};

		const revisions = state.revisions.get( shownSheet.id ) ?? [];
		const setRevisions = ( next: Revision[] ): void => {

			state.revisions.set( shownSheet.id, next );
			void paintPage().then( paintSide );

		};

		parts.push( section( 'Sheet',
			labelled( 'Title', input( shownSheet.name, ( name ) => void edit( 'Rename sheet', ( f ) => editSheet( f, shownSheet.id, { name } ), true ) ) ),
			labelled( 'Template', templateChoice( shownSheet ) ),
			...( state.templates.has( shownSheet.id ) ? [] : [ labelled( 'Paper', choice( Object.fromEntries( PAPERS.map( ( p ) => [ p.name, `${ p.name } (${ p.width } × ${ p.height } mm)` ] ) ), paperOf( shownSheet.id ).name, ( value ) => {

				state.papers.set( shownSheet.id, value );
				state.layouts.delete( shownSheet.id );
				void paintPage().then( fitPage );

			} ) ) ] ),
			labelled( 'Project', input( titleData.project, changeTitle( 'project' ) ) ),
			el( 'div', { class: 'Pair' }, labelled( 'Drawn by', input( titleData.drawnBy, changeTitle( 'drawnBy' ) ) ), labelled( 'Date', input( titleData.date, changeTitle( 'date' ) ) ) ),
		), section( 'On the sheet',
			...state.drawings.map( ( item ) => toggle( item.name, shownSheet.drawings.includes( item.id ), ( on ) => {

				if ( ! on ) state.layouts.get( shownSheet.id )?.delete( item.id );
				void edit( on ? 'Place on sheet' : 'Take off sheet', ( f ) => ( on ? addDrawingToSheet( f, shownSheet.id, item.id ) : removeDrawingFromSheet( f, shownSheet.id, item.id ) ), true );

			} ) ),
			...state.schedules.map( ( item ) => toggle( item.name, shownSheet.schedules.includes( item.id ), ( on ) => {

				if ( ! on ) state.layouts.get( shownSheet.id )?.delete( item.id );
				void edit( on ? 'Place on sheet' : 'Take off sheet', ( f ) => ( on ? addScheduleToSheet( f, shownSheet.id, item.id ) : removeScheduleFromSheet( f, shownSheet.id, item.id ) ), true );

			} ) ),
			...state.images.map( ( item ) => toggle( item.name, shownSheet.images.includes( item.id ), ( on ) => {

				if ( ! on ) state.layouts.get( shownSheet.id )?.delete( item.id );
				void edit( on ? 'Place on sheet' : 'Take off sheet', ( f ) => ( on ? addImageToSheet( f, shownSheet.id, item.id ) : removeImageFromSheet( f, shownSheet.id, item.id ) ), true );

			} ) ),
			el( 'p', { class: 'Muted Small' }, 'Drag a page from the left onto the sheet, or a drawing on the sheet to move it.' ),
			el( 'div', { class: 'Row' },
				iconTool( 'grid_view', 'Put the drawings in rows again', () => {

					state.layouts.delete( shownSheet.id );
					void paintPage();

				}, 'Arrange' ),
				iconTool( 'delete', 'Delete this sheet', () => {

					if ( confirm( `Delete the sheet ${ shownSheet.id }?` ) ) void edit( 'Delete sheet', ( f ) => removeSheet( f, shownSheet.id ), true );

				}, 'Delete sheet' ),
			),
		), section( `Revisions (${ revisions.length })`,
			...( revisions.length ? [ el( 'ul', { class: 'Revisions' }, ...revisions.map( ( revision, i ) => el( 'li', {},
				el( 'b', {}, revision.id ),
				input( revision.date, ( date ) => setRevisions( revisions.map( ( r, j ) => ( j === i ? { ...r, date } : r ) ) ) ),
				input( revision.description, ( description ) => setRevisions( revisions.map( ( r, j ) => ( j === i ? { ...r, description } : r ) ) ) ),
				iconTool( 'close', 'Remove this revision', () => setRevisions( revisions.filter( ( _, j ) => j !== i ) ) ),
			) ) ) ] : [ el( 'p', { class: 'Muted Small' }, 'The revisions show over the title block, the last one in it.' ) ] ),
			el( 'div', { class: 'Row' }, iconTool( 'add', 'Add a revision of this sheet, dated today', () => setRevisions( [ ...revisions, {
				id: String.fromCharCode( 65 + revisions.length ), date: new Date().toISOString().slice( 0, 10 ), description: revisions.length ? 'Changes' : 'First issue',
			} ] ), 'Add revision' ) ),
		) );

	}

	side.replaceChildren( ...parts );

}

// ALL TOGETHER

const busyNote = el( 'div', { class: 'Busy', hidden: true, role: 'status' } );
const welcome = el( 'div', { class: 'Welcome' },
	icon( 'architecture', 'WelcomeIcon' ),
	el( 'h1', {}, 'Drawings' ),
	el( 'p', {}, 'Open an IFC model to see its plans, sections and elevations as pages. Add dimensions, labels and comments, draw sections and details, list doors and windows in schedules, put it all on sheets, and print the set to PDF. Your file stays on this computer.' ),
	el( 'div', { class: 'Row Center' },
		el( 'button', { class: 'Btn Primary Big', type: 'button', onclick: () => fileInput.click() }, icon( 'folder_open' ), el( 'span', {}, 'Open IFC file' ) ),
		el( 'button', { class: 'Btn Big', type: 'button', onclick: () => void open( [ SAMPLE ] ) }, el( 'span', {}, 'Try the sample' ) ),
	),
);
const lookChoice = choice( RENDER_MODES, renderMode(), ( mode ) => void setShading( context, { mode: mode as RenderMode } ) );
lookChoice.classList.add( 'Look' );
tip( lookChoice, 'The look of the 3D model, and of its snapshots' );
const model3d = el( 'section', { class: 'Model3D' }, el( 'div', { class: 'PanelHead' }, el( 'span', {}, '3D model' ), el( 'span', { class: 'HeadTools' },
	lookChoice,
	iconTool( 'photo_camera', 'Take a snapshot of this view: a 3D view page that goes on sheets', () => void newSnapshot(), 'Snapshot' ),
	iconTool( 'close', 'Close the 3D model', () => setModel3d( false ) ),
) ), viewer );
const middle = el( 'main', { class: 'Middle' }, toolBar, toolHelp, desk, welcome, busyNote );
const app = el( 'div', { class: 'App' }, topBar, el( 'div', { class: 'Body' }, pagesPanel, middle, model3d, side ), editor, toastBox, fileInput, referenceInput, toolMenu );
document.body.append( app );

function paintChrome(): void {

	const current = file();
	const all = pages();
	const at = all.findIndex( ( item ) => pageKey( item ) === pageKey( state.page ) );
	const history = undoHistory( context );
	welcome.hidden = Boolean( current ) || Boolean( state.busy );
	busyNote.hidden = ! state.busy;
	busyNote.textContent = state.busy;
	app.classList.toggle( 'is-empty', ! current );
	app.classList.toggle( 'is-3d', state.model3d );
	app.dataset.tool = state.tool;
	title.textContent = state.page?.name ?? context.models.find( ( m ) => m.id === state.modelId )?.name ?? 'Drawings';
	if ( document.activeElement !== pageInput ) pageInput.value = at >= 0 ? String( at + 1 ) : '';
	pageCount.textContent = `/ ${ all.length }`;
	undoButton.disabled = ! history.undos.length;
	redoButton.disabled = ! history.redos.length;
	tip( undoButton, history.undos.length ? `Undo ${ history.undos.at( - 1 ) } (Ctrl+Z)` : 'Undo (Ctrl+Z)' );
	modelButton.setAttribute( 'aria-pressed', String( state.model3d ) );
	const onSheet = state.page?.kind === 'sheet';
	toolBar.hidden = ! drawing();
	paintTools();
	toolHelp.hidden = ! current || ! state.page;
	toolHelp.textContent = onSheet ? 'Drag a drawing to move it. Drag a page from the left onto the sheet to place it.'
		: schedule() ? 'Choose the columns at the right. Drag the schedule from the left onto a sheet to place it.'
			: TOOLS.find( ( t ) => t.tool === state.tool )?.help ?? '';
	paintThumbs();
	paintSide();

}

// an IFC edit, an undo or a redo changes the revision of the model: the linework can be stale
let revision = '';
subscribe( context, ( data ) => data.models.map( ( item ) => `${ item.id }:${ item.revision }:${ item.live }` ).join( ' ' ), ( now ) => {

	if ( revision && now !== revision && ! keepLinework ) for ( const id of state.linework.keys() ) state.stale.add( id );
	keepLinework = false;
	revision = now;
	void reread();

} );
// a click on an element in the 3D model selects it on the page
subscribe( context, ( data ) => data.active?.guid ?? null, ( guid ) => {

	if ( guid && guid !== state.selected ) {

		state.selected = guid;
		mark();
		paintSide();

	}

} );
paintChrome();

window.addEventListener( 'keydown', ( event ) => {

	const command = event.ctrlKey || event.metaKey;
	const key = event.key.toLowerCase();
	if ( command && key === 'f' ) {

		event.preventDefault();
		findInput.focus();
		findInput.select();
		return;

	}

	if ( event.defaultPrevented || isTyping() || event.altKey ) return;
	if ( event.key === ' ' ) {

		space = true;
		app.classList.add( 'is-space' );
		event.preventDefault();
		return;

	}

	if ( command ) {

		if ( key === 'z' ) void ( event.shiftKey ? redo( context ) : undo( context ) );
		else if ( key === 'y' ) void redo( context );
		else if ( key === 's' ) void save();
		else if ( key === 'o' ) fileInput.click();
		else if ( key === 'p' ) void print();
		else if ( key === 'd' ) void duplicateSelected();
		else if ( key === '=' || key === '+' ) zoomStep( true );
		else if ( key === '-' ) zoomStep( false );
		else if ( key === '0' ) fitPage();
		else if ( key === '1' ) setZoom( 1 );
		else return;

	} else if ( pending && ( key === 'enter' || key === 'backspace' ) ) {

		if ( key === 'enter' ) finishPending();
		else {

			pending.points.pop();
			if ( ! pending.points.length ) finishPending( false );
			else preview( `<path d="${ pathOf( pending.points, pending.tool === 'fill' ) }"/>` );

		}

	} else if ( key === 'escape' ) {

		finishPending( false );
		toolMenu.hidden = true;
		gesture = null;
		preview( '' );
		setTool( 'select' );
		selectItem( null );

	} else if ( key === 'delete' || key === 'backspace' ) void removeSelected();
	else if ( key === 'pageup' ) stepPage( - 1 );
	else if ( key === 'pagedown' ) stepPage( 1 );
	else {

		const spec = TOOLS.find( ( t ) => t.key === key );
		if ( ! spec ) return;
		setTool( spec.tool );

	}

	event.preventDefault();

} );
window.addEventListener( 'keyup', ( event ) => {

	if ( event.key === ' ' ) {

		space = false;
		app.classList.remove( 'is-space' );

	}

} );
new ResizeObserver( () => ( state.fit ? fitPage() : sizePage() ) ).observe( desk );

window.bonsai = { engine, context, lib, state, ready: true };

const sources = new URLSearchParams( location.search ).getAll( 'src' );
if ( sources.length ) await open( sources.map( ( src ) => new URL( src, location.href ).href ) );
