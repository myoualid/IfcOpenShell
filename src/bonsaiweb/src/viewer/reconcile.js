// This file was generated with the assistance of an AI coding tool.

// The viewer follows the document. reconcile() compares two documents and
// applies the difference to the viewer: the unit, the false origin, the model
// transforms, which models and objects are visible, the colours and the
// render settings. applyModel() applies the part of one model, for a model
// that has just loaded.
//
// Each function takes the viewer adapter (api), the model records
// (tool.Models.list()) and the element rows (api.getObjects()), so it reads
// nothing else.

import { isDefaultTransform, isObjectVisible, modelVisible, objectState, vec3 } from '../core/document.js';

const json = ( value ) => JSON.stringify( value ?? null );

const RENDER_SETTERS = {
	background: 'setBackground',
	mode: 'setRenderMode',
	fog: 'setFog',
	shading: 'setShading',
	edges: 'setEdges',
	ambientOcclusion: 'setAmbientOcclusion',
};

// Viewer objectIds of a source, all of them or those with these GlobalIds.
// One product can be drawn as several objects that share its GlobalId.
export function objectIdsOf( rows, sourceId, guids = null ) {

	const want = guids ? new Set( guids ) : null;
	return rows
		.filter( ( row ) => row.sourceId === sourceId && row.objectId > 0 && ( ! want || want.has( row.guid ) ) )
		.map( ( row ) => row.objectId );

}

// The viewer guesses a false origin from the first model until one is set,
// and cannot go back to guessing. The guess is kept, so a document with no
// origin (an undo of the first one set) shows it again. Returns the guess.
export function setOrigin( api, origin, guessed ) {

	const current = api.getFalseOrigin();
	const guess = current && ! current.explicit ? { xyz: current.xyz.slice(), rzDeg: current.rzDeg } : guessed;
	const target = origin ?? guess;
	if ( target ) api.setFalseOrigin( target );
	return guess;

}

function applyTransform( api, sourceId, model ) {

	const xf = viewerTransform( model.transform );
	if ( xf ) api.setModelTransform( sourceId, xf );
	else api.clearModelTransform( sourceId );

}

function applyVisibility( api, rows, sourceId, modelId, doc ) {

	const ids = objectIdsOf( rows, sourceId );
	if ( ! ids.length ) return;
	const state = objectState( doc, modelId );
	if ( ! modelVisible( doc, modelId ) || ( state.base === 'shown' && ! state.except.length ) ) {

		api.setVisible( ids, modelVisible( doc, modelId ) );
		return;

	}

	const shown = [];
	const hidden = [];
	for ( const row of rows ) {

		if ( row.sourceId === sourceId && row.objectId > 0 ) ( isObjectVisible( state, row.guid ) ? shown : hidden ).push( row.objectId );

	}

	if ( shown.length ) api.setVisible( shown, true );
	if ( hidden.length ) api.setVisible( hidden, false );

}

// clearColors() is scene-wide, so every colour is applied again.
function applyColors( api, rows, records, doc ) {

	api.clearColors();
	for ( const record of records ) {

		for ( const [ color, guids ] of Object.entries( doc.objects[ record.modelId ]?.colors ?? {} ) ) {

			const ids = objectIdsOf( rows, record.sourceId, guids );
			if ( ids.length ) api.setColor( ids, color );

		}

	}

}

export function applyRender( api, before, after ) {

	for ( const [ key, method ] of Object.entries( RENDER_SETTERS ) ) {

		const value = after?.[ key ];
		if ( value == null || json( before?.[ key ] ) === json( value ) ) continue;
		api[ method ]( value );

	}

}

const colorsOf = ( doc ) => doc ? Object.fromEntries( Object.entries( doc.objects ).map( ( [ id, state ] ) => [ id, state.colors ] ) ) : null;

// Applies what changed from `previous` to `next`. getRows() reads the
// element rows, only when visibility or colours changed. Returns the false
// origin guess (see setOrigin).
export async function reconcile( api, records, getRows, previous, next, guessed ) {

	const before = previous?.project;
	const after = next.project;
	if ( json( before?.unit ) !== json( after.unit ) ) api.setFederationUnit( after.unit );
	if ( ! after.models?.length ) guessed = null;
	if ( json( before?.origin ) !== json( after.origin ) ) guessed = setOrigin( api, after.origin, guessed );

	let rows = null;
	const visibility = ( modelId ) => ( previous ? modelVisible( previous, modelId ) : true ) !== modelVisible( next, modelId )
		|| json( previous?.objects[ modelId ]?.base ) !== json( next.objects[ modelId ]?.base )
		|| json( previous?.objects[ modelId ]?.except ) !== json( next.objects[ modelId ]?.except );
	for ( const record of records ) {

		const now = after.models.find( ( model ) => model.id === record.modelId );
		if ( ! now ) continue;
		const was = before?.models.find( ( model ) => model.id === record.modelId );
		if ( json( was?.transform ) !== json( now.transform ) ) applyTransform( api, record.sourceId, now );
		if ( visibility( record.modelId ) ) applyVisibility( api, rows ??= await getRows(), record.sourceId, record.modelId, next );

	}

	if ( json( colorsOf( previous ) ) !== json( colorsOf( next ) ) ) applyColors( api, rows ?? await getRows(), records, next );
	applyRender( api, previous?.render, next.render );
	return guessed;

}

// Everything the document says about one model, for a model that has just loaded.
export async function applyModel( api, records, getRows, record, doc ) {

	const model = doc.project.models.find( ( item ) => item.id === record.modelId );
	if ( model?.transform ) applyTransform( api, record.sourceId, model );
	const state = doc.objects[ record.modelId ];
	if ( ! modelVisible( doc, record.modelId ) || ( state && ( state.base !== 'shown' || state.except.length ) ) ) {

		applyVisibility( api, await getRows(), record.sourceId, record.modelId, doc );

	}

	if ( state && Object.keys( state.colors ).length ) applyColors( api, await getRows(), records, doc );

}

// A stored model transform in the form the viewer takes, and back. null is
// the identity.
export function viewerTransform( xf ) {

	if ( ! xf || isDefaultTransform( xf ) ) return null;
	return {
		aFrame: xf.aFrame === 'ModelLocal' ? 'local' : 'global',
		a: xf.a,
		b: xf.b,
		rotationDeg: xf.rxyzDeg,
		pivot: xf.pivot,
	};

}

export function fromViewerTransform( xf ) {

	if ( ! xf ) return null;
	const stored = {
		aFrame: xf.aFrame === 'local' ? 'ModelLocal' : 'ModelGlobal',
		a: vec3( xf.a ),
		b: vec3( xf.b ),
		rxyzDeg: vec3( xf.rotationDeg ),
		pivot: vec3( xf.pivot ),
	};
	return isDefaultTransform( stored ) ? null : stored;

}
