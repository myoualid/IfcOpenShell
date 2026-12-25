// This file was generated with the assistance of an AI coding tool.

import { getModelMatrix, isModelVisible } from 'ifcopenshell/toolkit/federation';
import { invertMatrix, movePoint, multiplyMatrices } from 'ifcopenshell/toolkit/placement';
import type { Eye } from 'ui-kit';
import type { App } from '../core/feature.js';
import type { Session } from '../core/session.js';

const DEGREES = 180 / Math.PI;
const activeMatrix = ( { federation, active, session }: App ) => getModelMatrix( federation.value, federation.value.models.find( ( { id } ) => id === active.value )!, session.file );

/** The models that are open and shown, with the matrix that brings each one into the coordinates of the active model. It is null where they are the same. */
export function shownModels( app: App ): Map<string, { session: Session, matrix: Float64Array | null }> {

	const { federation, sessions } = app;
	const back = invertMatrix( activeMatrix( app ) );
	return new Map( federation.value.models.flatMap( ( model ) => {

		const session = sessions.value.get( model.id );
		if ( ! session || ! isModelVisible( federation.value, model ) ) return [];
		const matrix = multiplyMatrices( back, getModelMatrix( federation.value, model, session.file ) );
		const isSame = matrix.every( ( value, i ) => Math.abs( value - ( i % 5 ? 0 : 1 ) ) < 1e-6 );
		return [ [ model.id, { session, matrix: isSame ? null : matrix } ] ];

	} ) );

}

/** The first view of the project, in the coordinates of the active model. */
export function homeOf( app: App ): Eye | null {

	const { home_view: home } = app.federation.value;
	if ( ! home ) return null;
	const { target: [ x, y, z ], distance, yaw, pitch } = home;
	const [ flat, up ] = [ distance * Math.cos( pitch / DEGREES ), distance * Math.sin( pitch / DEGREES ) ];
	const back = invertMatrix( activeMatrix( app ) );
	return { from: movePoint( back, [ x + flat * Math.cos( yaw / DEGREES ), y + flat * Math.sin( yaw / DEGREES ), z + up ] ), to: movePoint( back, [ x, y, z ] ) };

}

/** Makes this the first view of the project. */
export function setHome( app: App, { from, to }: Eye ): void {

	const [ eye, target ] = [ from, to ].map( ( point ) => movePoint( activeMatrix( app ), point ) );
	const [ x, y, z ] = eye.map( ( value, i ) => value - target[ i ] );
	const distance = Math.hypot( x, y, z );
	app.federation.value = { ...app.federation.value, home_view: { target, distance, yaw: Math.atan2( y, x ) * DEGREES, pitch: Math.asin( z / distance ) * DEGREES } };

}
