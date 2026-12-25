// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from 'ifcopenshell/core';
import { Dimensionality, Iterator, Settings } from 'ifcopenshell/geom';
import type { Shape } from 'ui-kit';
import { find } from './find.js';

/** What a view can show of the model. For each element, the first of these shapes that it has. */
export const LOOKS = {
	'3D': [ 'Body[TargetView=MODEL_VIEW]', '*[ContextType=Model]' ], // the last one is for files without subcontexts
	'plan': [ 'Body[TargetView=PLAN_VIEW]', 'Body[TargetView=MODEL_VIEW]', '*[ContextType=Model]' ],
} as const;
export type Look = keyof typeof LOOKS;

/** The geometry kernel. Manifold is small and fast. OpenCASCADE does everything, also lines. */
export const kernel = { name: 'manifold' };

const GREY = [ 0.75, 0.75, 0.78, 1 ];

/** The shapes of some elements as they are now, a few at a time. One that is gone has none. */
export function* streamShapes( file: File, guids: readonly string[], look: Look = '3D' ): Generator<Shape[]> {

	const ids = guids.map( ( guid ) => find( file, guid ) ).filter( ( element ) => element?.isA( 'IfcProduct' ) && ! isHole( element ) ).map( ( element ) => element!.id() );
	if ( ! ids.length ) return;
	let shapes: Shape[] = [];
	const settings = new Settings();
	settings.set( 'weld-vertices', true );
	settings.set( 'context-priorities', [ ...LOOKS[ look ] ] );
	settings.set( 'dimensionality', Dimensionality.CURVES_SURFACES_AND_SOLIDS );
	settings.set( 'mesher-linear-deflection', 0.002 );
	settings.set( 'mesher-angular-deflection', 1 );
	const iterator = new Iterator( settings, file, { include: ids, geometryLibrary: kernel.name } );
	try {

		if ( iterator.initialize() ) do {

			const element = iterator.get()!;
			const triangles = element.asTriangulationElement()!;
			const geometry = triangles.geometry();
			const solid = geometry.facesBufferSize() > 0;
			const materials = Array.from( { length: geometry.materialCount() }, ( _, i ) => {

				const style = geometry.materialAt( i );
				const colour = style.useSurfaceColor() ? style.surface() : style.diffuse();
				const rgb = [ ...colour.getData() ];
				const alpha = style.hasTransparency() ? 1 - style.transparency() : 1;
				for ( const part of [ colour, style ] ) part.destroy();
				return [ ...rgb.length >= 3 ? rgb.slice( 0, 3 ) : GREY.slice( 0, 3 ), alpha ];

			} ).flat();
			if ( solid || geometry.edgesBufferSize() ) shapes.push( {
				id: element.guid(), name: element.name(), type: element.type(), mesh: geometry.id(),
				verts: geometry.vertsBuffer( Float64Array ), faces: geometry.facesBuffer( Int32Array ), placement: element.transformationBuffer( Float64Array ),
				edges: solid ? new Int32Array() : geometry.edgesBuffer( Int32Array ), // a shape of lines only
				materialIds: materials.length ? geometry.materialIdsBuffer( Int32Array ) : new Int32Array( geometry.facesBufferSize() / 3 ),
				materials: new Float32Array( materials.length ? materials : GREY ),
			} );
			for ( const part of [ geometry, triangles, element ] ) part.destroy(); // the garbage collector frees nothing before the loop ends
			if ( shapes.length < 200 ) continue;
			yield shapes;
			shapes = [];

		} while ( iterator.next() );
		if ( shapes.length ) yield shapes;

	} finally {

		iterator.dispose();

	}

}

export const readShapes = ( file: File, guids: readonly string[], look: Look = '3D' ): Shape[] => [ ...streamShapes( file, guids, look ) ].flat();

/** The elements that can have a shape. */
export const shapedElements = ( file: File ): string[] => file.byType( 'IfcElement' ).filter( ( element ) => ! isHole( element ) ).map( ( element ) => element.GlobalId );

// an opening shows as the hole that it makes, and never as a body
const isHole = ( element: EntityInstance ): boolean => element.isA( 'IfcFeatureElement' );
