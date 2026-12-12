// This file was generated with the assistance of an AI coding tool.
//
// Clash coordination as operations on a context: the rules (clash sets), a
// run in the convert worker, the status of each clash, and a clash on
// screen. The data is the clash plugin's (context.plugins.clash): a save
// writes it, and each change is one undo step.

import { update } from '../context/context.js';
import { bonsaiError } from '../context/errors.js';
import { defineOperation, needsEngine, needsViewer } from '../context/operation.js';
import type { Context, Vec3 } from '../context/types.js';
import { isDefaultTransform } from '../context/data.js';
import { modelBytes, viewerOf } from '../engine/access.js';
import { whenSettled } from '../engine/engine.js';
import { clashInWorker } from '../engine/geometry.js';
import { clearColors, setObjectsColor } from '../object/state.js';
import { select } from '../object/selection.js';
import { fitSelection, setCamera } from '../view/camera.js';
import { definePlugin, pluginData, setPluginData } from '../shell/plugins.js';
import { mergeRun } from './results.js';
import type { Clash, ClashChanges, ClashData, ClashRule, ClashStatus } from './types.js';

/**
 * The colour of element A of the clash on screen.
 *
 * @example
 * ```ts
 * import { CLASH_COLOR_A, CLASH_COLOR_B } from '@aeco-dev/bonsaiweb';
 *
 * // a legend in the colours of the view
 * document.body.style.setProperty( '--clash-a', CLASH_COLOR_A );
 * document.body.style.setProperty( '--clash-b', CLASH_COLOR_B );
 * ```
 */
export const CLASH_COLOR_A = '#ff7a45';
/**
 * The colour of element B of the clash on screen.
 *
 * @example
 * ```ts
 * import { CLASH_COLOR_B } from '@aeco-dev/bonsaiweb';
 *
 * document.body.style.setProperty( '--clash-b', CLASH_COLOR_B );
 * ```
 */
export const CLASH_COLOR_B = '#4dabf7';

/**
 * The clash plugin: the data of the rules and their runs, in
 * context.plugins.clash. The operations of this module read and write it; a
 * page needs no shell for them. The app apps/coordinate shows them.
 *
 * @example
 * ```ts
 * import { clash, createContext } from '@aeco-dev/bonsaiweb';
 *
 * const context = createContext();
 * console.log( clash.id, context.plugins.clash );   // the rules and the runs, as a save writes them
 * ```
 */
export const clash = /* @__PURE__ */ definePlugin<ClashData>( {
	id: 'clash',
	name: 'Clash',
	data: { version: 1, initial: { rules: [], runs: {} } },
} );

/**
 * The rules and the runs of a context.
 *
 * @example
 * ```ts
 * import { addClashRule, clashData, createContext } from '@aeco-dev/bonsaiweb';
 *
 * const context = createContext();
 * addClashRule( context, { name: 'Walls' } );
 * console.log( clashData( context ).rules.map( ( rule ) => rule.name ) );   // [ 'Walls' ]
 * ```
 */
export const clashData = ( context: Context ): ClashData => pluginData( context, clash );

const write = ( context: Context, change: ( data: ClashData ) => ClashData ): void => setPluginData( context, clash, change( clashData( context ) ) );

const ruleOf = ( context: Context, ruleId: string ): ClashRule => {

	const rule = clashData( context ).rules.find( ( item ) => item.id === ruleId );
	if ( ! rule ) throw bonsaiError( 'NOT_FOUND', `no clash set ${ ruleId }` );
	return rule;

};

/**
 * The clash of a rule with this key, from its last run.
 *
 * @example
 * ```ts
 * import { addClashRule, clashData, createContext, createEngine, findClash, loadModel, runClash } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 * const id = addClashRule( context );
 * await runClash( context, id );
 * const [ first ] = clashData( context ).runs[ id ]!.clashes;
 * if ( first ) console.log( findClash( context, id, first.key )?.status );   // 'new'
 * ```
 */
export function findClash( context: Context, ruleId: string, key: string ): Clash | null {

	return clashData( context ).runs[ ruleId ]?.clashes.find( ( item ) => item.key === key ) ?? null;

}

/**
 * Adds a clash set. With no changes, it tests every element of the
 * federation against each other (intersection, 2 mm tolerance). Returns its id.
 *
 * @example
 * ```ts
 * import { addClashRule, createContext } from '@aeco-dev/bonsaiweb';
 *
 * const context = createContext();
 * addClashRule( context, { name: 'Ducts vs beams', a: { models: [], classes: 'IfcDuctSegment' }, b: { models: [], classes: 'IfcBeam' } } );
 * ```
 *
 * @function
 */
export const addClashRule = /* @__PURE__ */ defineOperation( {
	id: 'addClashRule',
	label: 'Add clash set',
	undoable: true,
	run: ( context: Context, changes: Partial<Omit<ClashRule, 'id'>> = {} ): string => {

		const { rules } = clashData( context );
		let n = rules.length + 1;
		while ( rules.some( ( rule ) => rule.id === `clash-${ n }` ) ) n ++;
		const rule: ClashRule = {
			id: `clash-${ n }`,
			name: `Clash set ${ n }`,
			mode: 'intersection',
			tolerance: 0.002,
			clearance: 0.05,
			allowTouching: false,
			checkAll: false,
			a: { models: [], classes: '' },
			b: null,
			...changes,
		};
		write( context, ( data ) => ( { ...data, rules: [ ...data.rules, rule ] } ) );
		return rule.id;

	},
} );

/**
 * Changes a clash set. The results of its last run stay until the next run.
 *
 * @example
 * ```ts
 * import { addClashRule, createContext, editClashRule } from '@aeco-dev/bonsaiweb';
 *
 * const context = createContext();
 * const id = addClashRule( context );
 * editClashRule( context, id, { name: 'Ducts / beams', mode: 'clearance', clearance: 0.05 } );
 * ```
 *
 * @function
 */
export const editClashRule = /* @__PURE__ */ defineOperation( {
	id: 'editClashRule',
	label: 'Edit clash set',
	undoable: true,
	run: ( context: Context, ruleId: string, changes: Partial<Omit<ClashRule, 'id'>> ): void => {

		ruleOf( context, ruleId );
		write( context, ( data ) => ( { ...data, rules: data.rules.map( ( rule ) => ( rule.id === ruleId ? { ...rule, ...changes } : rule ) ) } ) );

	},
} );

/**
 * Removes a clash set and its results.
 *
 * @example
 * ```ts
 * import { addClashRule, createContext, removeClashRule } from '@aeco-dev/bonsaiweb';
 *
 * const context = createContext();
 * const id = addClashRule( context );
 * removeClashRule( context, id );   // one undo step
 * ```
 *
 * @function
 */
export const removeClashRule = /* @__PURE__ */ defineOperation( {
	id: 'removeClashRule',
	label: 'Remove clash set',
	undoable: true,
	run: ( context: Context, ruleId: string ): void => {

		ruleOf( context, ruleId );
		write( context, ( data ) => {

			const { [ ruleId ]: _, ...runs } = data.runs;
			return { rules: data.rules.filter( ( rule ) => rule.id !== ruleId ), runs };

		} );

	},
} );

/**
 * Runs a clash set in the convert worker, on the IFC data of the models of
 * the federation. A clash found before keeps its status; one that is gone
 * becomes resolved. Resolves with the number of clashes found.
 *
 * @example
 * ```ts
 * import { addClashRule, clashData, createContext, createEngine, loadModel, runClash } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 *
 * const id = addClashRule( context );
 * console.log( await runClash( context, id ) );        // the number of clashes
 * console.log( clashData( context ).runs[ id ] );      // each clash, its points and status
 * ```
 *
 * @function
 */
export const runClash = /* @__PURE__ */ defineOperation( {
	id: 'runClash',
	label: 'Run clash set',
	undoable: true,
	available: needsEngine,
	run: async ( context: Context, ruleId: string ): Promise<number> => {

		const rule = ruleOf( context, ruleId );
		const wanted = new Set( [ ...rule.a.models, ...( rule.b?.models ?? [] ) ] );
		const all = ! rule.a.models.length || ( rule.b !== null && ! rule.b.models.length );
		const notes: string[] = [];
		const models = [];
		for ( const entry of context.federation.models ) {

			if ( ! all && ! wanted.has( entry.id ) ) continue;
			const { ifc } = modelBytes( context, entry.id );
			if ( ! ifc ) {

				notes.push( `${ entry.displayName || entry.id }: no IFC data (an .ifcview has geometry only)` );
				continue;

			}

			if ( ! isDefaultTransform( entry.transform ) ) notes.push( `${ entry.displayName || entry.id }: tested where its file puts it, not at its federation position` );
			models.push( { id: entry.id, bytes: ifc.data, filename: ifc.name } );

		}

		if ( ! models.length ) throw bonsaiError( 'NOT_FOUND', 'no model with IFC data to test' );
		const detection = await clashInWorker( context.engine!, models, rule );
		const at = new Date().toISOString();
		const previous = clashData( context ).runs[ ruleId ]?.clashes ?? [];
		const clashes = mergeRun( detection.hits, previous, at );
		write( context, ( data ) => ( { ...data, runs: { ...data.runs, [ ruleId ]: { at, elements: detection.elements, ms: Math.round( detection.ms ), clashes, notes } } } ) );
		return detection.hits.length;

	},
} );

/**
 * Changes the status, the assignee, the comment or the viewpoint of many
 * clashes of a rule: one undo step. A viewpoint of undefined removes it.
 * Returns the number of clashes changed.
 *
 * @example
 * ```ts
 * import { addClashRule, clashData, createContext, createEngine, editClashes, loadModel, runClash } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 * const id = addClashRule( context );
 * await runClash( context, id );
 *
 * // every clash of location 1 goes to the MEP lead: one undo step
 * const keys = clashData( context ).runs[ id ]!.clashes.filter( ( item ) => item.group === 1 ).map( ( item ) => item.key );
 * editClashes( context, id, keys, { status: 'active', assignee: 'MEP lead' } );
 * ```
 *
 * @function
 */
export const editClashes = /* @__PURE__ */ defineOperation( {
	id: 'editClashes',
	label: 'Edit clashes',
	undoable: true,
	run: ( context: Context, ruleId: string, keys: readonly string[], changes: ClashChanges ): number => {

		ruleOf( context, ruleId );
		const run = clashData( context ).runs[ ruleId ];
		const wanted = new Set( keys );
		const count = run?.clashes.filter( ( item ) => wanted.has( item.key ) ).length ?? 0;
		if ( ! run || ! count ) return 0;
		const change = ( item: Clash ): Clash => {

			const next = { ...item, ...changes };
			if ( 'viewpoint' in changes && ! changes.viewpoint ) delete next.viewpoint;
			return next;

		};

		write( context, ( data ) => ( { ...data, runs: { ...data.runs, [ ruleId ]: { ...run, clashes: run.clashes.map( ( item ) => ( wanted.has( item.key ) ? change( item ) : item ) ) } } } ) );
		return count;

	},
} );

/**
 * Changes the status, the assignee, the comment or the viewpoint of a clash.
 *
 * @example
 * ```ts
 * import { addClashRule, clashData, createContext, createEngine, editClash, loadModel, runClash } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 * const id = addClashRule( context );
 * await runClash( context, id );
 * const [ first ] = clashData( context ).runs[ id ]!.clashes;
 * if ( first ) editClash( context, id, first.key, { assignee: 'MEP lead', comment: 'Lower the duct by 100 mm' } );
 * ```
 *
 * @function
 */
export const editClash = /* @__PURE__ */ defineOperation( {
	id: 'editClash',
	label: 'Edit clash',
	undoable: true,
	run: ( context: Context, ruleId: string, key: string, changes: ClashChanges ): void => {

		if ( ! findClash( context, ruleId, key ) ) throw bonsaiError( 'NOT_FOUND', `no clash ${ key }` );
		editClashes( context, ruleId, [ key ], changes );

	},
} );

/**
 * Saves the camera of now as the viewpoint of clashes: showClash() goes
 * back to it. The viewpoint is also what an issue (BCF) needs.
 *
 * @example
 * ```ts
 * import { addClashRule, clashData, createContext, createEngine, loadModel, runClash, saveClashViewpoint, showClash } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 * const id = addClashRule( context );
 * await runClash( context, id );
 * const [ first ] = clashData( context ).runs[ id ]!.clashes;
 * if ( first ) {
 *
 * 	await showClash( context, id, first.key );
 * 	saveClashViewpoint( context, id, [ first.key ] );   // showClash() comes back to this camera
 *
 * }
 * ```
 *
 * @function
 */
export const saveClashViewpoint = /* @__PURE__ */ defineOperation( {
	id: 'saveClashViewpoint',
	label: 'Save clash viewpoint',
	undoable: true,
	available: needsViewer,
	run: ( context: Context, ruleId: string, keys: readonly string[] ): number => {

		const { target, distance, yaw, pitch, ortho } = viewerOf( context ).getCamera();
		return editClashes( context, ruleId, keys, { viewpoint: { target: [ ...target ], distance, yaw, pitch, ortho: Boolean( ortho ) } } );

	},
} );

/**
 * Sets the status of a clash.
 *
 * @example
 * ```ts
 * import { addClashRule, clashData, createContext, createEngine, loadModel, runClash, setClashStatus } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 * const id = addClashRule( context );
 * await runClash( context, id );
 * const [ first ] = clashData( context ).runs[ id ]!.clashes;
 * if ( first ) setClashStatus( context, id, first.key, 'approved' );
 * ```
 *
 * @function
 */
export const setClashStatus = /* @__PURE__ */ defineOperation( {
	id: 'setClashStatus',
	label: 'Set clash status',
	undoable: true,
	run: ( context: Context, ruleId: string, key: string, status: ClashStatus ): void => editClash( context, ruleId, key, { status } ),
} );

/**
 * Shows a clash: its two elements in the colours of A and B (other colours
 * are cleared), selected, and the camera on them: its saved viewpoint, or
 * a fit on the two with the clash point in the middle.
 *
 * @example
 * ```ts
 * import { addClashRule, clashData, createContext, createEngine, loadModel, runClash, showClash } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 * const id = addClashRule( context );
 * await runClash( context, id );
 * const [ first ] = clashData( context ).runs[ id ]!.clashes;
 * if ( first ) await showClash( context, id, first.key );
 * ```
 *
 * @function
 */
export const showClash = /* @__PURE__ */ defineOperation( {
	id: 'showClash',
	label: 'Show clash',
	undoable: true,
	available: needsViewer,
	run: async ( context: Context, ruleId: string, key: string ): Promise<void> => {

		const found = findClash( context, ruleId, key );
		if ( ! found ) throw bonsaiError( 'NOT_FOUND', `no clash ${ key }` );
		update( context, ( draft ) => {

			clearColors( draft );
			setObjectsColor( draft, new Map( [[ found.a.model, [ found.a.guid ]]] ), CLASH_COLOR_A );
			setObjectsColor( draft, new Map( [[ found.b.model, [ found.b.guid ]]] ), CLASH_COLOR_B );

		} );
		await whenSettled( context.engine! );
		select( context, [ found.a.guid, found.b.guid ] );
		if ( found.viewpoint ) {

			setCamera( context, found.viewpoint );
			return;

		}

		// the distance of a fit on the two elements, and the clash point in the middle of the screen
		fitSelection( context );
		const middle = clashPointInViewer( context, [ 0, 1, 2 ].map( ( i ) => ( found.p1[ i ]! + found.p2[ i ]! ) / 2 ) as Vec3 );
		if ( middle ) setCamera( context, { target: middle } );

	},
} );

/**
 * A point of a clash (world metres) in viewer coordinates, for
 * viewer.projectWorld(). The viewer draws the world about the false origin:
 * worldOrigin() is where world 0, 0, 0 is drawn, and the false origin turns
 * the world about Z.
 *
 * @example
 * ```ts
 * import { addClashRule, clashData, clashPointInViewer, createContext, createEngine, loadModel, runClash } from '@aeco-dev/bonsaiweb';
 *
 * const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
 * const context = createContext( engine );
 * await loadModel( context, '/model.ifc' );
 * const id = addClashRule( context );
 * await runClash( context, id );
 * const [ first ] = clashData( context ).runs[ id ]!.clashes;
 * // where the clash is on the screen
 * const at = first ? clashPointInViewer( context, first.p1 ) : null;
 * if ( at ) console.log( engine.viewer?.projectWorld( at ) );
 * ```
 */
export function clashPointInViewer( context: Context, point: Vec3 ): Vec3 | null {

	const viewer = context.engine?.viewer;
	if ( ! viewer ) return null;
	const origin = viewer.worldOrigin();
	const falseOrigin = viewer.getFalseOrigin();
	const turn = ( deg: number, [ x, y, z ]: Vec3 ): Vec3 => {

		const r = deg * Math.PI / 180;
		return [ x * Math.cos( r ) - y * Math.sin( r ), x * Math.sin( r ) + y * Math.cos( r ), z ];

	};

	// the turn that sends the false origin to the viewer's 0, 0, 0
	let deg = falseOrigin?.rzDeg ?? 0;
	if ( falseOrigin && deg ) {

		const xyz = falseOrigin.xyz.map( ( v ) => - v ) as Vec3;
		const miss = ( d: number ): number => {

			const p = turn( d, xyz );
			return Math.hypot( p[ 0 ] - origin[ 0 ], p[ 1 ] - origin[ 1 ] );

		};

		if ( miss( - deg ) < miss( deg ) ) deg = - deg;

	}

	const p = turn( deg, point );
	return [ origin[ 0 ] + p[ 0 ], origin[ 1 ] + p[ 1 ], origin[ 2 ] + p[ 2 ] ];

}
