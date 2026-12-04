// This file was generated with the assistance of an AI coding tool.
//
// The .ifcfed (ifcfed/1), the file BonsaiViewer reads and writes, and the
// bag of relative paths a zip or a dropped folder becomes.

import { describe, expect, it } from 'vitest';
import { bagFromEntries, parseIfcfed, serializeIfcfed, stripSharedRoot, textOf } from '../../src/project/files/ifcfed.js';
import { listZipEntries, readZipEntry, writeStoredZip } from '../../src/project/files/zip.js';
import { lookupFile } from '../../src/project/paths.js';

const RAW = {
	schema: 'ifcfed/1',
	name: 'Site',
	created: '2026-10-20T10:00:00Z',
	modified: '2026-10-20T10:00:00Z',
	config: { unit: { name: 'METRE', prefix: 'MILLI' } },
	federated_false_origin: { xyz: [ 1, 2, 3 ], rz_deg: 12 },
	groups: [ { id: 'g1', display_name: 'Architecture', groups: [ { id: 'g2', display_name: 'Hidden', visible: false } ] } ],
	models: [
		{
			id: 'm1',
			display_name: 'ARC.ifc',
			source: { connector: 'local', path: 'ARC.ifc' },
			model_transformation: { a_frame: 'ModelLocal', a: [ 1, 0, 0 ], b: [ 4, 5, 6 ], rxyz_deg: [ 0, 0, 90 ], pivot: [ 0, 0, 0 ] },
			group_id: 'g1',
		},
		{ id: 'm2', display_name: 'Cloud', source: { connector: 'autodesk', version_id: 'abc' }, visible: false },
		{ id: 'm3', display_name: 'Plain.ifc', source: { connector: 'local', path: 'Plain.ifc' } },
	],
	home_view: { target: [ 0, 0, 1 ], distance: 20, yaw: 10, pitch: 15 },
};

describe( 'stripSharedRoot', () => {

	it( 'removes one common folder', () => {

		expect( stripSharedRoot( [ 'Site/Site.ifcfed', 'Site/ARC.ifc', 'Site/structure/STR.ifc' ] ) ).toEqual( {
			root: 'Site',
			paths: [ 'Site.ifcfed', 'ARC.ifc', 'structure/STR.ifc' ],
		} );

	} );

	it( 'leaves a flat bag alone', () => {

		expect( stripSharedRoot( [ 'Site.ifcfed', 'ARC.ifc' ] ) ).toEqual( { root: '', paths: [ 'Site.ifcfed', 'ARC.ifc' ] } );

	} );

} );

describe( 'parseIfcfed and serializeIfcfed', () => {

	it( 'round-trip ifcfed/1', () => {

		const { federation, warnings } = parseIfcfed( JSON.stringify( RAW ) );
		expect( warnings ).toEqual( [] );
		expect( federation.unit.prefix ).toBe( 'MILLI' );
		expect( federation.origin?.rzDeg ).toBe( 12 );
		expect( federation.models[ 0 ]!.transform?.aFrame ).toBe( 'ModelLocal' );
		expect( federation.models[ 1 ]!.sourceData.version_id ).toBe( 'abc' );
		expect( federation.models[ 1 ]!.connector ).toBe( 'autodesk' );
		expect( federation.groups[ 0 ]!.children[ 0 ]!.visible ).toBe( false );

		const again = parseIfcfed( serializeIfcfed( federation, RAW.modified ) ).federation;
		expect( again.models[ 0 ]!.transform?.b[ 0 ] ).toBe( 4 );
		expect( again.models[ 1 ]!.sourceData.version_id ).toBe( 'abc' );
		expect( again.models[ 1 ]!.visible ).toBe( false );
		expect( again.models[ 2 ]!.transform ).toBe( null );
		expect( again.homeView?.distance ).toBe( 20 );
		const saved = JSON.parse( serializeIfcfed( federation, RAW.modified ) );
		expect( saved.models[ 2 ].model_transformation ).toBeUndefined();
		expect( saved.models[ 2 ].visible ).toBeUndefined();
		expect( saved.models[ 0 ].source.path ).toBe( 'ARC.ifc' );

	} );

	it( 'drops an unknown group_id and skips a model with no path', () => {

		const { federation, warnings } = parseIfcfed( JSON.stringify( {
			schema: 'nope',
			models: [
				{ id: 'a', source: { connector: 'local', path: 'A.ifc' }, group_id: 'missing' },
				{ id: 'b', source: { connector: 'local' } },
				{ id: 'c', source: { connector: 'local', path: 'nested.ifcfed' } },
			],
		} ) );
		expect( federation.models ).toHaveLength( 1 );
		expect( federation.models[ 0 ]!.groupId ).toBe( '' );
		expect( warnings ).toHaveLength( 4 );

	} );

	it( 'refuses text that is not an object', () => {

		expect( () => parseIfcfed( '{ nope' ) ).toThrow( /Parse error/ );
		expect( () => parseIfcfed( '[]' ) ).toThrow( /root is not an object/ );

	} );

} );

describe( 'bagFromEntries', () => {

	it( 'resolves the paths of a project zip beside its .ifcfed', async () => {

		const fed = new TextEncoder().encode( JSON.stringify( {
			schema: 'ifcfed/1',
			name: 'Site',
			models: [ { id: 'm1', display_name: 'ARC.ifc', source: { connector: 'local', path: 'ARC.ifc' } } ],
			home_view: null,
		} ) );
		const zip = writeStoredZip( [
			{ name: 'Site/Site.ifcfed', data: fed },
			{ name: 'Site/ARC.ifc', data: new Uint8Array( [ 1, 2, 3 ] ) },
			{ name: 'Site/ARC.ifcview', data: new Uint8Array( [ 4 ] ) },
			{ name: 'Site/__MACOSX/._ARC.ifc', data: new Uint8Array( [ 9 ] ) },
		] );
		const files = [];
		for ( const entry of listZipEntries( zip ) ) files.push( { path: entry.name, bytes: await readZipEntry( zip, entry ) } );

		const bag = bagFromEntries( files );
		expect( bag.projects ).toEqual( [ 'Site.ifcfed' ] );
		expect( bag.root ).toBe( 'Site' );
		expect( [ ...bag.files.keys() ] ).toEqual( [ 'Site.ifcfed', 'ARC.ifc', 'ARC.ifcview' ] );
		expect( lookupFile( bag.files, 'ARC.ifc' )?.bytes ).toEqual( new Uint8Array( [ 1, 2, 3 ] ) );
		expect( lookupFile( bag.files, 'arc.ifcview' ) ).not.toBe( null );
		expect( parseIfcfed( textOf( bag.files.get( 'Site.ifcfed' )! ) ).federation.models[ 0 ]!.path ).toBe( 'ARC.ifc' );

	} );

} );
