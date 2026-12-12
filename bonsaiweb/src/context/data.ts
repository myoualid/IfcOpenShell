// This file was generated with the assistance of an AI coding tool.
//
// The data of a context: the blank record, the functions that read it, and
// what undo keeps. A domain keeps its own changes: src/object/state.ts for
// the objects, src/model/load.ts for a new model entry.
//
// Objects are named by GlobalId, never by viewer object id: those die with
// the page.

import type { ContextData, Federation, ModelEntry, ObjectState, Transform, Vec3 } from './types.js';

/** The schema of the .bonsaiweb.json: the data that is not the .ifcfed. */
export const DATA_SCHEMA = 'bonsaiweb/1';
/** The schema of the .ifcfed. */
export const IFCFED_SCHEMA = 'ifcfed/1';

export function blankFederation( now = new Date().toISOString() ): Federation {

	return {
		schema: IFCFED_SCHEMA,
		name: 'federation',
		created: now,
		modified: now,
		unit: { name: 'METRE', prefix: '' },
		origin: null,
		groups: [],
		models: [],
		homeView: null,
	};

}

export function blankData(): ContextData {

	return {
		federation: blankFederation(),
		views: [],
		objects: {},
		render: { background: null, mode: null, fog: null, shading: null, edges: null, ambientOcclusion: null, sky: null, ground: null, shadows: null, transparency: null, backfaceCulling: null, sectionCaps: null, sectionCapStyle: null },
		sections: null,
		selection: [],
		active: null,
		viewerFlags: null,
		navPreset: null,
		snapshot: { size: 'viewport', transparent: false },
		measure: null,
		geo: null,
		plugins: {},
		models: [],
		undo: { undo: 0, redo: 0 },
		lastSave: { revision: 0, models: {} },
	};

}

/**
 * Returns the value as three numbers, or [ 0, 0, 0 ] when it is not a list of
 * three items.
 */
export function vec3( value: unknown ): Vec3 {

	if ( ! Array.isArray( value ) || value.length !== 3 ) return [ 0, 0, 0 ];
	return [ Number( value[ 0 ] ) || 0, Number( value[ 1 ] ) || 0, Number( value[ 2 ] ) || 0 ];

}

const sameVec = ( a: number[], b: number[] ): boolean => a.length === b.length && a.every( ( n, i ) => n === b[ i ] );

export function isDefaultTransform( transform: Transform | null | undefined ): boolean {

	if ( ! transform ) return true;
	const zero: Vec3 = [ 0, 0, 0 ];
	return transform.aFrame === 'ModelGlobal'
		&& sameVec( transform.a, zero )
		&& sameVec( transform.b, zero )
		&& sameVec( transform.rxyzDeg, zero )
		&& sameVec( transform.pivot, zero );

}

// MODELS

export function findModel( data: ContextData, modelId: string ): ModelEntry | null {

	return data.federation.models.find( ( model ) => model.id === modelId ) ?? null;

}

// Whether a group and every group above it are visible; true for no group.
function groupOpen( federation: Federation, groupId: string ): boolean {

	if ( ! groupId ) return true;
	const walk = ( list: Federation[ 'groups' ], ancestorsOpen: boolean ): boolean | null => {

		for ( const group of list ) {

			const open = ancestorsOpen && group.visible !== false;
			if ( group.id === groupId ) return open;
			const nested = walk( group.children ?? [], open );
			if ( nested !== null ) return nested;

		}

		return null;

	};

	return walk( federation.groups ?? [], true ) !== false;

}

/** A model is drawn when it and every group above it are visible. */
export function isModelVisible( federation: Federation, model: ModelEntry | null | undefined ): boolean {

	if ( ! model || model.visible === false ) return false;
	return groupOpen( federation, model.groupId );

}

// OBJECTS

/**
 * The object state of a model. When the model has no state, all its objects are
 * shown.
 */
export function objectState( data: ContextData, modelId: string ): ObjectState {

	return data.objects[ modelId ] ?? { base: 'shown', except: [], colors: {} };

}

/**
 * Returns a function that tells if the object with a GlobalId is visible. It
 * reads `except` one time, not at each call.
 */
export function visibilityOf( entry: ObjectState ): ( guid: string ) => boolean {

	const listed = new Set( entry.except );
	const shown = entry.base === 'shown';
	return ( guid ) => listed.has( guid ) !== shown;

}

// UNDO

/**
 * Undo puts back earlier data, but the undo history does not record the load
 * and the close of models. Thus the result has the models of `current`, in the
 * order of `current`; the other fields of each model come from `target`. The
 * page facts do not change.
 */
export function keepModels( target: ContextData, current: ContextData ): ContextData {

	const earlier = new Map( target.federation.models.map( ( model ) => [ model.id, model ] ) );
	const models = current.federation.models.map( ( model ) => earlier.get( model.id ) ?? model );
	const ids = new Set( models.map( ( model ) => model.id ) );
	const objects = Object.fromEntries( Object.entries( target.objects ).filter( ( [ modelId ] ) => ids.has( modelId ) ) );
	return { ...target, federation: { ...target.federation, models }, objects, models: current.models, undo: current.undo, lastSave: current.lastSave };

}
