// This file was generated with the assistance of an AI coding tool.
//
// Bonsai Web Structural: the structural analysis model of an IFC file. It is
// an app with its own layout and no shell, on the structural functions of the
// package and the widgets of @aeco-dev/bonsaiweb/gui.
//
// The 3D view fills the page. The analysis model is drawn over it: members,
// nodes, supports, the loads of the load case, and a result along the
// members. Panels float on it:
//
//   sidebar    the model, the load cases and combinations, what the view shows
//   inspector  the node, member or load that is selected: its data, its
//              support, its loads; add a load to the load case
//   tables     the members, the nodes, the loads and the results
//
// Each edit is one undo step (Ctrl+Z, Ctrl+Y). Save IFC writes the file
// with the edits.
//
//   ?src=<address of an .ifc>   open this model at the start

import * as lib from '@aeco-dev/bonsaiweb';
import {
	addLoad, addLoadCase, addLoadCombination, analyse, analyseFrame3dd, attachUndo, checkMembers, clashPointInViewer, combinationsEN1990, createContext, createEngine, download, editLoad, editLoadCase, envelope, exportModel, liveFile,
	loadModel, listObjects, memberAxes, openLiveFile, opfsViewCache, readStructural, redo, removeLoad, removeLoadCase, removeLoadCombination, select, setCamera, setModelHidden, setSupport, step, structuralReport,
	subscribe, undo, writeResults,
} from '@aeco-dev/bonsaiweb';
import type { Fixity, LoadValues, MemberCheck, StructuralLoad, StructuralMember, StructuralModel, StructuralNode, StructuralReaction, StructuralResult, Vec3 } from '@aeco-dev/bonsaiweb';
import { button, checkbox, dropdown, el, field, iconButton, isTyping, numberInput, sheetBar, spreadsheet, tabs } from '@aeco-dev/bonsaiweb/gui';

declare global {

	interface Window { bonsai: Record<string, unknown> }

}

// THE WORDS

/** The example models: scripts/structural-examples.py makes the first two. */
const EXAMPLES = [
	{ file: 'office_frame.ifc', name: 'Office building', text: 'A steel frame of three storeys: columns, beams, braces and slabs as building elements, with their analysis model. 6 load cases, 8 combinations, results.' },
	{ file: 'footbridge.ifc', name: 'Truss footbridge', text: 'Two trusses of 30 m on two abutments: the truss members, the deck and their analysis model. A crowd on all or half of the span, a service vehicle and wind. 6 load cases, 8 combinations, results.' },
	{ file: 'portal_frame.ifc', name: 'Portal frame', text: 'Two columns and a beam. 2 load cases, 1 combination, results on the beam.' },
].map( ( item ) => ( {
	...item,
	href: new URL( `../../files/ifc/${ item.file }`, import.meta.url ).href,
	picture: new URL( `../../files/images/structural-${ item.file.replace( '.ifc', '.png' ) }`, import.meta.url ).href,
} ) );

const DOFS = [ 'X', 'Y', 'Z', 'RX', 'RY', 'RZ' ];
const DOF_HELP = [ 'Holds the move along X', 'Holds the move along Y', 'Holds the move along Z', 'Holds the turn about X', 'Holds the turn about Y', 'Holds the turn about Z' ];
const FREE: Fixity = [ false, false, false, false, false, false ];
const PINNED: Fixity = [ true, true, true, false, false, false ];
const FIXED: Fixity = [ true, true, true, true, true, true ];

/** What the view draws along the members: a component of the internal forces, or the deformed shape. */
const RESULTS: Record<string, string> = {
	none: 'No result',
	MomentY: 'Bending moment My',
	MomentZ: 'Bending moment Mz',
	ForceZ: 'Shear force Vz',
	ForceY: 'Shear force Vy',
	ForceX: 'Axial force N',
	MomentX: 'Torsion Mx',
	deformed: 'Deformed shape',
	reactions: 'Support reactions',
	utilisation: 'Utilisation (ULS, cross-section)',
};

const ACTION_SOURCES: Record<string, string> = {
	NOTDEFINED: 'Not defined', DEAD_LOAD_G: 'Dead load', COMPLETION_G1: 'Finishes', LIVE_LOAD_Q: 'Live load', SNOW_S: 'Snow', WIND_W: 'Wind',
	EARTHQUAKE_E: 'Earthquake', TEMPERATURE_T: 'Temperature', IMPULSE: 'Impact', USERDEFINED: 'Other',
};

const ACTION_TYPE: Record<string, string> = { DEAD_LOAD_G: 'PERMANENT_G', COMPLETION_G1: 'PERMANENT_G', LIVE_LOAD_Q: 'VARIABLE_Q', SNOW_S: 'VARIABLE_Q', WIND_W: 'VARIABLE_Q', TEMPERATURE_T: 'VARIABLE_Q', EARTHQUAKE_E: 'EXTRAORDINARY_A', IMPULSE: 'EXTRAORDINARY_A' };

// THE CONTEXT

const viewer = el( 'div', { id: 'viewer' } );
const engine = await createEngine( viewer, { viewCache: opfsViewCache() } );
const context = createContext( engine );
attachUndo( context );

interface Analysis { modelId: string, model: StructuralModel }
type Picked = { kind: 'node' | 'member' | 'load', id: string } | null;

const state = {
	analyses: [] as Analysis[],
	analysisId: null as string | null,
	/** the load case or combination that the view shows */
	setId: null as string | null,
	result: 'MomentY',
	picked: null as Picked,
	table: 'members',
	building: true,
	labels: true,
	loads: true,
	busy: '',
	hidden: false,
	/** the size of the diagrams and the deformed shape, a factor */
	scale: 1,
	/** the results that the view shows: of the analysis in the page, or those of the IFC file */
	source: 'analysis' as 'analysis' | 'file',
	/** the solver of the analysis in the page */
	solver: 'bonsaiweb' as keyof typeof SOLVERS,
};

/** The solvers: Bonsai Web, or Frame3DD (the library @aeco-dev/frame3dd-wasm, GPL-3), loaded when the user picks it. */
const SOLVERS = {
	bonsaiweb: { name: 'Bonsai Web', method: 'Bonsai Web: linear static analysis, first order, one element for each member' },
	frame3dd: { name: 'Frame3DD', method: 'Frame3DD (frame3dd.sourceforge.net, GPL-3): linear static analysis, first order, without shear deformation' },
};
type Solve = ( model: StructuralModel ) => Promise<{ results: StructuralResult[], warnings: string[] }>;
let frame3dd: Promise<Solve> | null = null;

async function solver(): Promise<Solve> {

	if ( state.solver === 'bonsaiweb' ) return analyse;
	frame3dd ??= import( '@aeco-dev/frame3dd-wasm' ).then( ( { runFrame3dd } ) => ( model: StructuralModel ) => analyseFrame3dd( model, runFrame3dd ) );
	return frame3dd.catch( () => {

		frame3dd = null;
		return async () => ( { results: [], warnings: [ 'Frame3DD is not built: run npm run build in the wasm folder of myoualid/frame3dd.' ] } );

	} );

}

/** The analysis in the page of the current model: made again after each read of the file. */
let solved: { modelId: string, solver: keyof typeof SOLVERS, results: StructuralResult[], warnings: string[], ms: number } | null = null;
/** The revision of each model when the app opened it: after an edit, the results of the file are out of date. */
const opened = new Map<string, number>();

/** The colours of the view: the user changes them in the legend; the browser keeps them. */
const COLOURS: Record<string, [ string, string ]> = {
	member: [ 'Members', '#a5d8ff' ],
	support: [ 'Supports', '#8ce99a' ],
	load: [ 'Loads', '#ffa94d' ],
	positive: [ 'Positive values', '#4dabf7' ],
	negative: [ 'Negative values', '#ff6b6b' ],
	deformed: [ 'Deformed shape', '#e599f7' ],
	reaction: [ 'Support reactions', '#63e6be' ],
};
const COLOUR_KEY = 'bonsai-structural-colours';
const colours: Record<string, string> = { ...Object.fromEntries( Object.entries( COLOURS ).map( ( [ key, [ , value ]] ) => [ key, value ] ) ), ...JSON.parse( localStorage.getItem( COLOUR_KEY ) ?? '{}' ) as Record<string, string> };
const applyColours = (): void => {

	for ( const [ key, value ] of Object.entries( colours ) ) document.documentElement.style.setProperty( `--${ key }`, value );

};

applyColours();

/** What a positive value means, for each result. */
const SIGNS: Record<string, string> = {
	MomentY: 'Positive My: tension at the bottom (sagging). The diagram is on the side of the tension.',
	MomentZ: 'Positive Mz: tension on the -y side. The diagram is on the side of the tension.',
	ForceX: 'Positive N: tension. Negative N: compression.',
	ForceZ: 'Shear Vz in the local z direction of the member.',
	ForceY: 'Shear Vy in the local y direction of the member.',
	MomentX: 'Torsion about the axis of the member.',
	deformed: 'The displacements, larger by the scale.',
	reactions: 'The forces of the supports on the structure.',
	utilisation: 'N/Npl + My/Mpl,y + Mz/Mpl,z of the ULS combinations, γM0 = 1. No buckling: a preliminary check.',
	none: '',
};

const analysis = (): Analysis | null => state.analyses.find( ( item ) => item.model.id === state.analysisId ) ?? state.analyses[ 0 ] ?? null;
const model = (): StructuralModel | null => analysis()?.model ?? null;
const nodeOf = ( id: string ): StructuralNode | undefined => model()?.nodes.find( ( node ) => node.id === id );
const memberOf = ( id: string ): StructuralMember | undefined => model()?.members.find( ( member ) => member.id === id );
const loadOf = ( id: string ): StructuralLoad | undefined => model()?.loads.find( ( load ) => load.id === id );
const itemName = ( id: string ): string => nodeOf( id )?.name || memberOf( id )?.name || '–';

/** The units of the file as the page shows them: kN and kN·m for a file in newtons. */
function units(): { k: number, force: string, moment: string, length: string } {

	const { force, length } = model()?.units ?? { force: 'N', length: 'm' };
	return force === 'N' && length === 'm' ? { k: 1000, force: 'kN', moment: 'kN·m', length } : { k: 1, force, moment: `${ force }·${ length }`, length };

}

const round = ( value: number, digits = 2 ): string => ( Math.abs( value ) < 1e-9 ? '0' : Number( value.toFixed( digits ) ).toLocaleString( 'en' ) );
/** A value of a load or result for the page: forces and moments in the units of the page, displacements in mm. */
function shown( key: string, value: number ): string {

	if ( /Displacement/.test( key ) ) return /Rotational/.test( key ) ? `${ round( value, 5 ) } rad` : `${ round( value * 1000, 2 ) } mm`;
	const u = units();
	return `${ round( value / u.k ) } ${ /Moment/.test( key ) ? u.moment : u.force }${ /^Linear/.test( key ) ? `/${ u.length }` : /^Planar/.test( key ) ? `/${ u.length }²` : '' }`;

}

/** The loads that the view shows: those of the load case, or of each case of the combination with its factor. */
function shownLoads(): Array<{ load: StructuralLoad, factor: number }> {

	const current = model();
	if ( ! current || ! state.setId ) return [];
	const combination = current.combinations.find( ( item ) => item.id === state.setId );
	const factors = combination ? combination.factors : { [ state.setId ]: 1 };
	return current.loads.flatMap( ( load ) => load.cases.filter( ( id ) => id in factors ).map( ( id ) => ( { load, factor: factors[ id ]! } ) ) );

}

/** The envelopes of the combinations of each purpose (ULS, SLS): an id for each, as for a load case. */
const ENVELOPE = 'envelope:';
function envelopes( current: StructuralModel ): Array<{ id: string, name: string, ids: string[] }> {

	const purposes = [ ...new Set( current.combinations.map( ( item ) => item.purpose || 'All' ) ) ];
	return purposes.map( ( purpose ) => {

		const ids = current.combinations.filter( ( item ) => ( item.purpose || 'All' ) === purpose ).map( ( item ) => item.id );
		return { id: `${ ENVELOPE }${ purpose }`, name: `Envelope ${ purpose }`, ids };

	} ).filter( ( item ) => item.ids.length > 1 );

}

/** The results of one source with their envelopes, and the checks of the members: made after each read of the file. */
interface View { all: StructuralResult[], checks: MemberCheck[] }
let views: { analysis: View | null, file: View | null } = { analysis: null, file: null };

async function viewOf( current: StructuralModel, base: StructuralResult[] ): Promise<View | null> {

	if ( ! base.length ) return null;
	const all = [ ...base ];
	for ( const item of envelopes( current ) ) {

		const parts = base.filter( ( result ) => item.ids.includes( result.for ) );
		if ( parts.length ) all.push( ...await envelope( parts, item.id ) );

	}

	return { all, checks: await checkMembers( current, base ) };

}

/** The results that the view shows, with the envelopes: from the analysis in the page, or from the file. */
const view = (): View | null => ( state.source === 'file' ? views.file : views.analysis ?? views.file );
const results = (): StructuralResult[] => view()?.all ?? [];
const checks = (): MemberCheck[] => view()?.checks ?? [];

/** The colour of a utilisation: green, yellow near the limit, red above it. */
const utilisationColour = ( u: number ): string => ( u > 1 ? '#ff6b6b' : u > 0.9 ? '#ff922b' : u > 0.7 ? '#ffd43b' : '#69db7c' );

const shownReactions = (): StructuralReaction[] => results().filter( ( result ) => result.for === state.setId ).flatMap( ( result ) => result.reactions );
/** The results of the file no longer fit the model: it changed since the app opened it. */
const outOfDate = (): boolean => {

	const entry = context.models.find( ( item ) => item.id === analysis()?.modelId );
	return Boolean( entry && opened.has( entry.id ) && opened.get( entry.id ) !== entry.revision );

};

const isCase = ( id: string | null ): boolean => Boolean( id && model()?.cases.some( ( item ) => item.id === id ) );

// READ AND EDIT

/** Reads the analysis models of each live file again: after an open, an edit, an undo. */
async function reread(): Promise<void> {

	const found: Analysis[] = [];
	for ( const entry of context.models ) {

		const file = entry.live ? liveFile( context, entry.id ) : null;
		if ( file ) for ( const item of await readStructural( file ) ) found.push( { modelId: entry.id, model: item } );

	}

	state.analyses = found;
	const current = model();
	// the analysis in the page: some milliseconds for some hundred members
	if ( current ) {

		const start = performance.now();
		const by = state.solver;
		const { results: made, warnings } = await ( await solver() )( current );
		solved = { modelId: current.id, solver: by, results: made, warnings, ms: performance.now() - start };
		views = { analysis: await viewOf( current, made ), file: await viewOf( current, current.results ) };

	} else {

		solved = null;
		views = { analysis: null, file: null };

	}

	if ( state.source === 'file' && ! current?.results.length ) state.source = 'analysis';
	if ( current && ! [ ...current.cases, ...current.combinations, ...envelopes( current ) ].some( ( item ) => item.id === state.setId ) ) state.setId = current.cases[ 0 ]?.id ?? current.combinations[ 0 ]?.id ?? null;
	const picked = state.picked;
	if ( picked && ! ( picked.kind === 'node' ? nodeOf( picked.id ) : picked.kind === 'member' ? memberOf( picked.id ) : loadOf( picked.id ) ) ) state.picked = null;
	dirty ++;
	paint();

}

/** One edit of the live file: one undo step. */
async function edit( label: string, change: ( file: NonNullable<ReturnType<typeof liveFile>> ) => Promise<unknown> ): Promise<void> {

	const current = analysis();
	const file = current ? liveFile( context, current.modelId ) : null;
	if ( ! file ) return;
	try {

		await step( context, label, () => change( file ) );

	} catch ( error ) {

		alert( ( error as Error ).message );

	}

	await reread();

}

async function busy<T>( note: string, work: () => Promise<T> ): Promise<T | undefined> {

	state.busy = note;
	paint();
	try {

		return await work();

	} catch ( error ) {

		console.error( error );
		alert( ( error as Error ).message );
		return undefined;

	} finally {

		state.busy = '';
		paint();

	}

}

async function open( files: Array<File | string> ): Promise<void> {

	for ( const file of files ) {

		await busy( `Opening ${ typeof file === 'string' ? decodeURIComponent( file.split( '/' ).pop() ?? '' ) : file.name }…`, async () => {

			const { modelIds } = await loadModel( context, file );
			for ( const id of modelIds ) {

				await openLiveFile( context, id );
				opened.set( id, context.models.find( ( item ) => item.id === id )?.revision ?? 0 );

			}

		} );

	}

	await reread();
	const first = state.analyses.at( - 1 );
	if ( first ) {

		state.analysisId = first.model.id;
		// the names hide a large model
		state.labels = first.model.members.length <= 30;
		await reread();
		inView = new Set( ( await listObjects( context ) ).map( ( row ) => row.guid ) );
		fit();

	}

}

function pick( next: Picked ): void {

	state.picked = next;
	const member = next?.kind === 'member' ? memberOf( next.id ) : null;
	// the building elements that the view draws: an element with no geometry is not in the view
	const elements = member?.elements.filter( ( guid ) => inView.has( guid ) ) ?? [];
	if ( elements.length ) select( context, elements );
	dirty ++;
	paint();

}

// THE VIEW: the analysis model over the 3D view

/** The GlobalIds of the elements that the view draws. */
let inView = new Set<string>();

const fileInput = el( 'input', { type: 'file', accept: '.ifc', multiple: true, hidden: true } );
fileInput.addEventListener( 'change', () => {

	const files = [ ...fileInput.files ?? [] ];
	fileInput.value = '';
	void open( files );

} );

const SVG = 'http://www.w3.org/2000/svg';
const overlay = document.createElementNS( SVG, 'svg' );
overlay.classList.add( 'Overlay' );

const svg = ( name: string, attributes: Record<string, string | number>, text = '' ): SVGElement => {

	const element = document.createElementNS( SVG, name );
	for ( const [ key, value ] of Object.entries( attributes ) ) element.setAttribute( key, String( value ) );
	if ( text ) element.textContent = text;
	return element;

};

const add = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 0 ] + b[ 0 ], a[ 1 ] + b[ 1 ], a[ 2 ] + b[ 2 ] ];
const sub = ( a: Vec3, b: Vec3 ): Vec3 => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ];
const times = ( a: Vec3, k: number ): Vec3 => [ a[ 0 ] * k, a[ 1 ] * k, a[ 2 ] * k ];
const unit = ( a: Vec3 ): Vec3 => times( a, 1 / ( Math.hypot( ...a ) || 1 ) );

/** The size of the model: for the length of the arrows and the diagrams. */
function span(): { min: Vec3, max: Vec3, size: number } {

	const points = [ ...( model()?.nodes.map( ( node ) => node.at ) ?? [] ), ...( model()?.members.flatMap( ( member ) => member.points ) ?? [] ) ];
	const min = points.reduce<Vec3>( ( a, p ) => [ Math.min( a[ 0 ], p[ 0 ] ), Math.min( a[ 1 ], p[ 1 ] ), Math.min( a[ 2 ], p[ 2 ] ) ], [ Infinity, Infinity, Infinity ] );
	const max = points.reduce<Vec3>( ( a, p ) => [ Math.max( a[ 0 ], p[ 0 ] ), Math.max( a[ 1 ], p[ 1 ] ), Math.max( a[ 2 ], p[ 2 ] ) ], [ - Infinity, - Infinity, - Infinity ] );
	return { min, max, size: points.length ? Math.max( Math.hypot( ...sub( max, min ) ), 1 ) : 1 };

}

/** Puts the camera on the analysis model. */
function fit(): void {

	const { min, max, size } = span();
	const target = model() ? clashPointInViewer( context, times( add( min, max ), 0.5 ) ) : null;
	// far enough that the panels leave the model in sight
	if ( target ) setCamera( context, { target, distance: size * 2.4 } );

}

/** The force of a load as a vector, from its values: ForceX, LinearForceY, PlanarForceZ… */
function forceOf( values: LoadValues ): Vec3 {

	const prefix = [ '', 'Linear', 'Planar' ].find( ( p ) => [ 'X', 'Y', 'Z' ].some( ( axis ) => values[ `${ p }Force${ axis }` ] ) ) ?? '';
	return [ values[ `${ prefix }ForceX` ] ?? 0, values[ `${ prefix }ForceY` ] ?? 0, values[ `${ prefix }ForceZ` ] ?? 0 ];

}

/** The kind of a support, as a structural drawing shows it. */
function supportKind( fixity: Fixity ): 'Fixed' | 'Pinned' | 'Roller' | 'Spring' {

	if ( fixity.some( ( value ) => typeof value === 'number' ) ) return 'Spring';
	if ( fixity.slice( 0, 3 ).every( ( value ) => value === true ) ) return fixity.slice( 3 ).every( ( value ) => value === true ) ? 'Fixed' : 'Pinned';
	return 'Roller';

}

/**
 * The symbol of a support under its node, in the plane of the screen: a bar on
 * hatched ground (fixed), a triangle (pinned), a triangle on rollers (free to
 * slide), a spring.
 */
function supportSymbol( p: { x: number, y: number }, fixity: Fixity, on: string ): SVGElement[] {

	const kind = supportKind( fixity );
	const { x, y } = p;
	const cls = `Support is-${ kind }${ on }`;
	const out: SVGElement[] = [];
	const ground = ( at: number ): void => {

		out.push( svg( 'line', { x1: x - 12, y1: at, x2: x + 12, y2: at, class: cls } ) );
		for ( let k = - 10; k <= 12; k += 5 ) out.push( svg( 'line', { x1: x + k, y1: at, x2: x + k - 5, y2: at + 5, class: `${ cls } is-hatch` } ) );

	};

	if ( kind === 'Fixed' ) {

		out.push( svg( 'line', { x1: x - 11, y1: y + 3, x2: x + 11, y2: y + 3, class: `${ cls } is-bar` } ) );
		ground( y + 5 );

	} else if ( kind === 'Spring' ) {

		out.push( svg( 'polyline', { points: `${ x },${ y } ${ x },${ y + 3 } ${ x - 5 },${ y + 5 } ${ x + 5 },${ y + 8 } ${ x - 5 },${ y + 11 } ${ x + 5 },${ y + 14 } ${ x },${ y + 16 } ${ x },${ y + 18 }`, class: cls } ) );
		ground( y + 18 );

	} else {

		const h = kind === 'Pinned' ? 13 : 10;
		out.push( svg( 'polygon', { points: `${ x },${ y } ${ x - 8 },${ y + h } ${ x + 8 },${ y + h }`, class: `${ cls } is-triangle` } ) );
		if ( kind === 'Roller' ) {

			out.push( svg( 'circle', { cx: x - 4, cy: y + h + 2.5, r: 2.2, class: `${ cls } is-triangle` } ) );
			out.push( svg( 'circle', { cx: x + 4, cy: y + h + 2.5, r: 2.2, class: `${ cls } is-triangle` } ) );
			ground( y + h + 5 );

		} else ground( y + h );

	}

	return out;

}

let dirty = 0;
let drawn = '';

function frame(): void {

	requestAnimationFrame( frame );
	const current = model();
	const api = engine.viewer;
	if ( ! api ) return;
	const project = ( point: Vec3 ): { x: number, y: number } | null => {

		const at = clashPointInViewer( context, point );
		return at ? api.projectWorld( at ) : null;

	};

	// draw again only when the camera, the page or the data changed
	const probe = current ? [ project( current.nodes[ 0 ]?.at ?? [ 0, 0, 0 ] ), project( add( current.nodes[ 0 ]?.at ?? [ 0, 0, 0 ], [ 1, 1, 1 ] ) ) ] : [];
	const key = JSON.stringify( [ probe, innerWidth, innerHeight, dirty ] );
	if ( key === drawn ) return;
	drawn = key;
	overlay.replaceChildren();
	if ( ! current ) return;

	const { size } = span();
	const points = ( list: Vec3[] ): string | null => {

		const screen = list.map( project );
		return screen.every( Boolean ) ? screen.map( ( p ) => `${ p!.x },${ p!.y }` ).join( ' ' ) : null;

	};

	const picked = state.picked;
	const pickedLoad = picked?.kind === 'load' ? loadOf( picked.id ) : null;
	const isPicked = ( id: string ): boolean => picked?.id === id || pickedLoad?.on === id;
	const hit = ( element: SVGElement, next: Picked ): SVGElement => {

		element.addEventListener( 'pointerdown', ( event ) => {

			event.stopPropagation();
			pick( next );

		} );
		return element;

	};

	// the members: a line, or the outline of a surface; a wide line under it takes the click
	for ( const member of current.members ) {

		const line = points( member.kind === 'surface' ? [ ...member.points, member.points[ 0 ]! ] : member.points );
		if ( ! line ) continue;
		const on = isPicked( member.id ) ? ' is-picked' : '';
		if ( member.kind === 'surface' ) overlay.append( svg( 'polygon', { points: line, class: `Surface${ on }` } ) );
		overlay.append( svg( 'polyline', { points: line, class: `Member${ on }` } ) );
		overlay.append( hit( svg( 'polyline', { points: line, class: 'Hit' } ), { kind: 'member', id: member.id } ) );

	}

	// the utilisation: each member in the colour of its check, the value on the worst and the selected
	if ( state.result === 'utilisation' ) {

		const list = checks().filter( ( item ) => item.utilisation !== null );
		const worst = list.slice().sort( ( a, b ) => b.utilisation! - a.utilisation! ).slice( 0, 3 ).map( ( item ) => item.id );
		for ( const item of list ) {

			const member = memberOf( item.id );
			const line = member && points( member.points );
			if ( ! member || ! line ) continue;
			overlay.append( svg( 'polyline', { points: line, class: 'Use', stroke: utilisationColour( item.utilisation! ) } ) );
			if ( worst.includes( item.id ) || picked?.id === item.id || state.labels ) {

				const mid = project( times( add( member.points[ 0 ]!, member.points.at( - 1 )! ), 0.5 ) );
				if ( mid ) overlay.append( svg( 'text', { x: mid.x + 6, y: mid.y - 6, class: 'Value', fill: utilisationColour( item.utilisation! ) }, item.utilisation!.toFixed( 2 ) ) );

			}

		}

	}

	// the result along each member
	const reactions = shownReactions();
	if ( ! [ 'none', 'reactions', 'utilisation' ].includes( state.result ) ) {

		const deformed = state.result === 'deformed';
		const list = reactions.filter( ( item ) => item.at.length && item.kind === ( deformed ? 'displacement' : 'force' ) );
		const values = list.flatMap( ( item ) => item.values.map( ( v ) => ( deformed ? Math.hypot( v.DisplacementX ?? 0, v.DisplacementY ?? 0, v.DisplacementZ ?? 0 ) : Math.abs( v[ state.result ] ?? 0 ) ) ) );
		const peak = Math.max( 0, ...values );
		const marks: Array<{ member: string, v: number, at: Vec3 }> = [];
		for ( const item of peak ? list : [] ) {

			const member = memberOf( item.on );
			if ( ! member || member.kind !== 'curve' ) continue;
			const { x, y, z } = memberAxes( member );
			const start = member.points[ 0 ]!;
			const base = item.at.map( ( at ) => add( start, times( x, at ) ) );
			if ( deformed ) {

				const scale = size * 0.08 * state.scale / peak;
				const moved = base.map( ( p, i ) => {

					const v = item.values[ i ]!;
					const d: Vec3 = [ v.DisplacementX ?? 0, v.DisplacementY ?? 0, v.DisplacementZ ?? 0 ];
					return add( p, times( item.global ? d : add( add( times( x, d[ 0 ] ), times( y, d[ 1 ] ) ), times( z, d[ 2 ] ) ), scale ) );

				} );
				const line = points( moved );
				if ( line ) overlay.append( svg( 'polyline', { points: line, class: 'Deformed' } ) );
				continue;

			}

			// as analysis programs draw them: a fill for each sign, a line at each place of a result, the outline.
			// A moment is on the side of the tension (a positive My below the member); a force on the side of its sign.
			const across = state.result === 'MomentZ' || state.result === 'ForceY' ? y : z;
			const side = /^Moment[YZ]$/.test( state.result ) ? - 1 : 1;
			const scale = size * 0.12 * state.scale / peak;
			const vals = item.values.map( ( v ) => v[ state.result ] ?? 0 );
			const tip = ( p: Vec3, v: number ): Vec3 => add( p, times( across, side * v * scale ) );
			const dim = picked?.kind === 'member' && picked.id !== member.id ? ' is-dim' : '';
			const signOf = ( v: number ): string => ( v >= 0 ? 'is-positive' : 'is-negative' );
			for ( let i = 0; i + 1 < base.length; i ++ ) {

				// a piece between two places, cut where the value goes through zero
				const a = vals[ i ]!, b = vals[ i + 1 ]!;
				const cuts: Array<[ Vec3, number, Vec3, number ]> = a * b < 0
					? ( () => {

						const mid = add( base[ i ]!, times( sub( base[ i + 1 ]!, base[ i ]! ), a / ( a - b ) ) );
						return [[ base[ i ]!, a, mid, 0 ], [ mid, 0, base[ i + 1 ]!, b ]];

					} )()
					: [[ base[ i ]!, a, base[ i + 1 ]!, b ]];
				for ( const [ p1, v1, p2, v2 ] of cuts ) {

					const kind = signOf( v1 + v2 );
					const fill = points( [ p1, p2, tip( p2, v2 ), tip( p1, v1 ) ] );
					const edge = points( [ tip( p1, v1 ), tip( p2, v2 ) ] );
					if ( fill ) overlay.append( svg( 'polygon', { points: fill, class: `Fill ${ kind }${ dim }` } ) );
					if ( edge ) overlay.append( svg( 'polyline', { points: edge, class: `Outline ${ kind }${ dim }` } ) );

				}

			}

			base.forEach( ( p, i ) => {

				const line = vals[ i ] ? points( [ p, tip( p, vals[ i ]! ) ] ) : null;
				if ( line ) overlay.append( svg( 'polyline', { points: line, class: `Ordinate ${ signOf( vals[ i ]! ) }${ dim }` } ) );

			} );
			marks.push( ...vals.map( ( v, i ) => ( { member: member.id, v, at: tip( base[ i ]!, v ) } ) ) );

		}

		// the values: the largest and the smallest of all, and those of the selected member
		const label = ( mark: { v: number, at: Vec3 } | undefined ): void => {

			const at = mark && mark.v ? project( mark.at ) : null;
			if ( at ) overlay.append( svg( 'text', { x: at.x + 6, y: at.y - 6, class: `Value ${ mark!.v >= 0 ? 'is-positive' : 'is-negative' }` }, shown( state.result, mark!.v ) ) );

		};

		const extremes = ( list: typeof marks ): void => {

			const sorted = list.slice().sort( ( a, b ) => a.v - b.v );
			if ( sorted.length ) {

				if ( sorted[ 0 ]!.v < 0 ) label( sorted[ 0 ] );
				if ( sorted.at( - 1 )!.v > 0 ) label( sorted.at( - 1 ) );

			}

		};

		extremes( marks );
		if ( picked?.kind === 'member' ) extremes( marks.filter( ( mark ) => mark.member === picked.id ) );

	}

	// the support reactions: an arrow of the force onto the node, and its values
	if ( state.result === 'reactions' ) {

		const list = reactions.filter( ( item ) => ! item.at.length && nodeOf( item.on ) );
		const forceOfReaction = ( values: LoadValues ): Vec3 => [ values.ForceX ?? 0, values.ForceY ?? 0, values.ForceZ ?? 0 ];
		const peak = Math.max( 0, ...list.flatMap( ( item ) => item.values.map( ( values ) => Math.hypot( ...forceOfReaction( values ) ) ) ) );
		for ( const item of list ) {

			const node = nodeOf( item.on )!;
			// an envelope has a max and a min reaction: the arrow of each, a value label for the max only
			const values = item.values[ 0 ] ?? {};
			const force = forceOfReaction( values );
			const strength = Math.hypot( ...force );
			if ( ! strength || ! peak ) continue;
			const length = size * ( 0.04 + 0.08 * strength / peak ) * state.scale;
			const a = project( sub( node.at, times( unit( force ), length ) ) );
			const b = project( node.at );
			if ( ! a || ! b ) continue;
			const angle = Math.atan2( b.y - a.y, b.x - a.x );
			const wing = ( turn: number ): string => `${ b.x - 9 * Math.cos( angle + turn ) },${ b.y - 9 * Math.sin( angle + turn ) }`;
			const dim = picked?.kind === 'node' && picked.id !== node.id ? ' is-dim' : '';
			overlay.append( svg( 'line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: `Reaction${ dim }` } ) );
			overlay.append( svg( 'polygon', { points: `${ b.x },${ b.y } ${ wing( 0.4 ) } ${ wing( - 0.4 ) }`, class: `Reaction-head${ dim }` } ) );
			if ( item.id.endsWith( ':min' ) ) continue;
			const text = Object.entries( values ).filter( ( [ , v ] ) => Math.abs( v ) > 0.5 ).map( ( [ key, v ] ) => `${ key.replace( 'Force', 'F' ).replace( 'Moment', 'M' ).toLowerCase().replace( /^([fm])/, ( c ) => c.toUpperCase() ) } ${ shown( key, v ) }` );
			const lines = state.labels || picked?.id === node.id ? text : text.filter( ( line ) => line.startsWith( 'Fz' ) );
			lines.forEach( ( line, i ) => overlay.append( svg( 'text', { x: a.x + 6, y: a.y + 4 + i * 13, class: `Value is-reaction${ dim }` }, line ) ) );

		}

	}

	// the loads of the load case: arrows that end at the node or the member
	if ( state.loads ) {

		const all = shownLoads();
		const biggest = Math.max( 0, ...all.map( ( { load, factor } ) => Math.hypot( ...forceOf( load.values ) ) * factor ) );
		for ( const { load, factor } of all ) {

			const force = times( forceOf( load.values ), factor );
			const strength = Math.hypot( ...force );
			if ( ! strength ) continue;
			const length = size * ( 0.06 + 0.06 * strength / biggest );
			const node = nodeOf( load.on );
			const member = memberOf( load.on );
			const heads = node ? [ node.at ] : member?.kind === 'curve' && load.kind === 'line'
				? [ 0, 0.25, 0.5, 0.75, 1 ].map( ( t ) => add( member.points[ 0 ]!, times( sub( member.points.at( - 1 )!, member.points[ 0 ]! ), t ) ) )
				: member ? member.points : [];
			const tails = heads.map( ( p ) => sub( p, times( unit( force ), length ) ) );
			const on = picked?.id === load.id ? ' is-picked' : '';
			for ( const [ i, head ] of heads.entries() ) {

				const a = project( tails[ i ]! );
				const b = project( head );
				if ( ! a || ! b ) continue;
				const angle = Math.atan2( b.y - a.y, b.x - a.x );
				const wing = ( turn: number ): string => `${ b.x - 9 * Math.cos( angle + turn ) },${ b.y - 9 * Math.sin( angle + turn ) }`;
				overlay.append( hit( svg( 'line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: `Arrow${ on }` } ), { kind: 'load', id: load.id } ) );
				overlay.append( svg( 'polygon', { points: `${ b.x },${ b.y } ${ wing( 0.4 ) } ${ wing( - 0.4 ) }`, class: `Head${ on }` } ) );

			}

			if ( heads.length > 1 ) {

				const line = points( tails );
				if ( line ) overlay.append( svg( 'polyline', { points: line, class: `Arrow${ on }` } ) );

			}

			const at = project( tails[ Math.floor( tails.length / 2 ) ]! );
			const main = Object.entries( load.values ).find( ( [ key, value ] ) => value && /Force/.test( key ) );
			if ( at && main && state.labels ) overlay.append( svg( 'text', { x: at.x + 6, y: at.y - 4, class: 'Load' }, shown( main[ 0 ], main[ 1 ] * factor ) ) );

		}

	}

	// the nodes and their supports
	for ( const node of current.nodes ) {

		const p = project( node.at );
		if ( ! p ) continue;
		const on = isPicked( node.id ) ? ' is-picked' : '';
		const fixity = node.support?.fixity;
		if ( fixity && fixity.some( ( value ) => value !== false ) ) for ( const element of supportSymbol( p, fixity, on ) ) overlay.append( element );

		overlay.append( svg( 'circle', { cx: p.x, cy: p.y, r: on ? 5 : 3.5, class: `Node${ on }` } ) );
		overlay.append( hit( svg( 'circle', { cx: p.x, cy: p.y, r: 9, class: 'Hit' } ), { kind: 'node', id: node.id } ) );
		if ( state.labels ) overlay.append( svg( 'text', { x: p.x + 7, y: p.y - 7, class: 'Label' }, node.name ) );

	}

	if ( state.labels ) {

		for ( const member of current.members ) {

			const mid = project( times( add( member.points[ 0 ]!, member.points[ Math.min( 1, member.points.length - 1 ) ]! ), 0.5 ) );
			if ( mid ) overlay.append( svg( 'text', { x: mid.x + 6, y: mid.y + 14, class: 'Label is-member' }, member.name ) );

		}

	}

}

// THE SIDEBAR: the model, the load cases, the view

const primary = ( element: HTMLButtonElement ): HTMLButtonElement => {

	element.classList.add( 'primary' );
	return element;

};

const head = ( title: string, ...more: HTMLElement[] ): HTMLElement => el( 'div', { class: 'Panel-head' }, el( 'h2', { class: 'Panel-title' }, title ), ...more );

const modelBox = el( 'div', { class: 'Pad Stack' } );

interface SetRow { id: string, name: string, kind: 'case' | 'combination' | 'envelope', detail: string }
const setsSheet = spreadsheet<SetRow>( [], {
	columns: [
		{ key: 'name', title: 'Name', edit: 'text' },
		{ key: 'detail', title: 'Type', width: '8rem' },
	],
	numbers: false,
	empty: 'No load case.',
	// the sheet puts the groups in the order of their names
	group: ( row ) => ( row.kind === 'case' ? 'Cases' : row.kind === 'combination' ? 'Combinations' : 'Envelopes' ),
	onSelect: ( id ) => {

		state.setId = id;
		dirty ++;
		paint();

	},
	onEdit: ( id, _column, value ) => {

		if ( isCase( id ) ) void edit( 'Rename load case', ( file ) => editLoadCase( file, id, { name: String( value ).trim() || 'Load case' } ) );
		else paint();

	},
} );

const sourceChoice = dropdown( ACTION_SOURCES, 'NOTDEFINED' );
const setsBox = el( 'div', { class: 'Stack' },
	setsSheet,
	el( 'div', { class: 'Row Center Pad' },
		sourceChoice,
		button( 'Add', () => {

			const current = model();
			if ( ! current ) return;
			const source = sourceChoice.value;
			const name = source === 'NOTDEFINED' ? `Load case ${ current.cases.length + 1 }` : ACTION_SOURCES[ source ]!;
			void edit( 'Add load case', async ( file ) => {

				state.setId = await addLoadCase( file, current.id, { name, actionSource: source, actionType: ACTION_TYPE[ source ] ?? 'NOTDEFINED' } );

			} );

		}, 'add' ),
		button( 'Remove', () => {

			const id = state.setId;
			const row = model()?.cases.find( ( item ) => item.id === id );
			if ( ! id || ! row || ! confirm( `Remove the load case "${ row.name }" and its loads?` ) ) return;
			void edit( 'Remove load case', ( file ) => removeLoadCase( file, id ) );

		}, 'delete' ),
	),
	el( 'div', { class: 'Row Pad' }, button( 'EN 1990 combinations', () => void generateCombinations(), 'auto_awesome_motion' ) ),
);

/** Puts the combinations of EN 1990 for the load cases in place of the combinations: one undo step. */
async function generateCombinations(): Promise<void> {

	const current = model();
	if ( ! current ) return;
	const plans = await combinationsEN1990( current.cases );
	const ask = `Replace the ${ current.combinations.length } combinations with ${ plans.length } combinations of EN 1990?\n\n`
		+ 'ULS: 6.10, each variable load case leading. SLS: characteristic, frequent, quasi-permanent. '
		+ 'The ψ factors come from the action source of each load case (table A1.1, offices for a live load). Load cases of one source are alternatives.';
	if ( ! confirm( ask ) ) return;
	void edit( 'EN 1990 combinations', async ( file ) => {

		for ( const combination of current.combinations ) await removeLoadCombination( file, combination.id );
		for ( const plan of plans ) await addLoadCombination( file, current.id, plan );

	} );

}

/** The check boxes of the view, to show the state when the app changes it. */
const boxes: Array<[ 'building' | 'labels' | 'loads', HTMLInputElement ]> = [];
const toggle = ( label: string, key: 'building' | 'labels' | 'loads', after?: () => void ): HTMLElement => {

	const box = checkbox( state[ key ], ( on ) => {

		state[ key ] = on;
		dirty ++;
		after?.();
		paint();

	} );
	boxes.push( [ key, box.querySelector( 'input' ) ?? box as HTMLInputElement ] );
	return el( 'label', { class: 'Inline' }, box, label );

};

const viewBox = el( 'div', { class: 'Pad Stack' },
	toggle( 'Loads', 'loads' ),
	toggle( 'Names', 'labels' ),
	toggle( 'Building elements', 'building', () => {

		for ( const entry of context.models ) void setModelHidden( context, entry.id, ! state.building );

	} ),
	el( 'div', { class: 'Row' }, button( 'Fit', fit, 'fit_screen' ) ),
);

// the legend: a colour for each thing that the view draws, which the user can change; the scale of the diagrams
const signNote = el( 'div', { class: 'Muted Note' } );
const scaleInput = el( 'input', { type: 'range', min: '0.25', max: '4', step: '0.25', value: '1', title: 'The size of the diagrams and the deformed shape' } );
scaleInput.addEventListener( 'input', () => {

	state.scale = Number( scaleInput.value );
	dirty ++;
	paint();

} );
const swatches: Record<string, HTMLInputElement> = {};
const legendBox = el( 'div', { class: 'Pad Stack' },
	el( 'div', { class: 'Legend' }, ...Object.entries( COLOURS ).map( ( [ key, [ name ]] ) => {

		const input = el( 'input', { type: 'color', value: colours[ key ]!, title: `The colour of the ${ name.toLowerCase() }` } );
		swatches[ key ] = input;
		input.addEventListener( 'input', () => {

			colours[ key ] = input.value;
			localStorage.setItem( COLOUR_KEY, JSON.stringify( colours ) );
			applyColours();

		} );
		return el( 'label', { class: 'Swatch' }, input, name );

	} ) ),
	signNote,
	el( 'button', { class: 'Link', type: 'button', onclick: () => {

		for ( const key of Object.keys( COLOURS ) ) colours[ key ] = COLOURS[ key ]![ 1 ];
		localStorage.removeItem( COLOUR_KEY );
		applyColours();
		for ( const [ key, input ] of Object.entries( swatches ) ) input.value = colours[ key ]!;

	} }, 'Default colours' ),
);

const side = el( 'aside', { class: 'Side Glass' },
	el( 'div', { class: 'Side-top' },
		el( 'div', { class: 'Brand' }, el( 'img', { src: '../files/favicon.png', alt: '' } ), 'Bonsai Web Structural' ),
		iconButton( 'folder_open', 'Open IFC files', () => fileInput.click() ),
		iconButton( 'summarize', 'Report: the calculation report of the analysis model, to print or save as PDF', () => void openReport() ),
		iconButton( 'save', 'Save IFC: the file with the edits', () => void save() ),
	),
	el( 'div', { class: 'Side-body' },
		el( 'div', { class: 'Block' }, head( 'Model' ), modelBox ),
		el( 'div', { class: 'Block' }, head( 'Loads' ), setsBox ),
		el( 'div', { class: 'Block' }, head( 'View' ), viewBox ),
		el( 'div', { class: 'Block' }, head( 'Legend' ), legendBox ),
	),
);

/** Opens the calculation report in a new tab: the results that the view shows, the checks, the reactions, the take-off. */
async function openReport(): Promise<void> {

	const current = model();
	if ( ! current ) return;
	// the tab opens at the click: a browser blocks a tab that opens later
	const tab = window.open( '', '_blank' );
	const fromFile = state.source === 'file' || ! solved;
	const html = await structuralReport( current, fromFile ? current.results : solved!.results, {
		project: context.models.find( ( item ) => item.id === analysis()?.modelId )?.name,
		warnings: [ ...( fromFile ? [] : solved!.warnings ), ...( fromFile && outOfDate() ? [ 'The model changed after the file was opened: the results of the file are out of date.' ] : [] ) ],
		method: fromFile ? 'The results of the IFC file' : SOLVERS[ solved!.solver ].method,
	} );
	const url = URL.createObjectURL( new Blob( [ html ], { type: 'text/html' } ) );
	if ( tab ) tab.location.href = url;
	else window.open( url, '_blank' );
	setTimeout( () => URL.revokeObjectURL( url ), 60_000 );

}

async function save(): Promise<void> {

	const current = analysis();
	if ( ! current ) return;
	const file = await busy( 'Writing the IFC file…', () => exportModel( context, current.modelId, 'ifc' ) );
	if ( file ) download( file, file.name );

}

/** Where the results come from, if they fit the model, and what the analysis left out. */
function resultsStatus( current: StructuralModel ): HTMLElement[] {

	const fromFile = state.source === 'file';
	const out: HTMLElement[] = [];
	if ( current.results.length ) {

		out.push( field( 'Results', dropdown( { analysis: 'Analysis in the page', file: 'Results in the IFC file' }, state.source, ( value ) => {

			state.source = value as typeof state.source;
			dirty ++;
			paint();

		} ), 'The analysis in the page runs again after each edit. The results of the file are those of the program that wrote it.' ) );

	}

	if ( fromFile && outOfDate() ) out.push( el( 'div', { class: 'Note is-warning' }, 'The model changed after the file was opened: these results are out of date.' ) );
	if ( ! fromFile ) {

		out.push( field( 'Solver', dropdown( Object.fromEntries( Object.entries( SOLVERS ).map( ( [ key, item ] ) => [ key, item.name ] ) ), state.solver, ( value ) => {

			state.solver = value as typeof state.solver;
			void busy( `Analysing with ${ SOLVERS[ state.solver ].name }…`, reread );

		} ), 'Bonsai Web solves in the page. Frame3DD is an open-source solver (GPL-3), loaded when you pick it.' ) );
		// Frame3DD is GPL-3: its authors, its licence and its source
		if ( state.solver === 'frame3dd' ) out.push( el( 'div', { class: 'Muted' }, 'Frame3DD by Henri P. Gavin, GPL-3. ', el( 'a', { href: 'https://github.com/myoualid/frame3dd', target: '_blank', rel: 'noopener' }, 'Source' ) ) );

	}

	if ( ! fromFile && solved ) {

		out.push( el( 'div', { class: 'Muted' }, solved.results.length
			? `Linear analysis by ${ SOLVERS[ solved.solver ].name }: ${ current.cases.length } load cases, ${ current.combinations.length } combinations, ${ Math.max( 1, Math.round( solved.ms ) ) } ms`
			: 'No analysis.' ) );
		for ( const warning of solved.warnings.slice( 0, 4 ) ) out.push( el( 'div', { class: 'Note is-warning' }, warning ) );
		if ( solved.warnings.length > 4 ) out.push( el( 'div', { class: 'Muted' }, `${ solved.warnings.length - 4 } more warnings` ) );
		if ( solved.results.length ) out.push( el( 'div', { class: 'Row' }, button( 'Write results to the file', writeAnalysis, 'save_as' ) ) );

	}

	return out;

}

/** Puts the results of the analysis into the live file, in place of its results: one undo step. */
function writeAnalysis(): void {

	const current = analysis();
	const made = solved?.results;
	if ( ! current || ! made ) return;
	void edit( 'Write results', ( file ) => writeResults( file, current.model.id, made ) ).then( () => {

		// the results of the file are those of this model now
		const entry = context.models.find( ( item ) => item.id === current.modelId );
		if ( entry ) opened.set( entry.id, entry.revision );
		paint();

	} );

}

function paintSide(): void {

	for ( const [ key, input ] of boxes ) input.checked = state[ key ];
	signNote.textContent = SIGNS[ state.result ] ?? '';

	const current = model();
	const choices = Object.fromEntries( state.analyses.map( ( item ) => [ item.model.id, item.model.name || 'Analysis model' ] ) );
	modelBox.replaceChildren( current
		? el( 'div', { class: 'Stack' },
			state.analyses.length > 1 ? dropdown( choices, current.id, ( value ) => {

				state.analysisId = value;
				state.setId = null;
				void reread().then( fit );

			} ) : el( 'b', {}, current.name || 'Analysis model' ),
			el( 'div', { class: 'Muted' }, `${ current.members.length } members · ${ current.nodes.length } nodes · ${ current.nodes.filter( ( node ) => node.support ).length } supports` ),
			el( 'div', { class: 'Muted' }, `Units: ${ units().force }, ${ units().moment }` ),
			...resultsStatus( current ),
		)
		: el( 'div', { class: 'Muted' }, context.models.length ? 'This file has no structural analysis model.' : 'No model.' ) );

	const rows: SetRow[] = current ? [
		...current.cases.map( ( item ) => ( { id: item.id, name: item.name, kind: 'case' as const, detail: `${ ACTION_SOURCES[ item.actionSource ] ?? item.actionSource.toLowerCase() }${ item.selfWeight ? ' + self weight' : '' }` } ) ),
		...current.combinations.map( ( item ) => ( {
			id: item.id,
			name: item.name,
			kind: 'combination' as const,
			detail: Object.entries( item.factors ).map( ( [ id, factor ] ) => `${ factor }×${ current.cases.find( ( c ) => c.id === id )?.name.split( ' ' )[ 0 ] ?? '?' }` ).join( ' + ' ),
		} ) ),
		...envelopes( current ).map( ( item ) => ( { id: item.id, name: item.name, kind: 'envelope' as const, detail: `max and min of ${ item.ids.length } combinations` } ) ),
	] : [];
	setsSheet.update( rows, { selected: state.setId } );
	setsBox.hidden = ! current;

}

// THE INSPECTOR: the node, member or load that is selected

const body = el( 'div', { class: 'Inspector-body' } );
const inspector = el( 'aside', { class: 'Inspector Glass' }, body );

const rows = ( pairs: Array<[ string, string ]> ): HTMLElement => el( 'table', { class: 'Facts' }, ...pairs.map( ( [ key, value ] ) => el( 'tr', {}, el( 'td', {}, key ), el( 'td', {}, value ) ) ) );
const metres = ( p: Vec3 ): string => p.map( ( v ) => round( v, 3 ) ).join( ', ' );

/** A form that adds a load to the selected node or member, in the load case. */
function loadForm( on: string, kind: 'point' | 'line' | 'area' ): HTMLElement {

	const u = units();
	const prefix = kind === 'point' ? '' : kind === 'line' ? 'Linear' : 'Planar';
	const per = kind === 'point' ? '' : kind === 'line' ? `/${ u.length }` : `/${ u.length }²`;
	const inputs = [ 'X', 'Y', 'Z' ].map( ( axis ) => {

		const input = numberInput( axis === 'Z' ? - 1 : 0, 'any' );
		input.title = `${ prefix }Force${ axis } in ${ u.force }${ per }, in the axes of the world`;
		return input;

	} );
	const caseId = isCase( state.setId ) ? state.setId : null;
	return el( 'div', { class: 'Stack' },
		el( 'div', { class: 'Muted' }, `Add ${ kind === 'area' ? 'an' : 'a' } ${ kind } load to ${ caseId ? `"${ model()?.cases.find( ( item ) => item.id === caseId )?.name }"` : 'the selected load case' }, in ${ u.force }${ per }` ),
		el( 'div', { class: 'Row Center Axes' }, ...inputs.flatMap( ( input, i ) => [ el( 'span', { class: 'Muted' }, [ 'X', 'Y', 'Z' ][ i ]! ), input ] ) ),
		button( `Add ${ kind } load`, () => {

			if ( ! caseId ) return alert( 'Select a load case first: a combination has no loads of its own.' );
			const values: LoadValues = {};
			inputs.forEach( ( input, i ) => {

				const value = Number( input.value ) * u.k;
				if ( value ) values[ `${ prefix }Force${ [ 'X', 'Y', 'Z' ][ i ] }` ] = value;

			} );
			void edit( 'Add load', ( file ) => addLoad( file, { caseId, on, values } ) );

		}, 'south' ),
	);

}

function loadList( on: string ): HTMLElement {

	const list = shownLoads().filter( ( { load } ) => load.on === on );
	if ( ! list.length ) return el( 'div', { class: 'Muted' }, 'No load in this load case.' );
	return el( 'div', { class: 'Stack' }, ...list.map( ( { load, factor } ) => el( 'button', { class: 'Link', type: 'button', onclick: () => pick( { kind: 'load', id: load.id } ) },
		`${ load.name || 'Load' }: ${ Object.entries( load.values ).filter( ( [ , v ] ) => v ).map( ( [ key, v ] ) => `${ key } ${ shown( key, v * factor ) }` ).join( ', ' ) }` ) ) );

}

function supportEditor( node: StructuralNode ): HTMLElement {

	const fixity = node.support?.fixity ?? FREE;
	const set = ( next: Fixity ): void => void edit( 'Set support', ( file ) => setSupport( file, node.id, next.some( ( value ) => value !== false ) ? next : null ) );
	return el( 'div', { class: 'Stack' },
		el( 'div', { class: 'Row' },
			button( 'Free', () => set( FREE ) ),
			button( 'Pinned', () => set( PINNED ) ),
			button( 'Fixed', () => set( FIXED ) ),
		),
		el( 'div', { class: 'Dofs' }, ...DOFS.map( ( name, i ) => {

			const value = fixity[ i ]!;
			const box = checkbox( value !== false, ( on ) => set( fixity.map( ( v, j ) => ( j === i ? on : v ) ) as Fixity ) );
			const label = el( 'label', { class: 'Inline', title: typeof value === 'number' ? `A spring of ${ value }` : DOF_HELP[ i ]! }, box, name );
			return label;

		} ) ),
	);

}

function paintInspector(): void {

	const picked = state.picked;
	inspector.hidden = ! picked || ! model();
	if ( inspector.hidden || ! picked ) return;
	const close = iconButton( 'close', 'Close', () => pick( null ) );
	if ( picked.kind === 'node' ) {

		const node = nodeOf( picked.id )!;
		const results = shownReactions().filter( ( item ) => item.on === node.id );
		body.replaceChildren(
			head( `Node ${ node.name }`, close ),
			el( 'div', { class: 'Pad Stack' },
				rows( [[ 'Position', `${ metres( node.at ) } m` ], [ 'Support', node.support?.name || 'None' ], [ 'Members', String( model()!.members.filter( ( m ) => m.nodes.includes( node.id ) ).length ) ]] ),
				el( 'h3', {}, 'Support' ), supportEditor( node ),
				el( 'h3', {}, 'Loads' ), loadList( node.id ), loadForm( node.id, 'point' ),
				...( results.length ? [ el( 'h3', {}, 'Results' ), rows( results.flatMap( ( item ) => Object.entries( item.values[ 0 ] ?? {} ).filter( ( [ , v ] ) => v ).map( ( [ key, v ] ): [ string, string ] => [ key, shown( key, v ) ] ) ) ) ] : [] ),
			),
		);

	} else if ( picked.kind === 'member' ) {

		const member = memberOf( picked.id )!;
		body.replaceChildren(
			head( `Member ${ member.name }`, close ),
			el( 'div', { class: 'Pad Stack' },
				rows( [
					[ 'Type', member.type.toLowerCase().replaceAll( '_', ' ' ) ],
					[ member.kind === 'curve' ? 'Length' : 'Area', member.kind === 'curve' ? `${ round( member.size, 3 ) } m` : `${ round( member.size, 2 ) } m²` ],
					[ 'Section', member.section || '–' ],
					[ 'Material', member.material || '–' ],
					[ 'Nodes', member.nodes.map( itemName ).join( ' – ' ) || '–' ],
					[ 'Building elements', String( member.elements.length ) ],
				] ),
				...checkFacts( member ),
				...( memberChart( member ) ? [ memberChart( member )! ] : [] ),
				el( 'h3', {}, 'Loads' ), loadList( member.id ), loadForm( member.id, member.kind === 'curve' ? 'line' : 'area' ),
			),
		);

	} else {

		const load = loadOf( picked.id )!;
		const u = units();
		const keys = Object.keys( load.values );
		body.replaceChildren(
			head( load.name || 'Load', close ),
			el( 'div', { class: 'Pad Stack' },
				rows( [[ 'On', itemName( load.on ) ], [ 'Kind', `${ load.kind } load` ], [ 'Axes', load.global ? 'World' : 'Member' ], [ 'Load cases', load.cases.map( ( id ) => model()!.cases.find( ( item ) => item.id === id )?.name ?? '?' ).join( ', ' ) ]] ),
				el( 'h3', {}, 'Values' ),
				...keys.map( ( key ) => {

					const input = numberInput( Number( round( load.values[ key ]! / ( /Displacement/.test( key ) ? 1 : u.k ), 6 ).replaceAll( ',', '' ) ), 'any' );
					input.addEventListener( 'change', () => void edit( 'Edit load', ( file ) => editLoad( file, load.id, { [ key ]: Number( input.value ) * u.k } ) ) );
					return field( `${ key } (${ shown( key, 0 ).split( ' ' ).slice( 1 ).join( ' ' ) })`, input );

				} ),
				el( 'div', { class: 'Row' }, button( 'Remove load', () => void edit( 'Remove load', ( file ) => removeLoad( file, load.id ) ), 'delete' ) ),
			),
		);

	}

}

// THE TOOLBAR: what the view shows, over the view

const setChoice = el( 'select', { class: 'Set-choice', title: 'The load case, combination or envelope that the view shows' } );
setChoice.addEventListener( 'change', () => {

	state.setId = setChoice.value;
	dirty ++;
	paint();

} );
const TOOLS: Array<[ string, string ]> = [[ 'none', '–' ], [ 'MomentY', 'My' ], [ 'MomentZ', 'Mz' ], [ 'ForceZ', 'Vz' ], [ 'ForceY', 'Vy' ], [ 'ForceX', 'N' ], [ 'MomentX', 'T' ], [ 'deformed', 'δ' ], [ 'reactions', 'R' ], [ 'utilisation', 'U' ]];
const tools = TOOLS.map( ( [ key, text ] ) => {

	const tool = el( 'button', { type: 'button', class: 'Tool', title: RESULTS[ key ]!, onclick: () => {

		state.result = key;
		dirty ++;
		paint();

	} }, text );
	tool.dataset.result = key;
	return tool;

} );
const toolbar = el( 'div', { class: 'Toolbar Glass' }, setChoice, el( 'div', { class: 'Tools', role: 'group', title: 'Result' }, ...tools ), el( 'label', { class: 'Inline Scale' }, 'Scale', scaleInput ) );
let setOptions = '';

function paintToolbar(): void {

	const current = model();
	toolbar.hidden = ! current;
	if ( ! current ) return;
	const groups: Array<[ string, Array<{ id: string, name: string }> ]> = [[ 'Load cases', current.cases ], [ 'Combinations', current.combinations ], [ 'Envelopes', envelopes( current ) ]];
	const key = JSON.stringify( groups.map( ( [ , list ] ) => list.map( ( item ) => [ item.id, item.name ] ) ) );
	if ( key !== setOptions ) {

		setOptions = key;
		setChoice.replaceChildren( ...groups.filter( ( [ , list ] ) => list.length ).map( ( [ label, list ] ) => el( 'optgroup', { label }, ...list.map( ( item ) => el( 'option', { value: item.id }, item.name ) ) ) ) );

	}

	setChoice.value = state.setId ?? '';
	for ( const tool of tools ) tool.classList.toggle( 'is-active', tool.dataset.result === state.result );

}

/** The largest and the smallest value of the result in the view, where, and for an envelope from which combination. */
interface Extreme { v: number, on: string, at: number | null, from: string | null }
function extremes(): { max: Extreme | null, min: Extreme | null } {

	const key = state.result;
	if ( key === 'none' ) return { max: null, min: null };
	let max: Extreme | null = null, min: Extreme | null = null;
	if ( key === 'utilisation' ) {

		for ( const item of checks() ) {

			if ( item.utilisation === null ) continue;
			const here = { v: item.utilisation, on: item.id, at: null, from: item.utilisationFrom };
			if ( ! max || here.v > max.v ) max = here;
			if ( ! min || here.v < min.v ) min = here;

		}

		return { max, min };

	}

	for ( const item of shownReactions() ) {

		const wanted = key === 'reactions' ? ! item.at.length : key === 'deformed' ? item.kind === 'displacement' && item.at.length : item.kind === 'force' && item.at.length;
		if ( ! wanted ) continue;
		item.values.forEach( ( values, i ) => {

			const v = key === 'deformed' ? Math.hypot( values.DisplacementX ?? 0, values.DisplacementY ?? 0, values.DisplacementZ ?? 0 ) : values[ key === 'reactions' ? 'ForceZ' : key ] ?? 0;
			const here = { v, on: item.on, at: item.at[ i ] ?? null, from: item.from?.[ i ]?.[ key === 'reactions' ? 'ForceZ' : key === 'deformed' ? 'DisplacementZ' : key ] ?? null };
			if ( ! max || v > max.v ) max = here;
			if ( ! min || v < min.v ) min = here;

		} );

	}

	return { max, min };

}

const range = el( 'div', { class: 'Range Glass' } );
function paintRange(): void {

	const { max, min } = extremes();
	range.hidden = ! model() || ! max || ! min;
	if ( range.hidden ) return;
	const key = state.result === 'reactions' ? 'ForceZ' : state.result === 'deformed' ? 'DisplacementZ' : state.result;
	const value = ( v: number ): string => ( state.result === 'utilisation' ? v.toFixed( 2 ) : shown( key, v ) );
	const setName = ( id: string | null ): string => ( id ? model()!.combinations.find( ( item ) => item.id === id )?.name.split( ':' )[ 0 ] ?? '' : '' );
	const line = ( word: string, item: Extreme, sign: string ): HTMLElement => el( 'div', { class: `Range-line ${ sign }` },
		el( 'b', {}, `${ word } ${ value( item.v ) }` ),
		el( 'span', { class: 'Muted' }, [ itemName( item.on ), item.at !== null ? `at ${ round( item.at, 2 ) } m` : '', setName( item.from ) ].filter( Boolean ).join( ' · ' ) ) );
	range.replaceChildren(
		el( 'div', { class: 'Range-title' }, state.result === 'reactions' ? 'Support reaction Fz' : RESULTS[ state.result ]! ),
		line( 'max', max!, 'is-positive' ),
		...( state.result === 'deformed' || state.result === 'utilisation' ? [] : [ line( 'min', min!, 'is-negative' ) ] ),
		...( state.result === 'utilisation' ? [ el( 'div', { class: 'Muted' }, `${ checks().filter( ( item ) => item.status !== 'ok' && item.status !== 'no result' ).length } members fail a check · no buckling` ) ] : [] ),
	);

}

/** The check of a member in the inspector: utilisation, deflection or drift, and what they come from. */
function checkFacts( member: StructuralMember ): HTMLElement[] {

	const item = checks().find( ( check ) => check.id === member.id );
	if ( ! item || item.status === 'no result' ) return [];
	const setName = ( id: string ): string => model()?.combinations.find( ( c ) => c.id === id )?.name.split( ':' )[ 0 ] ?? '';
	return [
		el( 'h3', {}, 'Check' ),
		rows( [
			[ 'Utilisation', item.utilisation === null ? 'No yield stress' : `${ item.utilisation.toFixed( 2 ) } (${ setName( item.utilisationFrom ) })` ],
			[ 'N compression, tension', `${ shown( 'ForceX', item.compression ) }, ${ shown( 'ForceX', item.tension ) }` ],
			[ 'My, Mz', `${ shown( 'MomentY', item.momentY ) }, ${ shown( 'MomentZ', item.momentZ ) }` ],
			...( item.ratio !== null ? [ [ item.role === 'beam' ? 'Deflection' : 'Drift', `${ item.role === 'beam' ? 'L' : 'h' }/${ item.ratio === Infinity ? '∞' : Math.round( item.ratio ) } (limit /${ item.limit }, ${ setName( item.ratioFrom ) })` ] as [ string, string ] ] : [] ),
			[ 'Status', item.status === 'ok' ? 'OK' : `Fails: ${ item.status }` ],
		] ),
	];

}

/** A chart of the result along a member, in the inspector: the value under the pointer. */
function memberChart( member: StructuralMember ): HTMLElement | null {

	const key = state.result;
	if ( member.kind !== 'curve' || [ 'none', 'reactions', 'utilisation' ].includes( key ) ) return null;
	const deformed = key === 'deformed';
	const list = shownReactions().filter( ( item ) => item.on === member.id && item.at.length && item.kind === ( deformed ? 'displacement' : 'force' ) );
	if ( ! list.length ) return null;
	const valueOf = ( values: LoadValues ): number => ( deformed ? - Math.hypot( values.DisplacementX ?? 0, values.DisplacementY ?? 0, values.DisplacementZ ?? 0 ) * Math.sign( - ( values.DisplacementZ ?? 0 ) || 1 ) : values[ key ] ?? 0 );
	const [ w, h, pad ] = [ 290, 120, 14 ];
	const peak = Math.max( 1e-12, ...list.flatMap( ( item ) => item.values.map( ( values ) => Math.abs( valueOf( values ) ) ) ) );
	const length = member.size;
	// a moment on the side of the tension: positive down, as the view draws it
	const down = /^Moment[YZ]$/.test( key ) || deformed ? 1 : - 1;
	const x = ( at: number ): number => pad + ( w - 2 * pad ) * at / length;
	const y = ( v: number ): number => h / 2 + down * v * ( h / 2 - pad ) / peak;
	const chart = document.createElementNS( SVG, 'svg' );
	chart.setAttribute( 'viewBox', `0 0 ${ w } ${ h }` );
	chart.classList.add( 'Chart' );
	chart.append( svg( 'line', { x1: pad, y1: h / 2, x2: w - pad, y2: h / 2, class: 'Chart-axis' } ) );
	for ( const item of list ) {

		const vals = item.values.map( valueOf );
		for ( let i = 0; i + 1 < vals.length; i ++ ) {

			const [ a, b ] = [ vals[ i ]!, vals[ i + 1 ]! ];
			const [ p, q ] = [ item.at[ i ]!, item.at[ i + 1 ]! ];
			const pieces: Array<[ number, number, number, number ]> = a * b < 0 ? [[ p, a, p + ( q - p ) * a / ( a - b ), 0 ], [ p + ( q - p ) * a / ( a - b ), 0, q, b ]] : [[ p, a, q, b ]];
			for ( const [ p1, v1, p2, v2 ] of pieces ) {

				const sign = v1 + v2 >= 0 ? 'is-positive' : 'is-negative';
				chart.append( svg( 'polygon', { points: `${ x( p1 ) },${ h / 2 } ${ x( p2 ) },${ h / 2 } ${ x( p2 ) },${ y( v2 ) } ${ x( p1 ) },${ y( v1 ) }`, class: `Fill ${ sign }` } ) );
				chart.append( svg( 'line', { x1: x( p1 ), y1: y( v1 ), x2: x( p2 ), y2: y( v2 ), class: `Outline ${ sign }` } ) );

			}

		}

	}

	const readout = el( 'div', { class: 'Muted Note' }, 'Move the pointer on the chart to read a value.' );
	const cursor = svg( 'line', { x1: 0, y1: pad / 2, x2: 0, y2: h - pad / 2, class: 'Chart-cursor', visibility: 'hidden' } );
	chart.append( cursor );
	const shownKey = deformed ? 'DisplacementZ' : key;
	chart.addEventListener( 'pointermove', ( event ) => {

		const box = chart.getBoundingClientRect();
		const at = Math.max( 0, Math.min( length, ( ( event.clientX - box.left ) * w / box.width - pad ) / ( w - 2 * pad ) * length ) );
		const read = list.map( ( item ) => {

			const i = Math.max( 0, item.at.findIndex( ( place ) => place >= at ) - 1 );
			const [ p, q ] = [ item.at[ i ]!, item.at[ i + 1 ] ?? item.at[ i ]! ];
			const t = q > p ? ( at - p ) / ( q - p ) : 0;
			return valueOf( item.values[ i ]! ) * ( 1 - t ) + valueOf( item.values[ i + 1 ] ?? item.values[ i ]! ) * t;

		} );
		cursor.setAttribute( 'x1', String( x( at ) ) );
		cursor.setAttribute( 'x2', String( x( at ) ) );
		cursor.setAttribute( 'visibility', 'visible' );
		readout.textContent = `At ${ round( at, 2 ) } m: ${ read.map( ( v ) => shown( shownKey, v ) ).join( ' / ' ) }${ deformed ? ' (displacement)' : '' }`;

	} );
	const values = list.flatMap( ( item ) => item.values.map( valueOf ) );
	return el( 'div', { class: 'Stack' },
		el( 'h3', {}, `${ RESULTS[ key ] } along the member` ),
		chart as unknown as HTMLElement,
		el( 'div', { class: 'Row Chart-ends' }, el( 'span', { class: 'is-positive' }, `max ${ shown( shownKey, Math.max( ...values ) ) }` ), el( 'span', { class: 'is-negative' }, `min ${ shown( shownKey, Math.min( ...values ) ) }` ) ),
		readout,
	);

}

// THE TABLES

const membersSheet = spreadsheet<StructuralMember>( [], {
	columns: [
		{ key: 'name', title: 'Member' },
		{ key: 'type', title: 'Type', value: ( row ) => row.type.toLowerCase().replaceAll( '_', ' ' ) },
		{ key: 'section', title: 'Section' },
		{ key: 'material', title: 'Material' },
		{ key: 'size', title: 'Length / area', align: 'end', value: ( row ) => Number( row.size.toFixed( 3 ) ) },
		{ key: 'nodes', title: 'Nodes', value: ( row ) => row.nodes.map( itemName ).join( ' – ' ) },
	],
	empty: 'No member.',
	onSelect: ( id ) => pick( { kind: 'member', id } ),
} );

const nodesSheet = spreadsheet<StructuralNode>( [], {
	columns: [
		{ key: 'name', title: 'Node' },
		{ key: 'x', title: 'X (m)', align: 'end', value: ( row ) => Number( row.at[ 0 ].toFixed( 3 ) ) },
		{ key: 'y', title: 'Y (m)', align: 'end', value: ( row ) => Number( row.at[ 1 ].toFixed( 3 ) ) },
		{ key: 'z', title: 'Z (m)', align: 'end', value: ( row ) => Number( row.at[ 2 ].toFixed( 3 ) ) },
		{ key: 'support', title: 'Support', value: ( row ) => row.support?.name ?? '' },
		{ key: 'fixity', title: 'Held', value: ( row ) => ( row.support ? DOFS.filter( ( _, i ) => row.support!.fixity[ i ] !== false ).join( ' ' ) : '' ) },
	],
	empty: 'No node.',
	onSelect: ( id ) => pick( { kind: 'node', id } ),
} );

interface LoadRow { id: string, name: string, on: string, kind: string, x: number, y: number, z: number, factor: number }
const loadsSheet = spreadsheet<LoadRow>( [], {
	columns: [
		{ key: 'name', title: 'Load' },
		{ key: 'on', title: 'On' },
		{ key: 'kind', title: 'Kind', width: '5rem' },
		{ key: 'factor', title: 'Factor', width: '5rem', align: 'end' },
		{ key: 'x', title: 'X', align: 'end', edit: 'number' },
		{ key: 'y', title: 'Y', align: 'end', edit: 'number' },
		{ key: 'z', title: 'Z', align: 'end', edit: 'number' },
	],
	empty: 'No load in this load case.',
	onSelect: ( id ) => pick( { kind: 'load', id } ),
	onEdit: ( id, column, value ) => {

		const load = loadOf( id );
		if ( ! load ) return;
		const prefix = load.kind === 'point' ? '' : load.kind === 'line' ? 'Linear' : 'Planar';
		void edit( 'Edit load', ( file ) => editLoad( file, id, { [ `${ prefix }Force${ column.toUpperCase() }` ]: Number( value ) * units().k } ) );

	},
} );

interface ResultRow { id: string, on: string, at: number, n: number, vy: number, vz: number, t: number, my: number, mz: number, ux: number, uy: number, uz: number }
const resultsSheet = spreadsheet<ResultRow>( [], {
	columns: [
		{ key: 'on', title: 'Member', width: '9rem' },
		{ key: 'at', title: 'At (m)', align: 'end' },
		...( [[ 'n', 'N' ], [ 'vy', 'Vy' ], [ 'vz', 'Vz' ], [ 't', 'T' ], [ 'my', 'My' ], [ 'mz', 'Mz' ], [ 'ux', 'ux (mm)' ], [ 'uy', 'uy (mm)' ], [ 'uz', 'uz (mm)' ]] as const ).map( ( [ key, title ] ) => ( { key, title, align: 'end' as const } ) ),
	],
	empty: 'No result for this load case.',
	limit: 200,
	onSelect: ( id ) => {

		const on = shownReactions().find( ( item ) => id.startsWith( item.id ) )?.on;
		if ( on ) pick( { kind: 'member', id: on } );

	},
} );

interface ReactionRow { id: string, node: string, fx: number, fy: number, fz: number, mx: number, my: number, mz: number }
const reactionValue = ( key: string, digits = 2 ) => ( row: ReactionRow ): number => Number( ( row[ key as keyof ReactionRow ] as number ).toFixed( digits ) );
const reactionsSheet = spreadsheet<ReactionRow>( [], {
	columns: [
		{ key: 'node', title: 'Node', width: '9rem' },
		...[ 'fx', 'fy', 'fz', 'mx', 'my', 'mz' ].map( ( key ) => ( { key, title: key.toUpperCase().replace( /^(.)(.)$/, ( _, a, b ) => `${ a }${ b.toLowerCase() }` ), align: 'end' as const, value: reactionValue( key ) } ) ),
	],
	empty: 'No support reaction for this load case.',
	onSelect: ( id ) => {

		const on = shownReactions().find( ( item ) => item.id === id )?.on;
		if ( on ) pick( { kind: 'node', id: on } );

	},
} );

interface CheckRow { id: string, name: string, role: string, section: string, utilisation: number | string, from: string, ratio: string, status: string }
const checksSheet = spreadsheet<CheckRow>( [], {
	columns: [
		{ key: 'name', title: 'Member', width: '9rem' },
		{ key: 'role', title: 'Role', width: '5rem' },
		{ key: 'section', title: 'Section' },
		{ key: 'utilisation', title: 'Utilisation', align: 'end' },
		{ key: 'from', title: 'Combination' },
		{ key: 'ratio', title: 'L/δ, h/δ', align: 'end' },
		{ key: 'status', title: 'Status' },
	],
	empty: 'No check: no result of a combination.',
	rowClass: ( row ) => ( row.status === 'OK' || row.status === '–' ? '' : 'is-failing' ),
	onSelect: ( id ) => pick( { kind: 'member', id } ),
} );

const tableTabs = tabs( [
	{ id: 'members', label: 'Members', content: membersSheet },
	{ id: 'nodes', label: 'Nodes', content: nodesSheet },
	{ id: 'loads', label: 'Loads', content: loadsSheet },
	{ id: 'results', label: 'Results', content: resultsSheet },
	{ id: 'reactions', label: 'Reactions', content: reactionsSheet },
	{ id: 'checks', label: 'Checks', content: checksSheet },
], ( id ) => {

	state.table = id;
	paint();

} );
const tables = el( 'section', { class: 'Tables Glass' }, tableTabs );

function paintTables(): void {

	const current = model();
	tables.hidden = ! current;
	if ( ! current ) return;
	const u = units();
	const selected = state.picked?.id ?? null;
	membersSheet.update( current.members, { selected } );
	nodesSheet.update( current.nodes, { selected } );
	loadsSheet.update( shownLoads().map( ( { load, factor } ) => {

		const [ x, y, z ] = forceOf( load.values ).map( ( v ) => Number( ( v / u.k ).toFixed( 3 ) ) );
		return { id: load.id, name: load.name, on: itemName( load.on ), kind: load.kind, x: x!, y: y!, z: z!, factor };

	} ), { selected } );
	const k = u.k;
	reactionsSheet.update( shownReactions().filter( ( item ) => ! item.at.length && nodeOf( item.on ) ).map( ( item ) => {

		const v = item.values[ 0 ] ?? {};
		const name = itemName( item.on ) + ( item.id.endsWith( ':max' ) ? ' max' : item.id.endsWith( ':min' ) ? ' min' : '' );
		return { id: item.id, node: name, fx: ( v.ForceX ?? 0 ) / k, fy: ( v.ForceY ?? 0 ) / k, fz: ( v.ForceZ ?? 0 ) / k, mx: ( v.MomentX ?? 0 ) / k, my: ( v.MomentY ?? 0 ) / k, mz: ( v.MomentZ ?? 0 ) / k };

	} ), { selected } );
	const setName = ( id: string ): string => current.combinations.find( ( item ) => item.id === id )?.name.split( ':' )[ 0 ] ?? '';
	checksSheet.update( checks().slice().sort( ( a, b ) => ( b.utilisation ?? - 1 ) - ( a.utilisation ?? - 1 ) ).map( ( item ) => ( {
		id: item.id, name: item.name, role: item.role, section: item.section,
		utilisation: item.utilisation === null ? '–' : Number( item.utilisation.toFixed( 3 ) ),
		from: setName( item.utilisationFrom ),
		ratio: item.ratio === null ? '' : item.ratio === Infinity ? '∞' : `${ Math.round( item.ratio ) } (≥ ${ item.limit })`,
		status: item.status === 'ok' ? 'OK' : item.status === 'no result' ? '–' : `Fails: ${ item.status }`,
	} ) ), { selected } );
	// a row for each place along each member: its forces and its displacements
	const reactions = shownReactions();
	const fix = ( v: number | undefined, scale: number, digits = 2 ): number => Number( ( ( v ?? 0 ) / scale ).toFixed( digits ) );
	resultsSheet.update( reactions.filter( ( item ) => item.kind === 'force' && item.at.length ).flatMap( ( item ) => {

		const tail = item.id.endsWith( ':max' ) ? ':max' : item.id.endsWith( ':min' ) ? ':min' : '';
		const moves = reactions.find( ( other ) => other.kind === 'displacement' && other.on === item.on && other.id.endsWith( tail ) && other.at.length === item.at.length );
		return item.at.map( ( at, i ) => {

			const f = item.values[ i ] ?? {}, d = moves?.values[ i ] ?? {};
			return {
				id: `${ item.id }-${ i }`, on: itemName( item.on ) + ( tail ? ` ${ tail.slice( 1 ) }` : '' ), at: Number( at.toFixed( 3 ) ),
				n: fix( f.ForceX, k ), vy: fix( f.ForceY, k ), vz: fix( f.ForceZ, k ), t: fix( f.MomentX, k ), my: fix( f.MomentY, k ), mz: fix( f.MomentZ, k ),
				ux: fix( d.DisplacementX, 0.001 ), uy: fix( d.DisplacementY, 0.001 ), uz: fix( d.DisplacementZ, 0.001 ),
			};

		} );

	} ) );

}

// THE WELCOME

const busyNote = el( 'div', { class: 'Busy Glass', hidden: true } );
const welcome = el( 'div', { class: 'Welcome Glass' },
	// a picture of each example (scripts/structural-thumbnails.mjs), and its name
	el( 'div', { class: 'Examples' }, ...EXAMPLES.map( ( item ) => el( 'button', { class: 'Example', type: 'button', title: item.text, onclick: () => void open( [ item.href ] ) },
		el( 'img', { src: item.picture, alt: '', width: 160, height: 160 } ), el( 'b', {}, item.name ) ) ) ),
	el( 'div', { class: 'Row' }, primary( button( 'Open IFC file', () => fileInput.click(), 'folder_open' ) ) ),
);

// ALL TOGETHER

const hud = el( 'div', { class: 'Hud' }, side, toolbar, range, inspector, busyNote, welcome, tables );
// on a small screen the view fills the page, and the bar opens one panel at a time; the inspector covers it
const sheets = sheetBar( {
	root: hud,
	items: [
		{ id: 'model', label: 'Model', icon: 'tune', panel: side },
		{ id: 'tables', label: 'Tables', icon: 'table_rows', panel: tables, when: () => Boolean( model() ) },
	],
	actions: [ button( 'Fit', fit, 'fit_screen' ) ],
	covered: () => ! inspector.hidden,
	onChange: () => pick( null ),
} );
hud.append( sheets );

function paint(): void {

	hud.classList.toggle( 'is-hidden', state.hidden );
	welcome.hidden = context.models.length > 0 || Boolean( state.busy );
	busyNote.hidden = ! state.busy;
	busyNote.textContent = state.busy;
	paintSide();
	paintToolbar();
	paintRange();
	paintInspector();
	paintTables();
	sheets.refresh();

}

document.body.append( el( 'div', { class: 'App' }, viewer, overlay, hud, fileInput ) );
// a click on the view away from the drawing clears the selection
viewer.addEventListener( 'pointerdown', () => {

	if ( state.picked ) pick( null );

} );
// an IFC edit, an undo or a redo changes the revision of the model
subscribe( context, ( data ) => data.models.map( ( item ) => `${ item.id }:${ item.revision }:${ item.live }` ).join( ' ' ), () => void reread() );
// a click on a building element selects the member that stands for it
subscribe( context, ( data ) => data.active?.guid ?? null, ( guid ) => {

	const member = guid ? model()?.members.find( ( item ) => item.elements.includes( guid ) ) : null;
	if ( member && state.picked?.id !== member.id ) {

		state.picked = { kind: 'member', id: member.id };
		dirty ++;
		paint();

	}

} );
paint();
requestAnimationFrame( frame );

window.addEventListener( 'keydown', ( event ) => {

	if ( event.defaultPrevented || isTyping() || event.altKey ) return;
	const key = event.key.toLowerCase();
	const command = event.ctrlKey || event.metaKey;
	if ( command && key === 'z' ) void ( event.shiftKey ? redo( context ) : undo( context ) );
	else if ( command && key === 'y' ) void redo( context );
	else if ( command ) return;
	else if ( key === 'h' ) {

		state.hidden = ! state.hidden;
		paint();

	} else if ( key === 'f' ) fit();
	else if ( key === 'escape' ) pick( null );
	else return;
	event.preventDefault();

} );

window.bonsai = { engine, context, lib, state, ready: true };

const sources = new URLSearchParams( location.search ).getAll( 'src' );
if ( sources.length ) await open( sources.map( ( src ) => new URL( src, location.href ).href ) );
