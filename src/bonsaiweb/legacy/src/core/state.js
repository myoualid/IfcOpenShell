// This file was generated with the assistance of an AI coding tool.

// bonsai.state: what a project saves, as plain JSON, and nothing else. What
// is current and not saved is bonsai.context (core/context.js).
//
//   project    the `.ifcfed` part: models, groups, transforms, unit, origin,
//              home view. Read and written by formats/ifcfed.js, so the
//              desktop BonsaiViewer opens the same file.
//   views      named cameras: [ { id, name, camera } ]
//   objects    per model id: { base: 'shown' | 'hidden', except: [ guid ],
//              colors: { '#rrggbb': [ guid ] } }. Objects are GlobalIds, never
//              viewer objectIds: those die with the session.
//   render     background, render mode, fog, shading, edges, ambient occlusion
//   sections   section planes, as the viewer gives them, or null
//   plugins    per plugin id: what that plugin saves
//
//   bonsai.state.get().project.models
//   bonsai.state.update( ( draft ) => { draft.render.background = '#fff'; } );
//   const off = bonsai.state.subscribe( ( state ) => state.views, ( views ) => … );
//
// The value is replaced on each change and never changed in place, so a
// reference is a snapshot: undo keeps references. A change copies only the
// parts it touches (core/draft.js), so the next value shares the rest with
// the previous one. The UI follows the state and the context: a panel
// watches the part it shows (watch(), below).

import { produce } from './draft.js';
import { basename, newId, normalizeRelativePath } from './paths.js';

export const STATE_SCHEMA = 'bonsaiweb/1';
// The schema of the project part, the .ifcfed file (formats/ifcfed.js).
export const IFCFED_SCHEMA = 'ifcfed/1';

export function blankProject() {

	const now = new Date().toISOString();
	return {
		schema: IFCFED_SCHEMA,
		name: 'project',
		created: now,
		modified: now,
		unit: { name: 'METRE', prefix: '' },
		// null until one is set: the viewer guesses it from the first model
		origin: null,
		groups: [],
		models: [],
		homeView: null,
	};

}

export function vec3( value ) {

	if ( ! Array.isArray( value ) || value.length !== 3 ) return [ 0, 0, 0 ];
	return value.map( ( n ) => Number( n ) || 0 );

}

function sameVec( a, b ) {

	return a.length === b.length && a.every( ( n, i ) => n === b[ i ] );

}

function defaultTransform() {

	return {
		aFrame: 'ModelGlobal',
		a: [ 0, 0, 0 ],
		b: [ 0, 0, 0 ],
		rxyzDeg: [ 0, 0, 0 ],
		pivot: [ 0, 0, 0 ],
	};

}

export function isDefaultTransform( xf ) {

	if ( ! xf ) return true;
	const d = defaultTransform();
	return xf.aFrame === d.aFrame
		&& sameVec( xf.a, d.a )
		&& sameVec( xf.b, d.b )
		&& sameVec( xf.rxyzDeg, d.rxyzDeg )
		&& sameVec( xf.pivot, d.pivot );

}

function chainVisible( groups, groupId ) {

	if ( ! groupId ) return true;

	function walk( list, ancestorsOpen ) {

		for ( const group of list ) {

			const open = ancestorsOpen && group.visible !== false;
			if ( group.id === groupId ) return open;
			const nested = walk( group.children ?? [], open );
			if ( nested != null ) return nested;

		}

		return null;

	}

	const found = walk( groups, true );
	return found !== false;

}

// A model is drawn when it and every group above it are visible.
export function isModelVisible( project, model ) {

	if ( ! model || model.visible === false ) return false;
	return chainVisible( project.groups ?? [], model.groupId );

}

export function blankState() {

	return {
		project: blankProject(),
		views: [],
		objects: {},
		render: { background: null, mode: null, fog: null, shading: null, edges: null, ambientOcclusion: null },
		sections: null,
		plugins: {},
	};

}

function findModel( state, modelId ) {

	return state.project.models.find( ( model ) => model.id === modelId ) ?? null;

}

// The project entry for a file added outside a project: a local model whose
// path is the file name. A `.ifc` arriving after its `.ifcview` takes over
// the path. Returns the model id.
export function addLocalModel( state, filename, modelId = null ) {

	const path = normalizeRelativePath( filename ) || 'model.ifc';
	const existing = modelId ? findModel( state, modelId ) : null;
	if ( existing ) {

		if ( /\.ifc$/i.test( path ) && /\.ifcview$/i.test( existing.path ) ) {

			if ( existing.displayName === basename( existing.path ) ) existing.displayName = basename( path );
			existing.path = path;

		}

		return existing.id;

	}

	const model = {
		id: newId(),
		displayName: basename( path ) || path,
		connector: 'local',
		path,
		sourceData: {},
		transform: null,
		visible: true,
		groupId: '',
	};
	state.project.models.push( model );
	return model.id;

}

export function modelVisible( state, modelId ) {

	return isModelVisible( state.project, findModel( state, modelId ) );

}

// OBJECTS

function objectsOf( state, modelId ) {

	state.objects[ modelId ] ??= { base: 'shown', except: [], colors: {} };
	return state.objects[ modelId ];

}

export function objectState( state, modelId ) {

	return state.objects[ modelId ] ?? { base: 'shown', except: [], colors: {} };

}

// `guidsByModel` is a Map of model id → GlobalIds.
export function setObjectsVisible( state, guidsByModel, visible ) {

	for ( const [ modelId, guids ] of guidsByModel ) {

		const entry = objectsOf( state, modelId );
		const except = new Set( entry.except );
		// base 'shown': except lists hidden objects. base 'hidden': shown ones.
		const listHidden = entry.base === 'shown';
		for ( const guid of guids ) {

			if ( listHidden !== visible ) except.add( guid );
			else except.delete( guid );

		}

		entry.except = [ ...except ].sort();

	}

}

export function setAllObjectsVisible( state, modelIds, visible ) {

	for ( const modelId of modelIds ) {

		const entry = objectsOf( state, modelId );
		entry.base = visible ? 'shown' : 'hidden';
		entry.except = [];

	}

}

// Hide everything but these.
export function isolateObjects( state, modelIds, guidsByModel ) {

	for ( const modelId of modelIds ) {

		const entry = objectsOf( state, modelId );
		entry.base = 'hidden';
		entry.except = [ ...new Set( guidsByModel.get( modelId ) ?? [] ) ].sort();

	}

}

export function setObjectsColor( state, guidsByModel, color ) {

	for ( const [ modelId, guids ] of guidsByModel ) {

		const entry = objectsOf( state, modelId );
		const painted = new Set( guids );
		for ( const key of Object.keys( entry.colors ) ) {

			entry.colors[ key ] = entry.colors[ key ].filter( ( guid ) => ! painted.has( guid ) );
			if ( ! entry.colors[ key ].length ) delete entry.colors[ key ];

		}

		if ( color ) entry.colors[ color ] = [ ...painted ].sort();

	}

}

export function clearColors( state ) {

	for ( const entry of Object.values( state.objects ) ) entry.colors = {};

}

export function isObjectVisible( entry, guid ) {

	const listed = entry.except.includes( guid );
	return entry.base === 'shown' ? ! listed : listed;

}

// UNDO

// Undo puts back an earlier state, but models are loaded and cleared
// outside history: keep the models that are in `current`, in its order, and
// take the rest of each model entry from `target`.
export function keepModels( target, current ) {

	const earlier = new Map( target.project.models.map( ( model ) => [ model.id, model ] ) );
	const models = current.project.models.map( ( model ) => earlier.get( model.id ) ?? model );
	const ids = new Set( models.map( ( model ) => model.id ) );
	const objects = Object.fromEntries( Object.entries( target.objects ).filter( ( [ modelId ] ) => ids.has( modelId ) ) );
	return { ...target, project: { ...target.project, models }, objects };

}

// VIEWS

export function addView( state, name, camera ) {

	const view = { id: newId(), name: name || `View ${ state.views.length + 1 }`, camera };
	state.views.push( view );
	return view;

}

// THE CLASSES

// Arrays compare item by item, so a selector may return [ a, b ].
export function same( a, b ) {

	if ( a === b ) return true;
	if ( ! Array.isArray( a ) || ! Array.isArray( b ) || a.length !== b.length ) return false;
	return a.every( ( item, index ) => item === b[ index ] );

}

// A value with subscribers: the base of State and of Context.
export class Watched {

	constructor( value ) {

		this._value = value;
		this._listeners = new Set();

	}

	get() {

		return this._value;

	}

	// `fn()` runs after each change. Returns the function that stops it.
	_listen( fn ) {

		this._listeners.add( fn );
		return () => this._listeners.delete( fn );

	}

	// `selector( value )` picks a part; `fn( part, previous )` runs when it
	// changes. Returns the function that unsubscribes.
	subscribe( selector, fn, options ) {

		return follow( [ this ], () => selector( this._value ), fn, options );

	}

	_commit( value ) {

		this._value = value;
		for ( const fn of [ ...this._listeners ] ) {

			try {

				fn();

			} catch ( error ) {

				console.error( '[bonsai] subscriber:', error );

			}

		}

	}

	clear() {

		this._listeners.clear();

	}

}

function follow( sources, read, fn, { equals = same, immediate = false } = {} ) {

	let current = read();
	const check = () => {

		const next = read();
		if ( equals( next, current ) ) return;
		const previous = current;
		current = next;
		fn( next, previous );

	};

	const offs = sources.map( ( source ) => source._listen( check ) );
	if ( immediate ) fn( current, undefined );
	return () => offs.forEach( ( off ) => off() );

}

// Follows the state and the context together, as a panel does:
// `selector( { state, context, revision } )`. Returns the function that stops.
export function watch( bonsai, selector, fn, options ) {

	const { state, context } = bonsai;
	return follow( [ state, context ], () => selector( { state: state.get(), context: context.get(), revision: state.revision } ), fn, options );

}

export class State extends Watched {

	constructor() {

		super( blankState() );
		// Counts the changes. tool.Federation.dirty() compares it with the last save.
		this.revision = 0;

	}

	// The recipe changes `draft`, or returns a whole new state. Returns true
	// when the state changed. The new state shares what the recipe did not
	// touch with the previous one.
	update( recipe ) {

		const next = produce( this._value, recipe );
		if ( next === this._value ) return false;
		this.replace( next );
		return true;

	}

	// Replaces the whole state, as undo, redo and open do. Open and New give
	// the revision.
	/** @param {object} next @param {{ revision?: number }} [options] */
	replace( next, { revision = this.revision + 1 } = {} ) {

		this.revision = revision;
		this._commit( next );

	}

	// A blank state, as a new project has.
	reset() {

		this.replace( blankState(), { revision: 0 } );

	}

}
