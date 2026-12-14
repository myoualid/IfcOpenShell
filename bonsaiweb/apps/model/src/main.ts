// This file was generated with the assistance of an AI coding tool.
//
// Bonsai Web Model: walls, slabs, columns, beams, doors and windows of types,
// as in Bonsai. It uses the authoring functions of the package
// (loadAuthoring, authorStep) and the widgets of @aeco-dev/bonsaiweb/gui.
//
//   header     the tools, the storey, undo and redo, open and save
//   library    the types by class, and the materials; a click on a type
//              makes it the type of its tool and opens it in the editor
//   view       the 3D view; a drawing tool draws on the plane of the storey
//   inspector  the selected element, or the type in the editor: its layers,
//              its profile, or its dimensions and constituents
//
// The tools: V select, W wall, S slab, C column, B beam, D door, N window,
// J join two walls. Esc ends a drawing. Points snap to 100 mm and to the
// ends of the walls; Shift snaps to nothing.
//
//   ?src=<address of an .ifc>   open this model; with none, the example house

import * as lib from '@aeco-dev/bonsaiweb';
import {
	attachUndo, authorStep, clashPointInViewer, createContext, createEngine, download, exportModel, fitAll, liveFile, loadAuthoring,
	loadModel, newModel, openLiveFile, redo, runOperation, select, subscribe, undo,
} from '@aeco-dev/bonsaiweb';
import type { AuthorEdit, Authoring, AuthoredElement, ElementType, MaterialInfo, StoreyInfo, Vec2 } from '@aeco-dev/bonsaiweb';
import { colorInput, dropdown, el, field, iconButton, isTyping, numberInput, spreadsheet, textInput } from '@aeco-dev/bonsaiweb/gui';
import { exampleHouse, starterLibrary } from './example.js';

declare global {

	interface Window { bonsai: Record<string, unknown> }

}

type Tool = 'select' | 'wall' | 'slab' | 'column' | 'beam' | 'door' | 'window' | 'join';
type Kind = Exclude<Tool, 'select' | 'join'>;

const TOOLS: Array<{ tool: Tool, icon: string, title: string, key: string }> = [
	{ tool: 'select', icon: 'arrow_selector_tool', title: 'Select', key: 'v' },
	{ tool: 'wall', icon: 'fence', title: 'Wall: click the start, then each corner', key: 'w' },
	{ tool: 'slab', icon: 'square', title: 'Slab: click each corner; click the first point or press Enter to close', key: 's' },
	{ tool: 'column', icon: 'view_column', title: 'Column: click a point', key: 'c' },
	{ tool: 'beam', icon: 'horizontal_rule', title: 'Beam: click the start and the end', key: 'b' },
	{ tool: 'door', icon: 'door_front', title: 'Door: click on a wall', key: 'd' },
	{ tool: 'window', icon: 'window', title: 'Window: click on a wall', key: 'n' },
	{ tool: 'join', icon: 'join', title: 'Join: click two walls, for an L or a T', key: 'j' },
];

/** The type classes of each tool, and the class of its first type. */
const CLASSES: Record<Kind, string[]> = {
	wall: [ 'IfcWallType' ],
	slab: [ 'IfcSlabType' ],
	column: [ 'IfcColumnType' ],
	beam: [ 'IfcBeamType', 'IfcMemberType' ],
	door: [ 'IfcDoorType' ],
	window: [ 'IfcWindowType' ],
};
const GROUPS: Array<{ kind: Kind, title: string }> = [
	{ kind: 'wall', title: 'Walls' }, { kind: 'slab', title: 'Slabs' }, { kind: 'column', title: 'Columns' },
	{ kind: 'beam', title: 'Beams' }, { kind: 'door', title: 'Doors' }, { kind: 'window', title: 'Windows' },
];
const kindOfClass = ( ifcClass: string ): Kind | null => ( GROUPS.find( ( group ) => CLASSES[ group.kind ].includes( ifcClass.endsWith( 'Type' ) ? ifcClass : `${ ifcClass }Type` ) )?.kind ?? null );

const GRID = 0.1;
const SNAP_PX = 12;

const mm = ( metres: number ): number => Math.round( metres * 1000 * 10 ) / 10;
const words = ( text: string ): string => text.replace( /^Ifc/, '' ).replace( /Type$/, ' type' );
const choices = ( values: string[] ): Record<string, string> => Object.fromEntries( values.map( ( value ) => [ value, value ] ) );
const hex = ( [ r, g, b ]: [ number, number, number ] ): string => `#${ [ r, g, b ].map( ( v ) => Math.round( v * 255 ).toString( 16 ).padStart( 2, '0' ) ).join( '' ) }`;
const rgb = ( text: string ): [ number, number, number ] => [ 1, 3, 5 ].map( ( i ) => parseInt( text.slice( i, i + 2 ), 16 ) / 255 ) as [ number, number, number ];

// THE CONTEXT

const viewer = el( 'div', { id: 'viewer' } );
const engine = await createEngine( viewer );
const context = createContext( engine );
attachUndo( context );
const author: Authoring = await loadAuthoring();

const state = {
	modelId: null as string | null,
	tool: 'select' as Tool,
	/** the type of each tool */
	active: {} as Partial<Record<Kind, string>>,
	storey: null as string | null,
	/** the type in the editor, when no element is selected */
	editing: null as string | null,
	layer: 0,
	constituent: 0,
	material: null as string | null,
	/** the points of the drawing, and the point under the pointer */
	points: [] as Vec2[],
	hover: null as Vec2 | null,
	/** join: the first wall */
	joinFirst: null as string | null,
	busy: '',
};

/** What the file has, read again after each edit. */
let types: ElementType[] = [];
let materials: MaterialInfo[] = [];
let storeys: StoreyInfo[] = [];
let walls: AuthoredElement[] = [];

const file = () => ( state.modelId ? liveFile( context, state.modelId ) : null );
const typeOf = ( guid: string | null | undefined ): ElementType | null => types.find( ( item ) => item.guid === guid ) ?? null;
const storey = (): StoreyInfo | null => storeys.find( ( item ) => item.guid === state.storey ) ?? storeys[ 0 ] ?? null;
const elevation = (): number => storey()?.elevation ?? 0;
const typesOf = ( kind: Kind ): ElementType[] => types.filter( ( item ) => CLASSES[ kind ].includes( item.ifcClass ) );
const activeType = ( kind: Kind ): ElementType | null => typeOf( state.active[ kind ] ) ?? typesOf( kind )[ 0 ] ?? null;

function selected(): AuthoredElement | null {

	const guid = context.selection[ 0 ];
	const ifc = file();
	if ( ! guid || ! ifc ) return null;
	try {

		const element = author.readElement( ifc, guid );
		return kindOfClass( element.ifcClass ) ? element : null;

	} catch {

		return null;

	}

}

function reread(): void {

	const ifc = file();
	if ( ! ifc ) return;
	types = author.readTypes( ifc );
	materials = author.readMaterials( ifc );
	storeys = author.readStoreys( ifc );
	walls = ifc.byType( 'IfcWall' ).map( ( wall ) => author.readElement( ifc, wall.get( 'GlobalId' ) as string ) );
	if ( ! storeys.some( ( item ) => item.guid === state.storey ) ) state.storey = storeys[ 0 ]?.guid ?? null;
	if ( state.editing && ! typeOf( state.editing ) ) state.editing = null;
	paint();

}

/** One edit: one undo step; the panels read the file again when its revision changes. */
async function edit<T extends AuthorEdit | string | void>( label: string, change: ( a: Authoring, ifc: NonNullable<ReturnType<typeof file>> ) => T ): Promise<T | undefined> {

	if ( ! state.modelId ) return undefined;
	try {

		return await authorStep( context, state.modelId, label, change );

	} catch ( error ) {

		alert( ( error as Error ).message );
		return undefined;

	}

}

// THE PLANE OF THE STOREY: a homography between the plan and the screen

type Matrix3 = number[];

/** The 3 by 3 matrix that sends each `from` point to its `to` point. */
function homography( from: Vec2[], to: Vec2[] ): Matrix3 | null {

	const rows: number[][] = [];
	from.forEach( ( [ x, y ], i ) => {

		const [ u, v ] = to[ i ]!;
		rows.push( [ x, y, 1, 0, 0, 0, - u * x, - u * y, u ] );
		rows.push( [ 0, 0, 0, x, y, 1, - v * x, - v * y, v ] );

	} );
	for ( let c = 0; c < 8; c ++ ) {

		let pivot = c;
		for ( let r = c + 1; r < 8; r ++ ) if ( Math.abs( rows[ r ]![ c ]! ) > Math.abs( rows[ pivot ]![ c ]! ) ) pivot = r;
		if ( Math.abs( rows[ pivot ]![ c ]! ) < 1e-12 ) return null;
		[ rows[ c ], rows[ pivot ] ] = [ rows[ pivot ]!, rows[ c ]! ];
		for ( let r = 0; r < 8; r ++ ) {

			if ( r === c ) continue;
			const f = rows[ r ]![ c ]! / rows[ c ]![ c ]!;
			for ( let k = c; k < 9; k ++ ) rows[ r ]![ k ]! -= f * rows[ c ]![ k ]!;

		}

	}

	return [ ...rows.map( ( row, i ) => row[ 8 ]! / row[ i ]! ), 1 ];

}

const applyH = ( h: Matrix3, [ x, y ]: Vec2 ): Vec2 => {

	const w = h[ 6 ]! * x + h[ 7 ]! * y + h[ 8 ]!;
	return [ ( h[ 0 ]! * x + h[ 1 ]! * y + h[ 2 ]! ) / w, ( h[ 3 ]! * x + h[ 4 ]! * y + h[ 5 ]! ) / w ];

};

/** A plan point on the screen, in the pixels of the view, or null behind the camera. */
function toScreen( [ x, y ]: Vec2, z = elevation() ): Vec2 | null {

	const at = clashPointInViewer( context, [ x, y, z ] );
	const p = at ? engine.viewer?.projectWorld( at ) : null;
	return p ? [ p.x, p.y ] : null;

}

/** The plan point under a point of the view, on the plane of the storey. */
function toPlan( screen: Vec2 ): Vec2 | null {

	// four plan points round the point of the plan under the middle of the view
	const centre = [ 0, 0 ];
	for ( const size of [ 20, 5, 1 ] ) {

		const plan: Vec2[] = [[ centre[ 0 ]! - size, centre[ 1 ]! - size ], [ centre[ 0 ]! + size, centre[ 1 ]! - size ], [ centre[ 0 ]! + size, centre[ 1 ]! + size ], [ centre[ 0 ]! - size, centre[ 1 ]! + size ]];
		const shown = plan.map( ( p ) => toScreen( p ) );
		if ( shown.some( ( p ) => ! p ) ) continue;
		const h = homography( shown as Vec2[], plan );
		if ( h ) return applyH( h, screen );

	}

	return null;

}

/** A point of the viewer in the coordinates of the model: the inverse of clashPointInViewer, a turn and a move. */
function toModel( point: [ number, number, number ] ): Vec2 | null {

	const o = clashPointInViewer( context, [ 0, 0, 0 ] );
	const x = clashPointInViewer( context, [ 1, 0, 0 ] );
	const y = clashPointInViewer( context, [ 0, 1, 0 ] );
	if ( ! o || ! x || ! y ) return null;
	const d = point.map( ( v, i ) => v - o[ i ]! );
	const dot = ( axis: number[] ): number => axis.reduce( ( sum, v, i ) => sum + ( v - o[ i ]! ) * d[ i ]!, 0 );
	return [ dot( x ), dot( y ) ];

}

/**
 * The plan point of a pointer event for a door, a window or a join: the
 * point on the face of the element under the pointer, when there is one, so
 * that a click on a wall above the floor finds the wall.
 */
async function surfacePoint( event: PointerEvent ): Promise<Vec2 | null> {

	const box = viewer.getBoundingClientRect();
	const hit = await engine.viewer?.pickSurface( event.clientX - box.left, event.clientY - box.top );
	return ( hit ? toModel( hit.point ) : null ) ?? planPoint( event );

}

const ON_WALLS: Tool[] = [ 'door', 'window', 'join' ];

/** The plan point of a pointer event, snapped to the ends of the walls or to the grid. */
function planPoint( event: PointerEvent ): Vec2 | null {

	const box = viewer.getBoundingClientRect();
	const screen: Vec2 = [ event.clientX - box.left, event.clientY - box.top ];
	const raw = toPlan( screen );
	if ( ! raw || event.shiftKey ) return raw;
	const ends = walls.filter( ( wall ) => wall.storey === storey()?.guid ).flatMap( ( wall ) => [ wall.start!, wall.end! ] ).concat( state.points );
	for ( const end of ends ) {

		const at = toScreen( end );
		if ( at && Math.hypot( at[ 0 ] - screen[ 0 ], at[ 1 ] - screen[ 1 ] ) < SNAP_PX ) return end;

	}

	return [ Math.round( raw[ 0 ] / GRID ) * GRID, Math.round( raw[ 1 ] / GRID ) * GRID ].map( ( v ) => Math.round( v * 1000 ) / 1000 ) as Vec2;

}

/** The wall nearest to a plan point on the storey, the distance along it, and its length. */
function wallAt( point: Vec2 ): { wall: AuthoredElement, along: number, length: number } | null {

	let best: { wall: AuthoredElement, along: number, length: number, off: number } | null = null;
	for ( const wall of walls.filter( ( item ) => item.storey === storey()?.guid ) ) {

		const [ sx, sy ] = wall.start!, [ ex, ey ] = wall.end!;
		const length = Math.hypot( ex - sx, ey - sy );
		const along = ( ( point[ 0 ] - sx ) * ( ex - sx ) + ( point[ 1 ] - sy ) * ( ey - sy ) ) / length;
		const off = Math.abs( ( point[ 0 ] - sx ) * ( ey - sy ) - ( point[ 1 ] - sy ) * ( ex - sx ) ) / length;
		const thickness = typeOf( wall.type )?.thickness ?? 0.2;
		if ( along < 0 || along > length || off > thickness / 2 + 0.3 ) continue;
		if ( ! best || off < best.off ) best = { wall, along, length, off };

	}

	return best;

}

/** Where a door or a window goes: its distance from the start of the wall, inside the wall. */
function fillingAt( point: Vec2, kind: 'door' | 'window' ): { wall: AuthoredElement, offset: number, width: number } | null {

	const found = wallAt( point );
	const width = activeType( kind )?.opening?.width ?? 1;
	if ( ! found || found.length < width + 0.1 ) return null;
	const offset = Math.min( Math.max( found.along - width / 2, 0.05 ), found.length - width - 0.05 );
	return { wall: found.wall, offset: Math.round( offset * 100 ) / 100, width };

}

// THE DRAWING TOOLS

async function place( point: Vec2, kind: Tool ): Promise<void> {

	const level = storey()?.guid;
	if ( kind === 'join' ) {

		const found = wallAt( point );
		if ( ! found ) return;
		if ( ! state.joinFirst || state.joinFirst === found.wall.guid ) {

			state.joinFirst = found.wall.guid;
			paint();
			return;

		}

		const first = state.joinFirst;
		state.joinFirst = null;
		await edit( 'Join walls', ( a, ifc ) => a.joinWalls( ifc, first, found.wall.guid ) );
		return;

	}

	if ( kind === 'select' ) return;
	const type = activeType( kind );
	if ( ! type ) return alert( `Add a ${ kind } type first` );
	if ( kind === 'column' ) {

		await edit( 'Add a column', ( a, ifc ) => a.addColumn( ifc, { type: type.guid, at: point, height: 3, storey: level } ) );

	} else if ( kind === 'door' || kind === 'window' ) {

		const at = fillingAt( point, kind );
		if ( ! at ) return;
		await edit( `Add a ${ kind }`, ( a, ifc ) => a.addFilling( ifc, { type: type.guid, wall: at.wall.guid, offset: at.offset } ) );

	} else if ( kind === 'wall' ) {

		const last = state.points.at( - 1 );
		if ( last && ( last[ 0 ] !== point[ 0 ] || last[ 1 ] !== point[ 1 ] ) ) {

			const before = walls.find( ( wall ) => wall.guid === previousWall );
			const made = await edit( 'Add a wall', ( a, ifc ) => {

				const wall = a.addWall( ifc, { type: type.guid, start: last, end: point, height: 3, storey: level } );
				// a wall drawn from the end of the last one joins it
				if ( before ) wall.changed.push( ...a.joinWalls( ifc, before.guid, wall.guid! ).changed );
				return wall;

			} );
			previousWall = made?.guid ?? null;

		}

		state.points = [ point ];

	} else if ( kind === 'beam' ) {

		const last = state.points[ 0 ];
		if ( ! last ) {

			state.points = [ point ];

		} else {

			state.points = [];
			await edit( 'Add a beam', ( a, ifc ) => a.addBeam( ifc, { type: type.guid, start: last, end: point, height: 3, storey: level } ) );

		}

	} else if ( kind === 'slab' ) {

		const first = state.points[ 0 ];
		if ( first && state.points.length > 2 && first[ 0 ] === point[ 0 ] && first[ 1 ] === point[ 1 ] ) await closeSlab();
		else state.points.push( point );

	}

	paint();

}

let previousWall: string | null = null;

async function closeSlab(): Promise<void> {

	const outline = state.points;
	const type = activeType( 'slab' );
	state.points = [];
	if ( type && outline.length > 2 ) await edit( 'Add a slab', ( a, ifc ) => a.addSlab( ifc, { type: type.guid, outline, storey: storey()?.guid } ) );

}

function useTool( tool: Tool ): void {

	state.tool = tool;
	state.points = [];
	state.joinFirst = null;
	previousWall = null;
	paint();

}

// a click in a drawing tool draws; a drag turns the view
let down: { x: number, y: number } | null = null;
viewer.addEventListener( 'pointerdown', ( event ) => {

	down = event.button === 0 ? { x: event.clientX, y: event.clientY } : null;

}, true );
viewer.addEventListener( 'pointerup', ( event ) => {

	const click = down && Math.hypot( event.clientX - down.x, event.clientY - down.y ) < 5;
	down = null;
	if ( ! click || state.tool === 'select' ) return;
	event.stopPropagation();
	const tool = state.tool;
	void ( ON_WALLS.includes( tool ) ? surfacePoint( event ) : Promise.resolve( planPoint( event ) ) ).then( ( point ) => point && place( point, tool ) );

}, true );
viewer.addEventListener( 'click', ( event ) => {

	if ( state.tool !== 'select' ) event.stopPropagation();

}, true );
viewer.addEventListener( 'pointermove', ( event ) => {

	if ( state.tool === 'select' ) return;
	if ( ON_WALLS.includes( state.tool ) ) {

		void surfacePoint( event ).then( ( point ) => {

			state.hover = point;
			paintOverlay();

		} );
		return;

	}

	state.hover = planPoint( event );
	paintOverlay();

} );
viewer.addEventListener( 'pointerleave', () => {

	state.hover = null;
	paintOverlay();

} );

// THE PAGE

const overlay = document.createElementNS( 'http://www.w3.org/2000/svg', 'svg' );
overlay.classList.add( 'Overlay' );

const toolButtons = new Map( TOOLS.map( ( item ) => [ item.tool, iconButton( item.icon, `${ item.title } (${ item.key.toUpperCase() })`, () => useTool( item.tool ) ) ] ) );
const storeyChoice = dropdown( {}, '', ( guid ) => {

	state.storey = guid;
	state.points = [];
	paint();

} );
const fileInput = el( 'input', { type: 'file', accept: '.ifc', hidden: true } );
fileInput.addEventListener( 'change', () => {

	const chosen = fileInput.files?.[ 0 ];
	fileInput.value = '';
	if ( chosen ) void open( chosen );

} );
const hint = el( 'div', { class: 'Hint' } );
const busyNote = el( 'div', { class: 'Busy' } );

const header = el( 'header', { class: 'Top' },
	el( 'div', { class: 'Brand' }, el( 'img', { src: '../files/favicon.png', alt: '' } ), 'Bonsai Web Model' ),
	el( 'div', { class: 'Tools' }, ...toolButtons.values() ),
	el( 'div', { class: 'Inline' }, 'Storey', storeyChoice, iconButton( 'add', 'Add a storey above the top one', () => void addStorey() ) ),
	el( 'div', { class: 'Grow' } ),
	iconButton( 'undo', 'Undo (Ctrl+Z)', () => void undo( context ) ),
	iconButton( 'redo', 'Redo (Ctrl+Y)', () => void redo( context ) ),
	iconButton( 'note_add', 'New model', () => void startNew( false ) ),
	iconButton( 'folder_open', 'Open an IFC file', () => fileInput.click() ),
	iconButton( 'download', 'Save the IFC file', () => void save() ),
);
const library = el( 'aside', { class: 'Library' } );
const inspector = el( 'aside', { class: 'Inspector' } );
document.body.append( el( 'div', { class: 'App' }, header, library, el( 'main', { class: 'View' }, viewer, overlay, hint, busyNote ), inspector, fileInput ) );

async function addStorey(): Promise<void> {

	const top = storeys.at( - 1 );
	const elevation = ( top?.elevation ?? 0 ) + 3;
	const guid = await edit( 'Add a storey', ( a, ifc ) => a.addStorey( ifc, { name: `Level ${ storeys.length }`, elevation } ) );
	if ( guid ) state.storey = guid;

}

async function save(): Promise<void> {

	if ( ! state.modelId ) return;
	const blob = await exportModel( context, state.modelId, 'ifc' );
	if ( blob ) download( blob, blob.name );

}

// THE LIBRARY: the types by tool, and the materials

const materialSheet = spreadsheet<MaterialInfo>( [], {
	key: ( row ) => row.name,
	numbers: false,
	columns: [
		{ key: 'color', title: '', width: '36px', sortable: false, render: ( row ) => {

			const input = colorInput( row.color ? hex( row.color ) : '#cccccc' );
			input.addEventListener( 'change', () => void edit( 'Material colour', ( a, ifc ) => a.editMaterial( ifc, row.name, { color: rgb( input.value ) } ) ) );
			return input;

		} },
		{ key: 'name', title: 'Material', edit: 'text' },
		{ key: 'category', title: 'Category', edit: 'text', width: '90px' },
		{ key: 'uses', title: 'Uses', align: 'end', width: '48px' },
	],
	onSelect: ( key ) => {

		state.material = key;

	},
	onEdit: ( key, column, value ) => void edit( 'Edit a material', ( a, ifc ) => a.editMaterial( ifc, key, { [ column ]: String( value ) } ) ),
} );

async function addType( kind: Kind ): Promise<void> {

	const ifcClass = CLASSES[ kind ][ 0 ]!;
	const name = `New ${ words( ifcClass ).replace( / type$/, '' ).toLowerCase() } type ${ typesOf( kind ).length + 1 }`;
	const guid = await edit( 'Add a type', ( a, ifc ) => a.addType( ifc, { ifcClass, name } ) );
	if ( guid ) pickType( kind, guid );

}

function pickType( kind: Kind, guid: string ): void {

	state.active[ kind ] = guid;
	state.editing = guid;
	state.layer = 0;
	state.constituent = 0;
	if ( context.selection.length ) void runOperation( context, select, [] );
	paint();

}

function paintLibrary(): void {

	const groups = GROUPS.map( ( { kind, title } ) => el( 'section', { class: 'Group' },
		el( 'div', { class: 'Group-head' }, el( 'span', {}, title ), iconButton( 'add', `Add a ${ kind } type`, () => void addType( kind ) ) ),
		...typesOf( kind ).map( ( type ) => {

			const row = el( 'button', { class: `Type${ activeType( kind )?.guid === type.guid ? ' is-active' : '' }${ state.editing === type.guid ? ' is-editing' : '' }`, title: `${ words( type.ifcClass ) }: ${ type.count } elements` },
				el( 'span', { class: 'Grow' }, type.name || 'Unnamed' ),
				el( 'span', { class: 'Muted' }, type.kind === 'layers' ? `${ mm( type.thickness ) } mm` : type.profile?.name ?? ( type.opening ? `${ mm( type.opening.width ) } × ${ mm( type.opening.height ) }` : '' ) ),
				el( 'span', { class: 'Count' }, String( type.count ) ) );
			row.addEventListener( 'click', () => pickType( kind, type.guid ) );
			return row;

		} ) ) );
	materialSheet.update( materials );
	library.replaceChildren( el( 'h2', {}, 'Types' ), ...groups,
		el( 'div', { class: 'Group-head' }, el( 'span', {}, 'Materials' ),
			iconButton( 'add', 'Add a material', () => void edit( 'Add a material', ( a, ifc ) => void a.addMaterial( ifc, { name: `Material ${ materials.length + 1 }`, color: [ 0.8, 0.8, 0.8 ] } ) ) ),
			iconButton( 'delete', 'Remove the selected material (when nothing uses it)', () => {

				const name = state.material;
				if ( name ) void edit( 'Remove a material', ( a, ifc ) => a.removeMaterial( ifc, name ) );

			} ) ),
		materialSheet );

}

// THE INSPECTOR: the selected element, or the type in the editor

const number = ( value: number, onChange: ( value: number ) => void, step = 1 ): HTMLInputElement => {

	const input = numberInput( value, step );
	input.addEventListener( 'change', () => {

		if ( input.value !== '' && Number.isFinite( Number( input.value ) ) ) onChange( Number( input.value ) );

	} );
	return input;

};

const text = ( value: string, onChange: ( value: string ) => void ): HTMLInputElement => {

	const input = textInput( value );
	input.addEventListener( 'change', () => onChange( input.value ) );
	return input;

};

const materialChoice = ( value: string, onChange: ( value: string ) => void ): HTMLSelectElement => dropdown( choices( materials.map( ( item ) => item.name ) ), value, onChange );

function elementPanel( element: AuthoredElement ): HTMLElement[] {

	const kind = kindOfClass( element.ifcClass )!;
	const guid = element.guid;
	const rows: HTMLElement[] = [
		field( 'Type', dropdown( Object.fromEntries( typesOf( kind ).map( ( type ) => [ type.guid, type.name ] ) ), element.type ?? '', ( type ) => void edit( 'Change the type', ( a, ifc ) => a.setElementType( ifc, guid, type ) ) ) ),
		field( 'Storey', el( 'span', { class: 'Value' }, storeys.find( ( item ) => item.guid === element.storey )?.name ?? '' ) ),
	];
	if ( element.start && element.end && element.ifcClass === 'IfcWall' ) {

		const move = ( which: 'start' | 'end', axis: 0 | 1 ) => ( value: number ): void => {

			const point = [ ...element[ which ]! ] as Vec2;
			point[ axis ] = value / 1000;
			void edit( 'Move a wall', ( a, ifc ) => a.editWall( ifc, guid, { [ which ]: point } ) );

		};

		rows.push(
			field( 'Start X, Y (mm)', el( 'div', { class: 'Pair' }, number( mm( element.start[ 0 ] ), move( 'start', 0 ) ), number( mm( element.start[ 1 ] ), move( 'start', 1 ) ) ) ),
			field( 'End X, Y (mm)', el( 'div', { class: 'Pair' }, number( mm( element.end[ 0 ] ), move( 'end', 0 ) ), number( mm( element.end[ 1 ] ), move( 'end', 1 ) ) ) ),
			field( 'Length (mm)', el( 'span', { class: 'Value' }, String( mm( Math.hypot( element.end[ 0 ] - element.start[ 0 ], element.end[ 1 ] - element.start[ 1 ] ) ) ) ) ),
		);

	}

	if ( element.height !== undefined ) rows.push( field( element.ifcClass === 'IfcBeam' || element.ifcClass === 'IfcMember' ? 'Top above the storey (mm)' : 'Height (mm)', number( mm( element.height ), ( value ) => void edit( 'Change the height', ( a, ifc ) => a.setHeight( ifc, guid, value / 1000 ) ) ) ) );
	if ( element.at ) rows.push( field( 'At X, Y (mm)', el( 'span', { class: 'Value' }, `${ mm( element.at[ 0 ] ) }, ${ mm( element.at[ 1 ] ) }` ) ) );
	if ( element.outline ) rows.push( field( 'Outline', el( 'span', { class: 'Value' }, `${ element.outline.length } corners` ) ) );
	if ( element.offset !== undefined ) rows.push( field( 'From the start of the wall (mm)', number( mm( element.offset ), ( value ) => void edit( 'Move along the wall', ( a, ifc ) => a.moveFilling( ifc, guid, value / 1000 ) ) ) ) );
	return [
		el( 'div', { class: 'Inspector-head' }, el( 'div', { class: 'Grow' }, el( 'h2', {}, words( element.ifcClass ) ), el( 'div', { class: 'Muted Mono' }, guid ) ),
			iconButton( 'edit', 'Edit the type', () => element.type && pickType( kind, element.type ) ),
			iconButton( 'delete', 'Delete (Del)', () => void remove() ) ),
		el( 'div', { class: 'Form' }, ...rows ),
	];

}

async function remove(): Promise<void> {

	const guids = [ ...context.selection ];
	await runOperation( context, select, [] );
	if ( guids.length ) await edit( 'Delete', ( a, ifc ) => {

		const all: AuthorEdit = { guid: null, changed: [], removed: [] };
		for ( const guid of guids ) {

			try {

				const done = a.removeElement( ifc, guid );
				all.changed.push( ...done.changed );
				all.removed.push( ...done.removed );

			} catch { /* removed with its wall already */ }

		}

		return all;

	} );

}

function typePanel( type: ElementType ): HTMLElement[] {

	const guid = type.guid;
	const parts: HTMLElement[] = [
		el( 'div', { class: 'Inspector-head' }, el( 'div', { class: 'Grow' }, el( 'h2', {}, words( type.ifcClass ) ), el( 'div', { class: 'Muted' }, `${ type.count } element${ type.count === 1 ? '' : 's' }` ) ),
			iconButton( 'content_copy', 'Duplicate the type', () => void duplicate( type ) ),
			iconButton( 'delete', 'Remove the type (when no element uses it)', () => void edit( 'Remove a type', ( a, ifc ) => a.removeType( ifc, guid ) ) ) ),
		el( 'div', { class: 'Form' },
			field( 'Name', text( type.name, ( name ) => void edit( 'Rename a type', ( a, ifc ) => a.editType( ifc, guid, { name } ) ) ) ),
			field( 'Predefined type', text( type.predefinedType, ( predefinedType ) => void edit( 'Predefined type', ( a, ifc ) => a.editType( ifc, guid, { predefinedType } ) ) ) ) ),
	];
	if ( type.kind === 'layers' ) parts.push( ...layersPanel( type ) );
	if ( type.kind === 'profile' && type.profile ) parts.push( ...profilePanel( type ) );
	if ( type.kind === 'opening' ) parts.push( ...openingPanel( type ) );
	return parts;

}

async function duplicate( type: ElementType ): Promise<void> {

	const copy = await edit( 'Duplicate a type', ( a, ifc ) => a.duplicateType( ifc, type.guid ) );
	const kind = kindOfClass( type.ifcClass );
	if ( copy && kind ) pickType( kind, copy );

}

interface LayerRow { id: string, index: number, name: string, material: string, thickness: number }

function layersPanel( type: ElementType ): HTMLElement[] {

	const guid = type.guid;
	const rows: LayerRow[] = type.layers.map( ( layer, index ) => ( { id: String( index ), index, name: layer.name, material: layer.material, thickness: mm( layer.thickness ) } ) );
	const sheet = spreadsheet<LayerRow>( rows, {
		selected: String( state.layer ),
		columns: [
			{ key: 'name', title: 'Layer', edit: 'text' },
			{ key: 'material', title: 'Material', edit: choices( materials.map( ( item ) => item.name ) ) },
			{ key: 'thickness', title: 'mm', edit: 'number', align: 'end', width: '64px' },
		],
		onSelect: ( key ) => {

			state.layer = Number( key );

		},
		onEdit: ( key, column, value ) => void edit( 'Edit a layer', ( a, ifc ) => a.editLayer( ifc, guid, Number( key ), column === 'thickness' ? { thickness: Number( value ) / 1000 } : { [ column ]: String( value ) } ) ),
	} );
	const move = ( by: number ): void => {

		const to = state.layer + by;
		if ( to < 0 || to >= rows.length ) return;
		const from = state.layer;
		state.layer = to;
		void edit( 'Move a layer', ( a, ifc ) => a.moveLayer( ifc, guid, from, to ) );

	};

	return [
		el( 'div', { class: 'Section-head' }, el( 'span', { class: 'Grow' }, `Layers, outside first · ${ mm( type.thickness ) } mm` ),
			iconButton( 'arrow_upward', 'Move the layer out', () => move( - 1 ) ),
			iconButton( 'arrow_downward', 'Move the layer in', () => move( 1 ) ),
			iconButton( 'delete', 'Remove the layer', () => void edit( 'Remove a layer', ( a, ifc ) => a.removeLayer( ifc, guid, state.layer ) ) ),
			iconButton( 'add', 'Add a layer', () => void edit( 'Add a layer', ( a, ifc ) => a.addLayer( ifc, guid, { material: materials[ 0 ]?.name ?? 'Concrete', thickness: 0.05 } ) ) ) ),
		sheet,
		layerDiagram( type ),
	];

}

/** The layers across the wall or the slab, to scale, in the colours of their materials. */
function layerDiagram( type: ElementType ): HTMLElement {

	const total = type.thickness || 1;
	return el( 'div', { class: 'Layers' }, ...type.layers.map( ( layer, index ) => {

		const color = materials.find( ( item ) => item.name === layer.material )?.color;
		return el( 'div', { class: `Layer${ index === state.layer ? ' is-on' : '' }`, title: `${ layer.name || layer.material }: ${ mm( layer.thickness ) } mm`, style: { flex: String( layer.thickness / total ), background: color ? hex( color ) : '#888' } } );

	} ) );

}

function profilePanel( type: ElementType ): HTMLElement[] {

	const guid = type.guid;
	const profile = type.profile!;
	return [
		el( 'div', { class: 'Section-head' }, el( 'span', { class: 'Grow' }, 'Profile' ) ),
		el( 'div', { class: 'Form' },
			field( 'Shape', dropdown( Object.fromEntries( Object.keys( author.PROFILE_PARAMS ).map( ( key ) => [ key, words( key ).replace( /ProfileDef$/, '' ) ] ) ), profile.ifcClass, ( ifcClass ) => {

				// a new shape starts from dimensions that fit the old one
				const size = Math.max( ...Object.values( profile.params ), 0.2 );
				const params = Object.fromEntries( author.PROFILE_PARAMS[ ifcClass ]!.map( ( key ) => [ key, /Thickness/.test( key ) ? size / 20 : /Radius/.test( key ) ? size / 2 : size ] ) );
				void edit( 'Change the profile', ( a, ifc ) => a.setProfile( ifc, guid, { ifcClass, params } ) );

			} ) ),
			field( 'Name', text( profile.name, ( name ) => void edit( 'Rename the profile', ( a, ifc ) => a.setProfile( ifc, guid, { name } ) ) ) ),
			...( author.PROFILE_PARAMS[ profile.ifcClass ] ?? [] ).map( ( key ) => field( `${ key } (mm)`, number( mm( profile.params[ key ] ?? 0 ), ( value ) => void edit( 'Edit the profile', ( a, ifc ) => a.setProfile( ifc, guid, { params: { [ key ]: value / 1000 } } ) ), 0.1 ) ) ),
			field( 'Material', materialChoice( profile.material, ( material ) => void edit( 'Profile material', ( a, ifc ) => a.setProfile( ifc, guid, { material } ) ) ) ),
		),
	];

}

interface ConstituentRow { id: string, name: string, material: string, fraction: number | null }

function openingPanel( type: ElementType ): HTMLElement[] {

	const guid = type.guid;
	const opening = type.opening!;
	const door = type.ifcClass === 'IfcDoorType';
	const set = ( changes: Record<string, number | string> ): void => void edit( 'Edit the opening', ( a, ifc ) => a.setOpening( ifc, guid, changes ) );
	const sheet = spreadsheet<ConstituentRow>( type.constituents.map( ( item, index ) => ( { id: String( index ), ...item } ) ), {
		selected: String( state.constituent ),
		columns: [
			{ key: 'name', title: 'Constituent', edit: 'text' },
			{ key: 'material', title: 'Material', edit: choices( materials.map( ( item ) => item.name ) ) },
			{ key: 'fraction', title: 'Fraction', edit: 'number', align: 'end', width: '64px' },
		],
		onSelect: ( key ) => {

			state.constituent = Number( key );

		},
		onEdit: ( key, column, value ) => void edit( 'Edit a constituent', ( a, ifc ) => a.editConstituentOf( ifc, guid, Number( key ), column === 'fraction' ? { fraction: value === '' ? null : Number( value ) } : { [ column ]: String( value ) } ) ),
	} );
	return [
		el( 'div', { class: 'Section-head' }, el( 'span', { class: 'Grow' }, door ? 'Door' : 'Window' ) ),
		el( 'div', { class: 'Form' },
			field( 'Width (mm)', number( mm( opening.width ), ( value ) => set( { width: value / 1000 } ) ) ),
			field( 'Height (mm)', number( mm( opening.height ), ( value ) => set( { height: value / 1000 } ) ) ),
			field( 'Sill (mm)', number( mm( opening.sill ), ( value ) => set( { sill: value / 1000 } ) ) ),
			field( door ? 'Operation' : 'Partitioning', dropdown( choices( door ? author.DOOR_OPERATIONS : Object.keys( author.WINDOW_PARTITIONS ) ), opening.operation, ( operation ) => set( { operation } ) ) ),
		),
		el( 'div', { class: 'Section-head' }, el( 'span', { class: 'Grow' }, 'Constituents' ),
			iconButton( 'delete', 'Remove the constituent', () => void edit( 'Remove a constituent', ( a, ifc ) => a.removeConstituentOf( ifc, guid, state.constituent ) ) ),
			iconButton( 'add', 'Add a constituent', () => void edit( 'Add a constituent', ( a, ifc ) => a.addConstituentOf( ifc, guid, { name: 'Part', material: materials[ 0 ]?.name ?? 'Timber', fraction: null } ) ) ) ),
		sheet,
	];

}

function paintInspector(): void {

	const element = selected();
	const type = typeOf( state.editing );
	if ( element ) inspector.replaceChildren( ...elementPanel( element ) );
	else if ( type ) inspector.replaceChildren( ...typePanel( type ) );
	else inspector.replaceChildren( el( 'div', { class: 'Empty' }, el( 'h2', {}, 'Nothing selected' ), el( 'p', { class: 'Muted' }, 'Select an element in the view, or a type in the library. Pick a tool to draw: the type of the tool is the one marked in the library.' ) ) );

}

// PAINT

function paintOverlay(): void {

	const box = viewer.getBoundingClientRect();
	overlay.setAttribute( 'viewBox', `0 0 ${ box.width } ${ box.height }` );
	const svg = ( tag: string, attributes: Record<string, string | number> ): SVGElement => {

		const node = document.createElementNS( 'http://www.w3.org/2000/svg', tag );
		for ( const [ key, value ] of Object.entries( attributes ) ) node.setAttribute( key, String( value ) );
		return node;

	};

	const shapes: SVGElement[] = [];
	const line = ( points: Vec2[], className: string ): void => {

		const shown = points.map( ( p ) => toScreen( p ) );
		if ( shown.some( ( p ) => ! p ) || shown.length < 2 ) return;
		shapes.push( svg( 'polyline', { points: shown.map( ( p ) => p!.join( ',' ) ).join( ' ' ), class: className } ) );

	};

	const label = ( at: Vec2, words: string ): void => {

		const p = toScreen( at );
		if ( ! p ) return;
		const node = svg( 'text', { x: p[ 0 ] + 12, y: p[ 1 ] - 12, class: 'Label' } );
		node.textContent = words;
		shapes.push( node );

	};

	const hover = state.hover;
	const tool = state.tool;
	if ( hover && tool !== 'select' ) {

		const p = toScreen( hover );
		if ( p ) shapes.push( svg( 'circle', { cx: p[ 0 ], cy: p[ 1 ], r: 4, class: 'Snap' } ) );
		const last = state.points.at( - 1 );
		if ( ( tool === 'wall' || tool === 'beam' ) && last ) {

			line( [ last, hover ], 'Draft' );
			label( hover, `${ mm( Math.hypot( hover[ 0 ] - last[ 0 ], hover[ 1 ] - last[ 1 ] ) ) } mm` );

		} else if ( tool === 'slab' && state.points.length ) {

			line( [ ...state.points, hover, state.points[ 0 ]! ], 'Draft' );

		} else if ( tool === 'door' || tool === 'window' || tool === 'join' ) {

			const at = tool === 'join' ? wallAt( hover ) : fillingAt( hover, tool );
			if ( at ) {

				const [ sx, sy ] = at.wall.start!, [ ex, ey ] = at.wall.end!;
				const length = Math.hypot( ex - sx, ey - sy );
				const along = ( d: number ): Vec2 => [ sx + ( ex - sx ) * d / length, sy + ( ey - sy ) * d / length ];
				if ( 'offset' in at ) {

					line( [ along( at.offset ), along( at.offset + at.width ) ], 'Draft Thick' );
					label( hover, `${ mm( at.offset ) } mm from the start` );

				} else line( [ at.wall.start!, at.wall.end! ], 'Draft Thick' );

			}

		} else {

			label( hover, `${ mm( hover[ 0 ] ) }, ${ mm( hover[ 1 ] ) }` );

		}

	}

	const first = walls.find( ( wall ) => wall.guid === state.joinFirst );
	if ( tool === 'join' && first ) line( [ first.start!, first.end! ], 'Picked' );
	overlay.replaceChildren( ...shapes );

}

const HINTS: Record<Tool, string> = {
	select: 'Click an element to select it. Drag to turn the view.',
	wall: 'Click the start, then each corner. Esc ends the wall. Shift: no snap.',
	slab: 'Click each corner. Click the first point or press Enter to close.',
	column: 'Click a point to place a column.',
	beam: 'Click the start, then the end of the beam.',
	door: 'Click on a wall to put a door in it.',
	window: 'Click on a wall to put a window in it.',
	join: 'Click two walls: their ends join in an L or a T.',
};

function paint(): void {

	for ( const [ tool, item ] of toolButtons ) item.classList.toggle( 'is-active', tool === state.tool );
	storeyChoice.replaceChildren( ...storeys.map( ( item ) => el( 'option', { value: item.guid }, `${ item.name } (${ mm( item.elevation ) })` ) ) );
	storeyChoice.value = storey()?.guid ?? '';
	const kind = state.tool === 'select' || state.tool === 'join' ? null : state.tool;
	hint.textContent = kind ? `${ activeType( kind )?.name ?? `No ${ kind } type` } · ${ HINTS[ state.tool ] }` : HINTS[ state.tool ];
	busyNote.hidden = ! state.busy;
	busyNote.textContent = state.busy;
	paintLibrary();
	paintInspector();
	paintOverlay();

}

// THE MODEL

async function busy<T>( note: string, work: () => Promise<T> ): Promise<T> {

	state.busy = note;
	paint();
	try {

		return await work();

	} finally {

		state.busy = '';
		paint();

	}

}

/** A new model; with `example`, the starter library and the example house in it. */
async function startNew( example: boolean ): Promise<void> {

	await busy( 'Making the model…', async () => {

		for ( const model of [ ...context.models ] ) await runOperation( context, lib.removeModel, model.id );
		const { modelId } = await runOperation( context, newModel );
		state.modelId = modelId;
		state.editing = null;
		state.active = {};
		// one undo step; the edit gives every product, so the view draws them all
		await edit( example ? 'Example house' : 'Starter library', ( a, ifc ) => {

			if ( example ) exampleHouse( a, ifc );
			else starterLibrary( a, ifc );
			return { guid: null, changed: ifc.byType( 'IfcProduct' ).map( ( item ) => String( item.get( 'GlobalId' ) ) ), removed: [] };

		} );
		reread();
		await runOperation( context, fitAll );
		// from the front: the door and the porch
		engine.viewer?.setCamera( { yaw: 225 } );

	} );

}

async function open( source: globalThis.File | string ): Promise<void> {

	await busy( `Opening ${ typeof source === 'string' ? decodeURIComponent( source.split( '/' ).pop() ?? '' ) : source.name }…`, async () => {

		for ( const model of [ ...context.models ] ) await runOperation( context, lib.removeModel, model.id );
		const { modelIds } = await loadModel( context, source );
		const id = modelIds[ 0 ] ?? null;
		if ( id ) await openLiveFile( context, id );
		state.modelId = id;
		state.editing = null;
		state.active = {};
		reread();
		await runOperation( context, fitAll );

	} );

}

// an edit, an undo or a redo changes the revision of the model; a click changes the selection
subscribe( context, ( data ) => data.models.map( ( item ) => `${ item.id }:${ item.revision }:${ item.live }` ).join( ' ' ), () => reread() );
subscribe( context, ( data ) => data.selection.join( ' ' ), () => {

	// the viewer selects on each click; a click of a drawing tool draws and selects nothing
	if ( context.selection.length && state.tool !== 'select' ) return void runOperation( context, select, [] );
	if ( context.selection.length ) state.editing = null;
	paint();

} );
// the overlay follows the camera
let camera = '';
const follow = (): void => {

	const now = JSON.stringify( engine.viewer?.getCamera() ?? null );
	if ( now !== camera && state.tool !== 'select' ) paintOverlay();
	camera = now;
	requestAnimationFrame( follow );

};

requestAnimationFrame( follow );

// the capture phase: the viewer has keys of its own, and these keys are the app's
window.addEventListener( 'keydown', ( event ) => {

	if ( isTyping() || event.altKey ) return;
	const key = event.key.toLowerCase();
	const command = event.ctrlKey || event.metaKey;
	if ( command && key === 'z' ) void ( event.shiftKey ? redo( context ) : undo( context ) );
	else if ( command && key === 'y' ) void redo( context );
	else if ( command ) return;
	else if ( key === 'escape' ) {

		if ( state.points.length || state.joinFirst ) {

			state.points = [];
			state.joinFirst = null;
			previousWall = null;
			paint();

		} else useTool( 'select' );

	} else if ( key === 'enter' && state.tool === 'slab' ) void closeSlab().then( paint );
	else if ( key === 'delete' || key === 'backspace' ) void remove();
	else {

		const tool = TOOLS.find( ( item ) => item.key === key );
		if ( ! tool ) return;
		useTool( tool.tool );

	}

	event.preventDefault();
	event.stopPropagation();

}, true );

window.bonsai = { engine, context, lib, author, state, ready: false };
paint();
const source = new URLSearchParams( location.search ).get( 'src' );
if ( source ) await open( new URL( source, location.href ).href );
else await startNew( true );
window.bonsai.ready = true;
