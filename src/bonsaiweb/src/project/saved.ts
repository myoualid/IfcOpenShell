// This file was generated with the assistance of an AI coding tool.
//
// The saved branch of a project, and the functions that read and change
// it. A function that changes it takes a draft:
//
//   update( project, ( draft ) => setObjectsVisible( draft.saved, guids, false ) );
//
// Objects are named by GlobalId, never by viewer object id: those die with
// the page.

import { basename, newId, normalizeRelativePath } from './paths.js';
import type { Federation, ModelEntry, ObjectState, Saved, Transform, Vec3 } from './types.js';

/** The schema of the .bonsaiweb.json, the part of `saved` that is not the .ifcfed. */
export const SAVED_SCHEMA = 'bonsaiweb/1';
/** The schema of the .ifcfed. */
export const IFCFED_SCHEMA = 'ifcfed/1';

export function blankFederation( now = new Date().toISOString() ): Federation {

	return {
		schema: IFCFED_SCHEMA,
		name: 'project',
		created: now,
		modified: now,
		unit: { name: 'METRE', prefix: '' },
		origin: null,
		groups: [],
		models: [],
		homeView: null,
	};

}

export function blankSaved(): Saved {

	return {
		federation: blankFederation(),
		views: [],
		objects: {},
		render: { background: null, mode: null, fog: null, shading: null, edges: null, ambientOcclusion: null },
		sections: null,
		plugins: {},
	};

}

/** Three numbers, or [ 0, 0, 0 ]. */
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

export function findModel( saved: Saved, modelId: string ): ModelEntry | null {

	return saved.federation.models.find( ( model ) => model.id === modelId ) ?? null;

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

/**
 * The entry of a file added outside a project: a local model whose path is
 * the file name. A `.ifc` arriving after its `.ifcview` takes over the path.
 * Returns the model id.
 */
export function addLocalModel( saved: Saved, filename: string, modelId: string | null = null ): string {

	const path = normalizeRelativePath( filename ) || 'model.ifc';
	const existing = modelId ? findModel( saved, modelId ) : null;
	if ( existing ) {

		if ( /\.ifc$/i.test( path ) && /\.ifcview$/i.test( existing.path ) ) {

			if ( existing.displayName === basename( existing.path ) ) existing.displayName = basename( path );
			existing.path = path;

		}

		return existing.id;

	}

	const model: ModelEntry = {
		id: modelId ?? newId(),
		displayName: basename( path ) || path,
		connector: 'local',
		path,
		sourceData: {},
		transform: null,
		visible: true,
		groupId: '',
	};
	saved.federation.models.push( model );
	return model.id;

}

// OBJECTS

const SHOWN: ObjectState = /* @__PURE__ */ Object.freeze( { base: 'shown', except: [], colors: {} } ) as ObjectState;

function objectsOf( saved: Saved, modelId: string ): ObjectState {

	saved.objects[ modelId ] ??= { base: 'shown', except: [], colors: {} };
	return saved.objects[ modelId ];

}

/** The object state of a model: every object shown when it has none. */
export function objectState( saved: Saved, modelId: string ): ObjectState {

	return saved.objects[ modelId ] ?? { ...SHOWN, except: [], colors: {} };

}

export function isObjectVisible( entry: ObjectState, guid: string ): boolean {

	const listed = entry.except.includes( guid );
	return entry.base === 'shown' ? ! listed : listed;

}

/** `guidsByModel`: model id → GlobalIds. */
export function setObjectsVisible( saved: Saved, guidsByModel: Map<string, Iterable<string>>, visible: boolean ): void {

	for ( const [ modelId, guids ] of guidsByModel ) {

		const entry = objectsOf( saved, modelId );
		const except = new Set( entry.except );
		const listHidden = entry.base === 'shown';
		for ( const guid of guids ) {

			if ( listHidden !== visible ) except.add( guid );
			else except.delete( guid );

		}

		entry.except = [ ...except ].sort();

	}

}

export function setAllObjectsVisible( saved: Saved, modelIds: Iterable<string>, visible: boolean ): void {

	for ( const modelId of modelIds ) {

		const entry = objectsOf( saved, modelId );
		entry.base = visible ? 'shown' : 'hidden';
		entry.except = [];

	}

}

/** Hides everything of these models but the objects given. */
export function isolateObjects( saved: Saved, modelIds: Iterable<string>, guidsByModel: Map<string, Iterable<string>> ): void {

	for ( const modelId of modelIds ) {

		const entry = objectsOf( saved, modelId );
		entry.base = 'hidden';
		entry.except = [ ...new Set( guidsByModel.get( modelId ) ?? [] ) ].sort();

	}

}

/** Paints objects with one colour; null takes their colour away. */
export function setObjectsColor( saved: Saved, guidsByModel: Map<string, Iterable<string>>, color: string | null ): void {

	for ( const [ modelId, guids ] of guidsByModel ) {

		const entry = objectsOf( saved, modelId );
		const painted = new Set( guids );
		for ( const key of Object.keys( entry.colors ) ) {

			const kept = ( entry.colors[ key ] ?? [] ).filter( ( guid ) => ! painted.has( guid ) );
			if ( kept.length ) entry.colors[ key ] = kept;
			else delete entry.colors[ key ];

		}

		if ( color ) entry.colors[ color ] = [ ...painted ].sort();

	}

}

export function clearColors( saved: Saved ): void {

	for ( const entry of Object.values( saved.objects ) ) entry.colors = {};

}

// UNDO

/**
 * Undo puts back an earlier saved branch, but models load and close outside
 * the undo history: keep the models that are in `current`, in its order,
 * and take the rest of each model entry from `target`.
 */
export function keepModels( target: Saved, current: Saved ): Saved {

	const earlier = new Map( target.federation.models.map( ( model ) => [ model.id, model ] ) );
	const models = current.federation.models.map( ( model ) => earlier.get( model.id ) ?? model );
	const ids = new Set( models.map( ( model ) => model.id ) );
	const objects = Object.fromEntries( Object.entries( target.objects ).filter( ( [ modelId ] ) => ids.has( modelId ) ) );
	return { ...target, federation: { ...target.federation, models }, objects };

}
