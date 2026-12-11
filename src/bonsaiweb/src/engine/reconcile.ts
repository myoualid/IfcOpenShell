// This file was generated with the assistance of an AI coding tool.
//
// The viewer follows the context. reconcile() compares two snapshots of the
// data and applies the difference: the unit, the false origin, the model
// transforms, which models and objects are visible, the colours and the
// render settings. applyModel() applies the part of one model that has just
// been drawn. applyPage() applies the selection, the tool flags and the
// mouse preset. Each takes the viewer and reads nothing else.

import { isDefaultTransform, isModelVisible, objectState, visibilityOf, vec3 } from '../context/data.js';
import { same } from '../context/context.js';
import type { ContextData, FalseOrigin, ModelEntry, Render, Transform } from '../context/types.js';
import { objectIdsOf } from './objects.js';
import type { Row } from './objects.js';
import type { ViewerApi, ViewerTransform } from './viewer-api.js';

/** A model the viewer draws. */
export interface Drawn {
	modelId: string;
	sourceId: number;
}

type Rows = () => Promise<Row[]>;

// update() keeps the reference of each part that did not change, so a part
// changed when its reference changed: === is the whole comparison.

const RENDER_SETTERS = {
	background: 'setBackground',
	mode: 'setRenderMode',
	fog: 'setFog',
	shading: 'setShading',
	edges: 'setEdges',
	ambientOcclusion: 'setAmbientOcclusion',
	sky: 'setSky',
	ground: 'setGround',
	shadows: 'setShadows',
	transparency: 'setOrderIndependentTransparency',
	backfaceCulling: 'setBackfaceCulling',
	sectionCaps: 'setSectionCaps',
	sectionCapStyle: 'setSectionCapStyle',
} as const satisfies Record<keyof Render, keyof ViewerApi>;

/**
 * Converts a stored transform to the form the viewer takes. null gives the
 * identity transform.
 */
export function viewerTransform( xf: Transform | null | undefined ): ViewerTransform | null {

	if ( ! xf || isDefaultTransform( xf ) ) return null;
	return { aFrame: xf.aFrame === 'ModelLocal' ? 'local' : 'global', a: xf.a, b: xf.b, rotationDeg: xf.rxyzDeg, pivot: xf.pivot };

}

/**
 * Converts a transform from the form the viewer gives to the form the context
 * stores.
 */
export function fromViewerTransform( xf: Partial<ViewerTransform> | null | undefined ): Transform | null {

	if ( ! xf ) return null;
	const stored: Transform = {
		aFrame: xf.aFrame === 'local' ? 'ModelLocal' : 'ModelGlobal',
		a: vec3( xf.a ),
		b: vec3( xf.b ),
		rxyzDeg: vec3( xf.rotationDeg ),
		pivot: vec3( xf.pivot ),
	};
	return isDefaultTransform( stored ) ? null : stored;

}

/**
 * Sets the false origin of the viewer. With null, the viewer calculates one
 * from the first model.
 */
export function setOrigin( api: ViewerApi, origin: FalseOrigin | null ): void {

	if ( origin ) api.setFalseOrigin( origin );
	else api.clearFalseOrigin();

}

function applyTransform( api: ViewerApi, sourceId: number, model: ModelEntry ): void {

	const xf = viewerTransform( model.transform );
	if ( xf ) api.setModelTransform( sourceId, xf );
	else api.clearModelTransform( sourceId );

}

const modelOf = ( saved: ContextData | undefined, modelId: string ): ModelEntry | undefined => saved?.federation.models.find( ( model ) => model.id === modelId );

const modelShown = ( saved: ContextData, modelId: string ): boolean => isModelVisible( saved.federation, modelOf( saved, modelId ) );

function applyVisibility( api: ViewerApi, rows: Row[], sourceId: number, modelId: string, saved: ContextData ): void {

	const ids = objectIdsOf( rows, sourceId );
	if ( ! ids.length ) return;
	const entry = objectState( saved, modelId );
	const shown = modelShown( saved, modelId );
	if ( ! shown || ( entry.base === 'shown' && ! entry.except.length ) ) {

		api.setVisible( ids, shown );
		return;

	}

	const visible = visibilityOf( entry );
	const on: number[] = [];
	const off: number[] = [];
	for ( const row of rows ) if ( row.sourceId === sourceId && row.objectId > 0 ) ( visible( row.guid ) ? on : off ).push( row.objectId );
	if ( on.length ) api.setVisible( on, true );
	if ( off.length ) api.setVisible( off, false );

}

// The colours of one model, each { '#rrggbb': [ GlobalId ] }. An object that
// lost its colour gets the colour of its model back.
function applyColors( api: ViewerApi, rows: Row[], sourceId: number, before: Record<string, string[]> | undefined, after: Record<string, string[]> | undefined ): void {

	const colored = new Set( Object.values( after ?? {} ).flat() );
	const cleared = Object.values( before ?? {} ).flat().filter( ( guid ) => ! colored.has( guid ) );
	const ids = objectIdsOf( rows, sourceId, cleared );
	if ( ids.length ) api.setColor( ids, null );
	for ( const [ color, guids ] of Object.entries( after ?? {} ) ) {

		if ( before?.[ color ] === guids ) continue;
		const painted = objectIdsOf( rows, sourceId, guids );
		if ( painted.length ) api.setColor( painted, color );

	}

}

export function applyRender( api: ViewerApi, before: Render | null | undefined, after: Render ): void {

	for ( const [ key, method ] of Object.entries( RENDER_SETTERS ) as Array<[ keyof Render, ( typeof RENDER_SETTERS )[ keyof Render ] ]> ) {

		const value = after[ key ];
		if ( value == null || before?.[ key ] === value ) continue;
		( api[ method ] as ( value: unknown ) => void )( value );

	}

}

/**
 * Applies to the viewer what changed from `previous` to `next`. It reads the
 * element rows with `rows` only when the visibility or the colours changed.
 */
export async function reconcile( api: ViewerApi, drawn: Iterable<Drawn>, rows: Rows, previous: ContextData | undefined, next: ContextData ): Promise<void> {

	const before = previous?.federation;
	const after = next.federation;
	if ( before?.unit !== after.unit ) api.setFederationUnit( after.unit );
	if ( before?.origin !== after.origin ) setOrigin( api, after.origin );

	let table: Row[] | null = null;
	const visibilityChanged = ( modelId: string ): boolean => ( previous ? modelShown( previous, modelId ) : true ) !== modelShown( next, modelId )
		|| previous?.objects[ modelId ]?.base !== next.objects[ modelId ]?.base
		|| previous?.objects[ modelId ]?.except !== next.objects[ modelId ]?.except;
	for ( const { modelId, sourceId } of drawn ) {

		const now = modelOf( next, modelId );
		if ( ! now ) continue;
		if ( modelOf( previous, modelId )?.transform !== now.transform ) applyTransform( api, sourceId, now );
		if ( visibilityChanged( modelId ) ) applyVisibility( api, table ??= await rows(), sourceId, modelId, next );
		const colorsWere = previous?.objects[ modelId ]?.colors;
		const colorsNow = next.objects[ modelId ]?.colors;
		if ( colorsWere !== colorsNow ) applyColors( api, table ??= await rows(), sourceId, colorsWere, colorsNow );

	}

	applyRender( api, previous?.render, next.render );

}

/**
 * Applies the data of one model to the viewer, after the viewer has drawn it.
 */
export async function applyModel( api: ViewerApi, rows: Rows, { modelId, sourceId }: Drawn, saved: ContextData ): Promise<void> {

	const model = modelOf( saved, modelId );
	if ( model?.transform ) applyTransform( api, sourceId, model );
	const entry = saved.objects[ modelId ];
	if ( ! modelShown( saved, modelId ) || ( entry && ( entry.base !== 'shown' || entry.except.length ) ) ) applyVisibility( api, await rows(), sourceId, modelId, saved );
	if ( entry && Object.keys( entry.colors ).length ) applyColors( api, await rows(), sourceId, undefined, entry.colors );

}

/**
 * Sets a viewer flag that has only a toggle function: calls the toggle when the
 * value is different.
 */
export function setFlag( value: boolean | undefined, read: () => boolean, flip: () => void ): void {

	if ( typeof value === 'boolean' && value !== Boolean( read() ) ) flip();

}

/**
 * Applies the selection, the tool flags and the mouse preset of the data where
 * the viewer has a different value. A value that came from the viewer thus
 * changes nothing, and undo and open give the viewer the values of the data.
 * When the data has no selection, the selection of the viewer does not change.
 */
export function applyPage( api: ViewerApi, { selection, viewerFlags: flags, navPreset }: Pick<ContextData, 'viewerFlags' | 'navPreset'> & { selection?: string[] } ): void {

	if ( flags ) {

		setFlag( flags.section, () => api.sectionActive(), () => api.toggleSection() );
		setFlag( flags.fly, () => api.flyActive(), () => api.toggleFly() );
		setFlag( flags.xray, () => api.xrayActive(), () => api.toggleXray() );
		setFlag( flags.ortho, () => Boolean( api.getCamera().ortho ), () => api.setCamera( { ...api.getCamera(), ortho: flags.ortho } ) );
		if ( typeof flags.grid === 'boolean' ) api.setGridVisible( flags.grid );
		if ( typeof flags.axes === 'boolean' ) api.setOriginAxesVisible( flags.axes );
		if ( typeof flags.outline === 'boolean' ) api.setSelectionOutline( flags.outline );

	}

	if ( navPreset && navPreset !== api.navPreset() ) api.setNavPreset( navPreset );
	const selected = [ ...new Set( api.getSelectedObjects().map( ( row ) => row.guid ).filter( Boolean ) ) ];
	if ( selection && ! same( selected, selection ) ) api.setSelection( selection );

}
