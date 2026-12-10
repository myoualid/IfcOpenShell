// This file was generated with the assistance of an AI coding tool.
//
// A context on disk: the .ifcfed, the .bonsaiweb.json beside it, and the
// models. writeContextFiles() and readContextFiles() are pure: bytes in,
// bytes out.

import { describe, expect, it } from 'vitest';
import { parseIfcfed, textOf } from '../../src/context/files/ifcfed.js';
import { readContextFiles, writeContextFiles } from '../../src/context/files/context-files.js';
import type { ModelPayload } from '../../src/context/files/context-files.js';
import { blankData } from '../../src/context/data.js';
import type { ContextData } from '../../src/context/index.js';

const bytes = ( ...values: number[] ): Uint8Array => new Uint8Array( values );
const savedWith = ( fed: object ): ContextData => ( { ...blankData(), federation: parseIfcfed( JSON.stringify( fed ) ).federation } );
const asEntries = ( files: Array<{ name: string, data: Uint8Array }> ) => files.map( ( file ) => ( { path: file.name, bytes: file.data } ) );

describe( 'writeContextFiles', () => {

	it( 'writes relative names, and keeps a model with no bytes in the .ifcfed only', () => {

		const saved = savedWith( {
			schema: 'ifcfed/1',
			name: 'Site',
			federated_false_origin: { xyz: [ 9, 0, 0 ], rz_deg: 1 },
			models: [
				{ id: 'm1', display_name: 'ARC.ifc', source: { path: 'ARC.ifc' } },
				{ id: 'm2', display_name: 'ARC.ifc', source: { path: 'ARC.ifc' } },
				{ id: 'm3', display_name: 'Gone.ifc', source: { path: 'Gone.ifc' } },
				{ id: 'm4', display_name: 'Cloud', source: { connector: 'autodesk', item: 'x' } },
			],
		} );
		const payload = new Map<string, ModelPayload>( [
			[ 'm1', { ifc: { name: 'ARC.ifc', data: bytes( 1 ) }, view: { name: 'ARC.ifcview', data: bytes( 2 ) } } ],
			[ 'm2', { ifc: { name: 'ARC.ifc', data: bytes( 3 ) }, view: { name: 'ARC.ifcview', data: bytes( 4 ) } } ],
		] );
		const written = writeContextFiles( saved, payload );
		expect( written.files.map( ( file ) => file.name ) ).toEqual( [ 'Site.ifcfed', 'Site.bonsaiweb.json', 'ARC.ifc', 'ARC.ifcview', 'm2/ARC.ifc', 'm2/ARC.ifcview' ] );
		expect( written.warnings ).toHaveLength( 1 );
		const fed = JSON.parse( textOf( written.files[ 0 ]!.data ) );
		expect( fed.models[ 1 ].source.path ).toBe( 'm2/ARC.ifc' );
		expect( fed.models[ 2 ].source.path ).toBe( 'Gone.ifc' );
		expect( fed.models[ 3 ].source ).toEqual( { connector: 'autodesk', item: 'x' } );
		expect( fed.federated_false_origin.xyz ).toEqual( [ 9, 0, 0 ] );
		expect( fed.home_view ).toBe( null );
		expect( written.data.federation.models[ 1 ]!.path ).toBe( 'm2/ARC.ifc' );
		expect( saved.federation.models[ 1 ]!.path ).toBe( 'ARC.ifc' );

	} );

	it( 'does not give the .ifc bytes to an .ifcview path', () => {

		const saved = savedWith( { schema: 'ifcfed/1', name: 'context', models: [ { id: 'm1', display_name: 'Walls.ifcview', source: { path: 'Walls.ifcview' } } ] } );
		const written = writeContextFiles( saved, new Map( [[ 'm1', { ifc: { name: 'Walls.ifc', data: bytes( 1, 2 ) }, view: { name: 'Walls.ifcview', data: bytes( 9 ) } } ]] ) );
		expect( written.files.map( ( file ) => file.name ) ).toEqual( [ 'context.ifcfed', 'context.bonsaiweb.json', 'Walls.ifc', 'Walls.ifcview' ] );
		expect( written.files[ 2 ]!.data ).toEqual( bytes( 1, 2 ) );
		expect( written.files[ 3 ]!.data ).toEqual( bytes( 9 ) );
		const fed = JSON.parse( textOf( written.files[ 0 ]!.data ) );
		expect( fed.models[ 0 ].source.path ).toBe( 'Walls.ifc' );
		expect( fed.models[ 0 ].display_name ).toBe( 'Walls.ifc' );

	} );

} );

describe( 'readContextFiles', () => {

	it( 'round-trips the rest of the saved branch, and a desktop context has none', () => {

		const saved = blankData();
		saved.federation.name = 'Site';
		saved.federation.models.push( { id: 'm1', displayName: 'A.ifc', connector: 'local', path: 'A.ifc', sourceData: {}, transform: null, visible: true, groupId: '' } );
		saved.objects.m1 = { base: 'hidden', except: [ 'g1' ], colors: { '#ff0000': [ 'g2' ] } };
		saved.objects.gone = { base: 'hidden', except: [], colors: {} };
		saved.views.push( { id: 'v1', name: 'North', camera: { target: [ 0, 0, 0 ], distance: 9, yaw: 0, pitch: 0 } } );
		saved.render.mode = 'clay';
		saved.plugins.review = { version: 1, moments: { a: [ 1 ] } };
		const written = writeContextFiles( saved, new Map( [[ 'm1', { ifc: { name: 'A.ifc', data: bytes( 1 ) }, view: null } ]] ) );
		const read = readContextFiles( asEntries( written.files ) );
		expect( read.warnings ).toEqual( [] );
		expect( read.fedPath ).toBe( 'Site.ifcfed' );
		expect( read.data.objects ).toEqual( { m1: saved.objects.m1 } );
		expect( read.data.views ).toEqual( saved.views );
		expect( read.data.render.mode ).toBe( 'clay' );
		expect( read.data.plugins ).toEqual( saved.plugins );
		expect( read.files.get( 'A.ifc' ) ).toEqual( bytes( 1 ) );

		const desktop = written.files.filter( ( file ) => ! file.name.endsWith( '.json' ) );
		const plain = readContextFiles( asEntries( desktop ) );
		expect( plain.data.objects ).toEqual( {} );
		expect( plain.data.render.mode ).toBe( null );

	} );

	it( 'warns on an unknown .bonsaiweb.json schema and loads what it knows', () => {

		const text = ( value: object ) => new TextEncoder().encode( JSON.stringify( value ) );
		const read = readContextFiles( [
			{ path: 'P.ifcfed', bytes: text( { schema: 'ifcfed/1', name: 'P', models: [] } ) },
			{ path: 'P.bonsaiweb.json', bytes: text( { schema: 'bonsaiweb/9', render: { background: '#123456' } } ) },
		] );
		expect( read.warnings ).toHaveLength( 1 );
		expect( read.data.render.background ).toBe( '#123456' );

	} );

	it( 'needs exactly one .ifcfed', () => {

		expect( () => readContextFiles( [ { path: 'a.ifc', bytes: bytes( 1 ) } ] ) ).toThrow( /has no \.ifcfed/ );
		const fed = new TextEncoder().encode( '{}' );
		expect( () => readContextFiles( [ { path: 'a.ifcfed', bytes: fed }, { path: 'b.ifcfed', bytes: fed } ] ) ).toThrow( /more than one/ );

	} );

} );
