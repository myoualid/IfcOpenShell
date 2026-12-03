// This file was generated with the assistance of an AI coding tool.

// The document: everything a project saves, as plain JSON.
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
// The helpers below change a draft inside bonsai.state.updateDoc().

import { basename, newId, normalizeRelativePath } from './paths.js';

export const DOC_SCHEMA = 'bonsaiweb/1';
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

export function blankDoc() {

	return {
		project: blankProject(),
		views: [],
		objects: {},
		render: { background: null, mode: null, fog: null, shading: null, edges: null, ambientOcclusion: null },
		sections: null,
		plugins: {},
	};

}

function findModel( doc, modelId ) {

	return doc.project.models.find( ( model ) => model.id === modelId ) ?? null;

}

// The project entry for a file added outside a project: a local model whose
// path is the file name. A `.ifc` arriving after its `.ifcview` takes over
// the path. Returns the model id.
export function addLocalModel( doc, filename, modelId = null ) {

	const path = normalizeRelativePath( filename ) || 'model.ifc';
	const existing = modelId ? findModel( doc, modelId ) : null;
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
	doc.project.models.push( model );
	return model.id;

}

export function modelVisible( doc, modelId ) {

	return isModelVisible( doc.project, findModel( doc, modelId ) );

}

// OBJECTS

function objectsOf( doc, modelId ) {

	doc.objects[ modelId ] ??= { base: 'shown', except: [], colors: {} };
	return doc.objects[ modelId ];

}

export function objectState( doc, modelId ) {

	return doc.objects[ modelId ] ?? { base: 'shown', except: [], colors: {} };

}

// `guidsByModel` is a Map of model id → GlobalIds.
export function setObjectsVisible( doc, guidsByModel, visible ) {

	for ( const [ modelId, guids ] of guidsByModel ) {

		const state = objectsOf( doc, modelId );
		const except = new Set( state.except );
		// base 'shown': except lists hidden objects. base 'hidden': shown ones.
		const listHidden = state.base === 'shown';
		for ( const guid of guids ) {

			if ( listHidden !== visible ) except.add( guid );
			else except.delete( guid );

		}

		state.except = [ ...except ].sort();

	}

}

export function setAllObjectsVisible( doc, modelIds, visible ) {

	for ( const modelId of modelIds ) {

		const state = objectsOf( doc, modelId );
		state.base = visible ? 'shown' : 'hidden';
		state.except = [];

	}

}

// Hide everything but these.
export function isolateObjects( doc, modelIds, guidsByModel ) {

	for ( const modelId of modelIds ) {

		const state = objectsOf( doc, modelId );
		state.base = 'hidden';
		state.except = [ ...new Set( guidsByModel.get( modelId ) ?? [] ) ].sort();

	}

}

export function isObjectVisible( state, guid ) {

	const listed = state.except.includes( guid );
	return state.base === 'shown' ? ! listed : listed;

}

export function setObjectsColor( doc, guidsByModel, color ) {

	for ( const [ modelId, guids ] of guidsByModel ) {

		const state = objectsOf( doc, modelId );
		const painted = new Set( guids );
		for ( const key of Object.keys( state.colors ) ) {

			state.colors[ key ] = state.colors[ key ].filter( ( guid ) => ! painted.has( guid ) );
			if ( ! state.colors[ key ].length ) delete state.colors[ key ];

		}

		if ( color ) state.colors[ color ] = [ ...painted ].sort();

	}

}

export function clearColors( doc ) {

	for ( const state of Object.values( doc.objects ) ) state.colors = {};

}

// UNDO

// Undo puts back an earlier document, but models are loaded and cleared
// outside history: keep the models that are in `current`, in its order, and
// take the rest of each model entry from `target`.
export function keepModels( target, current ) {

	const doc = structuredClone( target );
	const earlier = new Map( doc.project.models.map( ( model ) => [ model.id, model ] ) );
	doc.project.models = current.project.models.map( ( model ) => earlier.get( model.id ) ?? structuredClone( model ) );
	const ids = new Set( doc.project.models.map( ( model ) => model.id ) );
	for ( const modelId of Object.keys( doc.objects ) ) if ( ! ids.has( modelId ) ) delete doc.objects[ modelId ];
	return doc;

}

// VIEWS

export function addView( doc, name, camera ) {

	const view = { id: newId(), name: name || `View ${ doc.views.length + 1 }`, camera };
	doc.views.push( view );
	return view;

}
