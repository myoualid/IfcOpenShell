// This file was generated with the assistance of an AI coding tool.
//
// The .ifcfed file and the place of a model in it. The numbers are those of
// src/ifcviewer/tests/test_federation.cpp, so both apps agree.

import { expect } from 'vitest';
import { createFederation, getModelMatrix, guessFalseOrigin, isModelVisible, readIfcfed, writeIfcfed } from 'ifcopenshell/toolkit/federation';
import type { Federation, FederationModel } from 'ifcopenshell/toolkit/federation';
import { getGeoreference, invertMatrix, movePoint, multiplyMatrices } from 'ifcopenshell/toolkit/placement';
import { blankIfc, describe, it, modelBytes, openIfc } from './_helper';

const close = ( values: number[], digits = 6 ) => values.map( ( value ) => expect.closeTo( value, digits ) );
const model = ( more: Partial<FederationModel> = {} ): FederationModel => ( { id: 'a', display_name: 'A', source: { connector: 'local', path: 'a.ifc' }, ...more } );

// as Qt writes it: keys in the order of the alphabet, and 4 spaces
const FILE = `{
    "config": {
        "unit": {
            "name": "METRE",
            "prefix": "MILLI"
        }
    },
    "created": "2026-01-02T03:04:05Z",
    "federated_false_origin": {
        "rz_deg": 12.5,
        "xyz": [
            1000,
            2000,
            0
        ]
    },
    "groups": [
        {
            "display_name": "Design",
            "groups": [
                {
                    "display_name": "Old",
                    "id": "g2",
                    "visible": false
                }
            ],
            "id": "g1"
        }
    ],
    "home_view": {
        "distance": 42,
        "pitch": 20,
        "target": [
            1,
            2,
            3
        ],
        "yaw": 60
    },
    "models": [
        {
            "display_name": "Architecture",
            "group_id": "g1",
            "id": "m1",
            "model_transformation": {
                "a": [
                    5,
                    0,
                    0
                ],
                "a_frame": "ModelLocal",
                "b": [
                    100,
                    50,
                    10
                ],
                "pivot": [
                    0,
                    0,
                    0
                ],
                "rxyz_deg": [
                    0,
                    0,
                    30
                ]
            },
            "source": {
                "connector": "local",
                "path": "models/architecture.ifc"
            }
        },
        {
            "display_name": "Structure",
            "group_id": "g2",
            "id": "m2",
            "source": {
                "connector": "autodesk",
                "project_id": "b.123",
                "version": 7
            },
            "visible": false
        }
    ],
    "modified": "2026-01-02T03:04:05Z",
    "name": "Town hall",
    "schema": "ifcfed/1"
}
`;

describe( 'the .ifcfed file', () => {

	it( 'reads a file of Bonsai Viewer and writes the same one', () => {

		const { federation, warnings } = readIfcfed( FILE );
		expect( warnings ).toEqual( [] );
		const text = writeIfcfed( federation );
		expect( text.replace( /"modified": "[^"]+"/, '"modified": "2026-01-02T03:04:05Z"' ) ).toBe( FILE );
		expect( text ).toMatch( /"modified": "\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ"/ );
		expect( federation.models.map( ( { source } ) => source.connector ) ).toEqual( [ 'local', 'autodesk' ] );

	} );
	it( 'keeps what a later version adds, and leaves out what is the default', () => {

		const { federation } = readIfcfed( FILE.replace( '"name": "Town hall"', '"name": "Town hall", "phase": { "now": 2 }' ) );
		expect( JSON.parse( writeIfcfed( federation ) ).phase ).toEqual( { now: 2 } );
		const zero: [ number, number, number ] = [ 0, 0, 0 ];
		const plain = { ...createFederation(), models: [ model( { visible: true, model_transformation: { a_frame: 'ModelGlobal', a: zero, b: zero, rxyz_deg: zero, pivot: zero } } ) ] };
		const written = JSON.parse( writeIfcfed( plain ) );
		expect( Object.keys( written ) ).toEqual( [ 'config', 'created', 'federated_false_origin', 'home_view', 'models', 'modified', 'schema' ] );
		expect( written.models ).toEqual( [ model() ] );

	} );
	it( 'says what is wrong and goes on', () => {

		const { federation, warnings } = readIfcfed( JSON.stringify( { schema: 'ifcfed/9', models: [ 5, { source: {} }, { source: { path: 'other.ifcfed' } }, { source: { path: 'sub\\b.ifc' }, group_id: 'gone' }, { source: { connector: 'cloud' }, id: 'c' } ] } ) );
		expect( warnings ).toEqual( [ expect.stringContaining( 'ifcfed/9' ), 'Model 1 has no file: it is left out', 'Model 2 has no file: it is left out', 'Model 3 is a federation and not a model: it is left out', 'The group of model 4 is not in the file: it goes to the top' ] );
		expect( federation.models ).toEqual( [ { id: expect.any( String ), display_name: 'b.ifc', source: { connector: 'local', path: 'sub/b.ifc' } }, { id: 'c', display_name: 'c', source: { connector: 'cloud' } } ] );
		expect( () => readIfcfed( '{' ) ).toThrow( SyntaxError );
		expect( () => readIfcfed( '[]' ) ).toThrow( 'not an .ifcfed file' );

	} );
	it( 'hides a model with the groups around it', () => {

		const { federation } = readIfcfed( FILE );
		const [ first, second ] = federation.models as [ FederationModel, FederationModel ];
		expect( [ isModelVisible( federation, first ), isModelVisible( federation, second ), isModelVisible( federation, { ...second, visible: true } ), isModelVisible( federation, { ...first, visible: false } ), isModelVisible( federation, model() ) ] ).toEqual( [ true, false, false, false, true ] );
		federation.groups[ 0 ]!.visible = false;
		expect( isModelVisible( federation, first ) ).toBe( false );

	} );

} );

describe( 'the place of a model', () => {

	it( 'moves the false origin to the origin, in the unit of the federation', async () => {

		const file = await blankIfc();
		const at = ( origin: Federation[ 'federated_false_origin' ], name = 'METRE' ) => getModelMatrix( { ...createFederation(), config: { unit: { name, prefix: '' } }, federated_false_origin: origin }, model(), file );
		expect( movePoint( at( { xyz: [ 10, 20, 5 ], rz_deg: 0 } ), [ 10, 20, 5 ] ) ).toEqual( close( [ 0, 0, 0 ] ) );
		expect( at( { xyz: [ 1, 0, 0 ], rz_deg: 0 }, 'FOOT' )[ 12 ] ).toBeCloseTo( - 0.3048, 9 );
		expect( movePoint( at( { xyz: [ 10, 0, 0 ], rz_deg: 90 } ), [ 11, 0, 0 ] ) ).toEqual( close( [ 0, 1, 0 ] ) );

	} );
	it( 'puts point a of a model on point b, also when it turns around b', async () => {

		const file = await blankIfc(); // in millimetres
		const move = { a_frame: 'ModelLocal' as const, a: [ 5000, 0, 0 ] as [ number, number, number ], b: [ 100, 50, 10 ] as [ number, number, number ], rxyz_deg: [ 0, 0, 30 ] as [ number, number, number ], pivot: [ 100, 50, 10 ] as [ number, number, number ] };
		const matrix = getModelMatrix( createFederation(), model( { model_transformation: move } ), file );
		expect( movePoint( matrix, [ 5, 0, 0 ] ) ).toEqual( close( [ 100, 50, 10 ] ) );
		expect( movePoint( matrix, [ 6, 0, 0 ] ) ).toEqual( close( [ 100 + Math.cos( Math.PI / 6 ), 50.5, 10 ] ) );
		// about X first, then Y, then Z
		const all = getModelMatrix( createFederation(), model( { model_transformation: { ...move, a: [ 0, 0, 0 ], b: [ 0, 0, 0 ], pivot: [ 0, 0, 0 ], rxyz_deg: [ 90, 0, 90 ] } } ), file );
		expect( movePoint( all, [ 0, 1, 0 ] ) ).toEqual( close( [ 0, 0, 1 ] ) );
		expect( movePoint( all, [ 0, 0, 1 ] ) ).toEqual( close( [ 1, 0, 0 ] ) );

	} );
	it( 'uses the map, and gives two models one place', async () => {

		const [ onMap, off ] = [ await openIfc( modelBytes( 'georef_ifc4_feet_wcs.ifc' ), { lazy: true } ), await blankIfc() ];
		const project = createFederation();
		const point: [ number, number, number ] = [ 76.2, - 36.576, 10.0584 ];
		project.federated_false_origin = guessFalseOrigin( project, onMap, point );
		expect( project.federated_false_origin.xyz ).toEqual( close( [ 311554.0231644417, 340256.9103961529, 19.0104 ] ) );
		const matrix = getModelMatrix( project, model(), onMap );
		expect( movePoint( matrix, point ) ).toEqual( close( [ 0, 0, 0 ] ) );
		// a model without a map has its coordinates on the map already
		const other = getModelMatrix( project, model( { id: 'b' } ), off );
		const between = multiplyMatrices( invertMatrix( matrix ), other );
		expect( movePoint( between, movePoint( getGeoreference( onMap ).matrix, point ) ) ).toEqual( close( point ) );

	} );

} );
