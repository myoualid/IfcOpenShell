// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Representation contexts by key. A key is a sub-context identifier,
// optionally with a level of detail:
//
//   Body  Axis  Box  FootPrint  Plan     the usual Model and Plan sub-contexts
//   Body@coarse  Body@medium  Body@fine  Body at a target scale (1:200, 1:100, 1:50),
//                                         like Revit's detail levels

import * as ContextAPI from 'ifcopenshell/api/context';
import { tool } from '@aeco-dev/bonsaiweb';

import { byType } from './graph.js';

const { Element } = tool;

export const CONTEXT_KEYS = {
	Body: { type: 'Model', identifier: 'Body', view: 'MODEL_VIEW' },
	Axis: { type: 'Model', identifier: 'Axis', view: 'GRAPH_VIEW' },
	Box: { type: 'Model', identifier: 'Box', view: 'MODEL_VIEW' },
	FootPrint: { type: 'Model', identifier: 'FootPrint', view: 'SKETCH_VIEW' },
	Plan: { type: 'Plan', identifier: 'Annotation', view: 'PLAN_VIEW' },
	'Body@coarse': { type: 'Model', identifier: 'Body', view: 'MODEL_VIEW', scale: 1 / 200 },
	'Body@medium': { type: 'Model', identifier: 'Body', view: 'MODEL_VIEW', scale: 1 / 100 },
	'Body@fine': { type: 'Model', identifier: 'Body', view: 'MODEL_VIEW', scale: 1 / 50 },
};

export const LEVELS_OF_DETAIL = [ 'coarse', 'medium', 'fine' ];

function root( file, type ) {

	const roots = byType( file, 'IfcGeometricRepresentationContext' ).filter( ( c ) => ! c.isA( 'IfcGeometricRepresentationSubContext' ) );
	return roots.find( ( c ) => c.ContextType === type ) ?? null;

}

function same( a, b ) {

	return Math.abs( ( a ?? 0 ) - ( b ?? 0 ) ) < 1e-9;

}

/** The context for a key, or null. */
export function findContext( file, key = 'Body' ) {

	const spec = CONTEXT_KEYS[ key ];
	if ( ! spec ) throw new Error( `Unknown context ${ key }` );
	const subs = byType( file, 'IfcGeometricRepresentationSubContext' ).filter( ( c ) =>
		c.ContextIdentifier === spec.identifier && c.ParentContext?.ContextType === spec.type && same( Element.get( c, 'TargetScale' ), spec.scale ) );
	return subs.find( ( c ) => c.TargetView === spec.view ) ?? subs[ 0 ] ?? null;

}

/** The context for a key, made (with its root context) when it is missing. */
export function ensureContext( file, key = 'Body' ) {

	const found = findContext( file, key );
	if ( found ) return found;
	const spec = CONTEXT_KEYS[ key ];
	const parent = root( file, spec.type ) ?? ContextAPI.addContext( file, { contextType: spec.type } );
	return ContextAPI.addContext( file, {
		contextType: spec.type, contextIdentifier: spec.identifier, targetView: spec.view,
		targetScale: spec.scale ?? null, parent,
	} );

}

export const bodyContext = ( file ) => ensureContext( file, 'Body' );

/** The key of a context, or a readable label for one this module does not name. */
export function contextKey( context ) {

	if ( ! context ) return null;
	for ( const [ key, spec ] of Object.entries( CONTEXT_KEYS ) ) {

		const type = context.isA( 'IfcGeometricRepresentationSubContext' ) ? context.ParentContext?.ContextType : context.ContextType;
		if ( type === spec.type && Element.get( context, 'ContextIdentifier' ) === spec.identifier && same( Element.get( context, 'TargetScale' ), spec.scale ) ) return key;

	}

	return `${ Element.get( context, 'ContextType' ) ?? '' }/${ Element.get( context, 'ContextIdentifier' ) ?? '' }/${ Element.get( context, 'TargetView' ) ?? '' }`;

}
