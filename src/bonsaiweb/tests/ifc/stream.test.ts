// This file was generated with the assistance of an AI coding tool.
//
// The geometry of an IFC file, as the desktop GeometryStreamer makes it:
// shapes, with the desktop's element filter and context priority.

import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { openIfc } from '../../src/ifc/layer.js';
import { geometryLibrary } from '../../src/ifc/runtime.js';
import { elementFilter, prioritisedContexts, streamShapes } from '../../src/ifc/stream.js';
import type { Shape, StreamOptions } from '../../src/ifc/stream.js';

const WINDOW_WALL = new URL( '../../apps/files/ifc/window_wall.ifc', import.meta.url );

// Two elements, A (#24) and B (#34), with the same mapped box. With an
// opening in A, the iterator cannot convert the box once for both.
const sharedBox = ( opening: boolean ): Uint8Array => new TextEncoder().encode( `ISO-10303-21;
HEADER;
FILE_DESCRIPTION((''),'2;1');
FILE_NAME('','',(),(),'','','');
FILE_SCHEMA(('IFC4'));
ENDSEC;
DATA;
#1=IFCCARTESIANPOINT((0.,0.,0.));
#2=IFCAXIS2PLACEMENT3D(#1,$,$);
#3=IFCDIRECTION((0.,0.,1.));
#4=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-5,#2,$);
#5=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);
#6=IFCUNITASSIGNMENT((#5));
#7=IFCPROJECT('0000000000000000000001',$,'P',$,$,$,$,(#4),#6);
#10=IFCRECTANGLEPROFILEDEF(.AREA.,$,$,1.,1.);
#11=IFCEXTRUDEDAREASOLID(#10,#2,#3,1.);
#12=IFCSHAPEREPRESENTATION(#4,'Body','SweptSolid',(#11));
#13=IFCREPRESENTATIONMAP(#2,#12);
#14=IFCCARTESIANTRANSFORMATIONOPERATOR3D($,$,#1,$,$);
#20=IFCMAPPEDITEM(#13,#14);
#21=IFCSHAPEREPRESENTATION(#4,'Body','MappedRepresentation',(#20));
#22=IFCPRODUCTDEFINITIONSHAPE($,$,(#21));
#23=IFCLOCALPLACEMENT($,#2);
#24=IFCBUILDINGELEMENTPROXY('0000000000000000000002',$,'A',$,$,#23,#22,$,$);
#30=IFCMAPPEDITEM(#13,#14);
#31=IFCSHAPEREPRESENTATION(#4,'Body','MappedRepresentation',(#30));
#32=IFCPRODUCTDEFINITIONSHAPE($,$,(#31));
#33=IFCLOCALPLACEMENT($,#2);
#34=IFCBUILDINGELEMENTPROXY('0000000000000000000003',$,'B',$,$,#33,#32,$,$);
${ opening ? `#40=IFCRECTANGLEPROFILEDEF(.AREA.,$,$,0.2,0.2);
#41=IFCEXTRUDEDAREASOLID(#40,#2,#3,2.);
#42=IFCSHAPEREPRESENTATION(#4,'Body','SweptSolid',(#41));
#43=IFCPRODUCTDEFINITIONSHAPE($,$,(#42));
#44=IFCLOCALPLACEMENT(#23,#2);
#45=IFCOPENINGELEMENT('0000000000000000000004',$,'O',$,$,#44,#43,$,.OPENING.);
#46=IFCRELVOIDSELEMENT('0000000000000000000005',$,$,$,#24,#45);` : '' }
ENDSEC;
END-ISO-10303-21;` );

describe( 'the geometry kernel', () => {

	it( 'is the one kernel, or the hybrid of several in their order', () => {

		expect( geometryLibrary( [ 'opencascade' ] ) ).toBe( 'opencascade' );
		expect( geometryLibrary( [ 'manifold', 'opencascade' ] ) ).toBe( 'hybrid-manifold-opencascade' );

	} );

} );

describe( 'streamShapes', () => {

	it( 'streams window_wall one shape per element, without openings', async () => {

		const bytes = new Uint8Array( await readFile( WINDOW_WALL ) );
		const file = await openIfc( bytes, 'window_wall.ifc' );
		try {

			const { net, gross } = elementFilter( file );
			for ( const id of [ ...net, ...gross ] ) expect( file.byId( id ).isA( 'IfcOpeningElement' ) ).toBe( false );
			const contexts = prioritisedContexts( file );
			expect( contexts.length ).toBeGreaterThan( 0 );
			expect( file.byId( contexts[ 0 ]! ).get( 'ContextType' ) ).toBe( 'Model' );

			const shapes: Shape[] = [];
			const progress: number[] = [];
			const result = await streamShapes( file, { onShape: ( shape ) => shapes.push( shape ), onProgress: ( ratio ) => progress.push( ratio ) } );
			expect( result.shapeCount ).toBe( shapes.length );
			expect( shapes.length ).toBeGreaterThan( 0 );
			expect( new Set( shapes.map( ( shape ) => shape.id ) ).size ).toBe( shapes.length );
			// a geometry that came before comes again with no arrays
			const sent = new Set<string>();
			for ( const shape of shapes ) {

				expect( shape.placement.length ).toBe( 16 );
				if ( sent.has( shape.geometryId ) ) {

					expect( shape.verts.length + shape.faces.length ).toBe( 0 );

				} else {

					expect( shape.verts.length > 0 && shape.verts.length % 3 === 0 ).toBe( true );
					expect( shape.faces.length > 0 && shape.faces.length % 3 === 0 ).toBe( true );
					if ( shape.geometryId ) sent.add( shape.geometryId );

				}

				expect( shape.materials.length % 4 ).toBe( 0 );
				expect( shape.guid ).toHaveLength( 22 );

			}

			expect( progress.at( - 1 ) ).toBe( 1 );
			expect( result.georef.hasCoordinateOperation ).toBe( false );
			expect( result.georef.matrix.length ).toBe( 16 );

			const only = [ shapes[ 0 ]!.id ];
			const some: Shape[] = [];
			await streamShapes( file, { only, onShape: ( shape ) => some.push( shape ) } );
			expect( some.map( ( shape ) => shape.id ) ).toEqual( only );

		} finally {

			file.dispose();

		}

	} );

	// A window is a frame and a glass, a door a frame and a panel: two styled
	// items of one representation. The hybrid kernel converts the items one
	// by one, and each one adds to the shape (it once kept only the last).
	it( 'keeps every styled item of a shape, with each kernel and their hybrid', async () => {

		const file = await openIfc( new Uint8Array( await readFile( WINDOW_WALL ) ), 'window_wall.ifc' );
		try {

			for ( const kernels of [[ 'opencascade' ], [ 'manifold' ], [ 'manifold', 'opencascade' ]] ) {

				const triangles: Record<string, number[]> = {};
				await streamShapes( file, { kernels, onShape: ( shape ) => {

					if ( ! shape.faces.length || ! /^Ifc(Door|Window)$/.test( shape.type ) ) return;
					const perMaterial: number[] = [];
					for ( const m of shape.materialIds ) perMaterial[ m ] = ( perMaterial[ m ] ?? 0 ) + 1;
					triangles[ shape.type ] = perMaterial;

				} } );
				expect( triangles, kernels.join( '+' ) ).toEqual( { IfcDoor: [ 44, 12 ], IfcWindow: [ 32, 12 ] } );

			}

		} finally {

			file.dispose();

		}

	} );

	it( 'gives each element to one part, so several workers share a file', async () => {

		const file = await openIfc( new Uint8Array( await readFile( WINDOW_WALL ) ), 'window_wall.ifc' );
		try {

			const idsOf = async ( options: Partial<StreamOptions> ): Promise<number[]> => {

				const ids: number[] = [];
				await streamShapes( file, { ...options, onShape: ( shape ) => ids.push( shape.id ) } );
				return ids.sort( ( a, b ) => a - b );

			};

			const whole = await idsOf( {} );
			const parts: number[][] = [];
			for ( const index of [ 0, 1, 2 ] ) parts.push( await idsOf( { part: { index, count: 3 } } ) );
			// each element once, and no part has them all
			expect( parts.flat().sort( ( a, b ) => a - b ) ).toEqual( whole );
			for ( const part of parts ) expect( part.length ).toBeLessThan( whole.length );

			// a part with no element still says that it is done
			const progress: number[] = [];
			const none = await streamShapes( file, { part: { index: 99, count: 100 }, onShape: () => {}, onProgress: ( ratio ) => progress.push( ratio ) } );
			expect( none.shapeCount ).toBe( 0 );
			expect( progress ).toEqual( [ 1 ] );

		} finally {

			file.dispose();

		}

	} );

	it( 'gives an element once when it streams without the others of its mapped shape', async () => {

		const file = await openIfc( sharedBox( true ), 'shared_box.ifc' );
		try {

			const idsOf = async ( only?: number[] ): Promise<number[]> => {

				const ids: number[] = [];
				await streamShapes( file, { only, onShape: ( shape ) => ids.push( shape.id ) } );
				return ids.sort( ( a, b ) => a - b );

			};

			expect( await idsOf() ).toEqual( [ 24, 34 ] );
			// alone, the iterator converts B from its own representation and from the mapped one
			expect( await idsOf( [ 34 ] ) ).toEqual( [ 34 ] );

		} finally {

			file.dispose();

		}

	} );

	it( 'keeps the elements that share a shape in one part, so the shape converts once', async () => {

		const partsOf = async ( opening: boolean ): Promise<number[][]> => {

			const file = await openIfc( sharedBox( opening ), 'shared_box.ifc' );
			try {

				const parts: number[][] = [];
				for ( const index of [ 0, 1 ] ) {

					const ids: number[] = [];
					await streamShapes( file, { part: { index, count: 2 }, onShape: ( shape ) => ids.push( shape.id ) } );
					parts.push( ids.sort( ( a, b ) => a - b ) );

				}

				return parts;

			} finally {

				file.dispose();

			}

		};

		// one shape for A and B: one task of the iterator, so one part has both
		expect( await partsOf( false ) ).toEqual( [[ 24, 34 ], []] );
		// with the opening the iterator converts A and B each on its own: two tasks, two parts
		expect( await partsOf( true ) ).toEqual( [[ 24 ], [ 34 ]] );

	} );

} );
