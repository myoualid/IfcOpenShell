// This file was generated with the assistance of an AI coding tool.

// The viewer follows the state. reconcile() compares two states and
// applies the difference to the viewer: the unit, the false origin, the model
// transforms, which models and objects are visible, the colours and the
// render settings. applyModel() applies the part of one model, for a model
// that has just loaded.
//
// Each function takes the viewer adapter (api), the model records
// (tool.Models.list()) and the element rows (api.getObjects()), so it reads
// nothing else.

import { isDefaultTransform, isObjectVisible, modelVisible, objectState, vec3 } from '../core/state.js';
import { objectIdsOf } from './objects.js';

// The state shares each part that did not change (core/draft.js), so most
// comparisons end at ===.
const json = ( value ) => JSON.stringify( value ?? null );
const same = ( a, b ) => a === b || json( a ) === json( b );

const RENDER_SETTERS = {
	background: 'setBackground',
	mode: 'setRenderMode',
	fog: 'setFog',
	shading: 'setShading',
	edges: 'setEdges',
	ambientOcclusion: 'setAmbientOcclusion',
};

// The viewer guesses a false origin from the first model until one is set. A
// document with no origin (an undo of the first one set) goes back to the guess.
export function setOrigin( api, origin ) {

	if ( origin ) api.setFalseOrigin( origin );
	else api.clearFalseOrigin();

}

function applyTransform( api, sourceId, model ) {

	const xf = viewerTransform( model.transform );
	if ( xf ) api.setModelTransform( sourceId, xf );
	else api.clearModelTransform( sourceId );

}

function applyVisibility( api, rows, sourceId, modelId, state ) {

	const ids = objectIdsOf( rows, sourceId );
	if ( ! ids.length ) return;
	const entry = objectState( state, modelId );
	if ( ! modelVisible( state, modelId ) || ( entry.base === 'shown' && ! entry.except.length ) ) {

		api.setVisible( ids, modelVisible( state, modelId ) );
		return;

	}

	const shown = [];
	const hidden = [];
	for ( const row of rows ) {

		if ( row.sourceId === sourceId && row.objectId > 0 ) ( isObjectVisible( entry, row.guid ) ? shown : hidden ).push( row.objectId );

	}

	if ( shown.length ) api.setVisible( shown, true );
	if ( hidden.length ) api.setVisible( hidden, false );

}

// The colours of one model: `before` and `after` are { '#rrggbb': [ GlobalId ] }.
// An object that lost its colour gets the colour of the model back.
function applyColors( api, rows, sourceId, before, after ) {

	const colored = new Set( Object.values( after ?? {} ).flat() );
	const cleared = Object.values( before ?? {} ).flat().filter( ( guid ) => ! colored.has( guid ) );
	const ids = objectIdsOf( rows, sourceId, cleared );
	if ( cleared.length && ids.length ) api.setColor( ids, null );
	for ( const [ color, guids ] of Object.entries( after ?? {} ) ) {

		if ( same( before?.[ color ], guids ) ) continue;
		const painted = objectIdsOf( rows, sourceId, guids );
		if ( painted.length ) api.setColor( painted, color );

	}

}

export function applyRender( api, before, after ) {

	for ( const [ key, method ] of Object.entries( RENDER_SETTERS ) ) {

		const value = after?.[ key ];
		if ( value == null || same( before?.[ key ], value ) ) continue;
		api[ method ]( value );

	}

}

// Applies what changed from `previous` to `next`. getRows() reads the
// element rows, only when visibility or colours changed.
export async function reconcile( api, records, getRows, previous, next ) {

	const before = previous?.project;
	const after = next.project;
	if ( ! same( before?.unit, after.unit ) ) api.setFederationUnit( after.unit );
	if ( ! same( before?.origin, after.origin ) ) setOrigin( api, after.origin );

	let rows = null;
	const visibility = ( modelId ) => ( previous ? modelVisible( previous, modelId ) : true ) !== modelVisible( next, modelId )
		|| ! same( previous?.objects[ modelId ]?.base, next.objects[ modelId ]?.base )
		|| ! same( previous?.objects[ modelId ]?.except, next.objects[ modelId ]?.except );
	for ( const record of records ) {

		const now = after.models.find( ( model ) => model.id === record.modelId );
		if ( ! now ) continue;
		const was = before?.models.find( ( model ) => model.id === record.modelId );
		if ( ! same( was?.transform, now.transform ) ) applyTransform( api, record.sourceId, now );
		if ( visibility( record.modelId ) ) applyVisibility( api, rows ??= await getRows(), record.sourceId, record.modelId, next );
		const colorsWere = previous?.objects[ record.modelId ]?.colors;
		const colorsNow = next.objects[ record.modelId ]?.colors;
		if ( ! same( colorsWere, colorsNow ) ) applyColors( api, rows ??= await getRows(), record.sourceId, colorsWere, colorsNow );

	}

	applyRender( api, previous?.render, next.render );

}

// Everything the state says about one model, for a model that has just loaded.
export async function applyModel( api, getRows, record, state ) {

	const model = state.project.models.find( ( item ) => item.id === record.modelId );
	if ( model?.transform ) applyTransform( api, record.sourceId, model );
	const entry = state.objects[ record.modelId ];
	if ( ! modelVisible( state, record.modelId ) || ( entry && ( entry.base !== 'shown' || entry.except.length ) ) ) {

		applyVisibility( api, await getRows(), record.sourceId, record.modelId, state );

	}

	if ( entry && Object.keys( entry.colors ).length ) applyColors( api, await getRows(), record.sourceId, null, entry.colors );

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
