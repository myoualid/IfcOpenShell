// This file was generated with the assistance of an AI coding tool.

import { expect, it } from 'vitest';
import { createByPiMethod, getCurve } from 'ifcopenshell/api/alignment';
import { createHistory } from '../src/core/history.js';
import { readShapes } from '../src/model/shapes.js';
import { addLamps } from './lamps.js';
import { blankFile } from './helper.js';


it( 'puts lamps along a road, and finds them again when the road moves', async () => {

	const { file, storey } = await blankFile( 'IFC4X3_ADD2' );
	const site = file.byGuid( storey );
	const road = createByPiMethod( file, 'Road', [ [ 0, 0 ], [ 100000, 0 ], [ 200000, 100000 ] ], [ 60000 ] );
	const history = createHistory( file );
	const lamps = history.edit( () => addLamps( file, road, site, { from: 0, to: 180, every: 30, beside: 5 } ) );
	expect( lamps ).toHaveLength( 7 );
	expect( [ ...history.steps.at( - 1 )!.changed ].sort() ).toEqual( lamps.map( ( lamp ) => lamp.GlobalId ).sort() );
	const at = ( guids: string[] ) => readShapes( file, guids ).map( ( { placement } ) => [ ...placement ].slice( 12, 14 ).map( ( v ) => Math.round( v * 100 ) / 100 ) );
	const guids = lamps.map( ( lamp ) => lamp.GlobalId );

	const curve: any = getCurve( road );
	const before = at( guids );
	expect( before.slice( 0, 3 ) ).toEqual( [ [ 0, 5 ], [ 30, 5 ], [ 60, 5 ] ] );
	history.edit( () => { curve.Segments[ 0 ].Placement.Location.Coordinates = [ 0, 10000 ]; } );
	const { changed } = history.steps.at( - 1 )!;
	expect( at( guids ).slice( 0, 3 ) ).toEqual( [ [ 0, 15 ], [ 30, 15 ], [ 60, 15 ] ] );
	const standing = file.byType( 'IfcProduct' ).filter( ( one ) => ( one as any ).ObjectPlacement?.isA( 'IfcLinearPlacement' ) ).map( ( one ) => one.GlobalId ); // all that stand on a line
	expect( standing.length ).toBeGreaterThanOrEqual( 7 );
	expect( standing.filter( ( guid ) => ! changed.includes( guid ) ) ).toEqual( [] );
	expect( changed.map( ( guid ) => file.byGuid( guid ).isA() ).filter( ( name ) => name !== 'IfcLightFixture' ).sort() ).toEqual( [ 'IfcAlignment', 'IfcAlignmentSegment' ] );
	for ( const guid of guids ) expect( changed ).toContain( guid );

} );
