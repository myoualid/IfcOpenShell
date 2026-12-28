// This file was generated with the assistance of an AI coding tool.

import { type File, open, schemaByName } from '../../core.js';
import { type Vec3, cross, dot, length, scale, sub } from '../shared/vectors.js';

/** The triangles of one element. */
export interface ElementShape {
	guid: string;
	ifcClass: string;
	name: string;
	/** x, y and z of each corner, in metres, where the model has them */
	verts: ArrayLike<number>;
	/** three corners for each triangle */
	faces: ArrayLike<number>;
}

/**
 * The corners of a shape that is smaller: each of its surfaces is `by` metres
 * further in. When two shapes are both smaller by half a tolerance, elements
 * that only touch, or go into each other by less than it, are free of each
 * other. A thin shape moves in by a quarter of its thickness at most, and one
 * that has no volume stays as it is.
 *
 * @example
 * ```ts
 * import { insetShape } from 'ifcopenshell/toolkit/clash';
 *
 * const verts = [ 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1 ];
 * const faces = [ 0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3 ];
 * console.log( insetShape( { verts, faces }, 0.01 )[ 0 ]!.toFixed( 3 ) );   // 0.010
 * ```
 */
export function insetShape( { verts, faces }: Pick<ElementShape, 'verts' | 'faces'>, by: number ): number[] {

	// triangles that share a place can have a corner each, so the corners are taken together by where they are
	const places = new Map<string, { normal: Vec3, rows: [ Vec3, Vec3, Vec3 ] }>();
	const corners = Array.from( { length: verts.length / 3 }, ( _, i ) => {

		const point: Vec3 = [ verts[ i * 3 ], verts[ i * 3 + 1 ], verts[ i * 3 + 2 ] ];
		const key = point.map( ( value ) => Math.round( value * 1e5 ) ).join();
		if ( ! places.has( key ) ) places.set( key, { normal: [ 0, 0, 0 ], rows: [ [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ] ] } );
		return { point, place: places.get( key )! };

	} );
	let [ area, volume ] = [ 0, 0 ];
	for ( let i = 0; i < faces.length; i += 3 ) {

		const three = [ corners[ faces[ i ] ], corners[ faces[ i + 1 ] ], corners[ faces[ i + 2 ] ] ];
		const [ p, q, r ] = three.map( ( { point } ) => sub( point, corners[ 0 ].point ) ); // the coordinates can be large
		const across = cross( sub( q, p ), sub( r, p ) );
		const size = length( across );
		if ( size < 1e-9 ) continue; // it has no direction
		area += size / 2;
		volume += dot( p, across ) / 6;
		const n = scale( across, 1 / size );
		for ( const { place: { normal, rows } } of three ) for ( const j of [ 0, 1, 2 ] ) {

			normal[ j ] += n[ j ];
			for ( const k of [ 0, 1, 2 ] ) rows[ j ][ k ] += n[ j ] * n[ k ];

		}

	}

	const step = area && Math.sign( volume ) * Math.min( by, Math.abs( volume ) / area / 2 );
	const moves = new Map( [ ...places.values() ].map( ( place ) => {

		// the move that brings each surface of this corner in by `step`: the least squares of n · move = - step
		const { normal, rows } = place;
		const some = 1e-4 * ( rows[ 0 ][ 0 ] + rows[ 1 ][ 1 ] + rows[ 2 ][ 2 ] ); // so there is an answer for a corner in a flat surface or on a straight edge too
		const [ a, b, c ] = rows.map( ( row, j ) => row.map( ( value, k ) => j === k ? value + some : value ) as Vec3 );
		const [ bc, ca, ab ] = [ cross( b, c ), cross( c, a ), cross( a, b ) ];
		const size = dot( a, bc );
		if ( ! size ) return [ place, [ 0, 0, 0 ] as Vec3 ];
		const move = [ 0, 1, 2 ].map( ( j ) => - step * ( normal[ 0 ] * bc[ j ] + normal[ 1 ] * ca[ j ] + normal[ 2 ] * ab[ j ] ) / size ) as Vec3;
		return [ place, scale( move, Math.min( 1, 4 * Math.abs( step ) / ( length( move ) || 1 ) ) ) ]; // the tip of a wedge would go too far

	} ) );
	return corners.flatMap( ( { point, place } ) => point.map( ( value, j ) => value + moves.get( place )![ j ] ) );

}

/**
 * A file with nothing but these shapes, one element for each, with the same
 * GlobalId, class and name. So detectClashes() can test shapes that are there
 * already, such as those of a viewer, and no kernel builds them again: see
 * `shapes` of ClashModel. The caller destroys it.
 *
 * A class that `schema` does not have becomes an IfcBuildingElementProxy. An
 * element without a GlobalId is left out, and so is a triangle with two corners
 * at the same place: with one, the tree takes a closed shape for an open one.
 *
 * It needs the plugins schema and mapping of `schema`, and to test them the
 * kernel `passthrough`.
 *
 * @example
 * ```ts
 * import { openShapes } from 'ifcopenshell/toolkit/clash';
 *
 * const file = openShapes( [ { guid: '0zCJl$9z9FYg$_PGPY46bd', ifcClass: 'IfcSlab', name: 'Ramp', verts: [ 0, 0, 0, 5, 0, 1, 0, 2, 0 ], faces: [ 0, 1, 2 ] } ] );
 * console.log( file.byType( 'IfcSlab' )[ 0 ].Name );   // Ramp
 * file.destroy();
 * ```
 */
export function openShapes( shapes: Iterable<ElementShape>, schema: 'IFC4' | 'IFC4X3_ADD2' = 'IFC4' ): File {

	const counts = new Map( schemaByName( schema )!.entities().map( ( entity ) => [ entity.name().toLowerCase(), entity.attributeCount() ] ) );
	const lines = [
		`ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION((''),'2;1');\nFILE_NAME('','',(''),(''),'','','');\nFILE_SCHEMA(('${ schema }'));\nENDSEC;\nDATA;`,
		'#1=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);\n#2=IFCUNITASSIGNMENT((#1));\n#3=IFCCARTESIANPOINT((0.,0.,0.));\n#4=IFCAXIS2PLACEMENT3D(#3,$,$);',
		"#5=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-5,#4,$);\n#6=IFCPROJECT('0000000000000000000000',$,$,$,$,$,$,(#5),#2);",
	];
	const real = ( value: number ) => String( value ).replace( /^(-?\d+)(e|$)/, '$1.$2' ).toUpperCase();
	const threes = ( numbers: ArrayLike<number>, write: ( value: number ) => string | number ) => Array.from( { length: numbers.length / 3 }, ( _, i ) => `(${ write( numbers[ i * 3 ] ) },${ write( numbers[ i * 3 + 1 ] ) },${ write( numbers[ i * 3 + 2 ] ) })` ).join();
	const text = ( value: string ) => value.replace( /[\\']/g, '$&$&' ).replace( /[^ -~]/gu, ( letter ) => {

		const code = letter.codePointAt( 0 )!;
		return code > 0xffff ? `\\X4\\${ code.toString( 16 ).toUpperCase().padStart( 8, '0' ) }\\X0\\` : `\\X2\\${ code.toString( 16 ).toUpperCase().padStart( 4, '0' ) }\\X0\\`;

	} );
	let id = 6;
	for ( const { guid, ifcClass, name, verts, faces: all } of shapes ) {

		const isSame = ( p: number, q: number ) => verts[ p * 3 ] === verts[ q * 3 ] && verts[ p * 3 + 1 ] === verts[ q * 3 + 1 ] && verts[ p * 3 + 2 ] === verts[ q * 3 + 2 ];
		const faces: number[] = [];
		for ( let i = 0; i < all.length; i += 3 ) {

			const [ p, q, r ] = [ all[ i ], all[ i + 1 ], all[ i + 2 ] ];
			if ( ! isSame( p, q ) && ! isSame( q, r ) && ! isSame( r, p ) ) faces.push( p, q, r );

		}

		if ( ! guid || ! faces.length ) continue;
		const known = counts.has( ifcClass.toLowerCase() ) ? ifcClass.toLowerCase() : 'ifcbuildingelementproxy';
		lines.push(
			`#${ ++ id }=IFCCARTESIANPOINTLIST3D((${ threes( verts, real ) })${ schema === 'IFC4' ? '' : ',$' });`,
			`#${ ++ id }=IFCTRIANGULATEDFACESET(#${ id - 1 },$,$,(${ threes( faces, ( corner ) => corner + 1 ) }),$);`,
			`#${ ++ id }=IFCSHAPEREPRESENTATION(#5,'Body','Tessellation',(#${ id - 1 }));`,
			`#${ ++ id }=IFCPRODUCTDEFINITIONSHAPE($,$,(#${ id - 1 }));`,
			`#${ ++ id }=${ known.toUpperCase() }('${ guid }',$,'${ text( name ) }',$,$,$,#${ id - 1 }${ ',$'.repeat( counts.get( known )! - 7 ) });`,
		);

	}

	return open( new TextEncoder().encode( `${ lines.join( '\n' ) }\nENDSEC;\nEND-ISO-10303-21;\n` ), 'shapes.ifc' );

}
