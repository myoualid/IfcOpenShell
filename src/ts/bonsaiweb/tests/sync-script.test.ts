// This file was generated with the assistance of an AI coding tool.

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, it } from 'vitest';
import type { Folder } from '../src/core/feature.js';
import { startApp } from './helper.js';

const root = mkdtempSync( join( tmpdir(), 'bonsaiweb-' ) );
afterAll( () => rmSync( root, { recursive: true, force: true } ) );
const written: string[] = [];
const folder: Folder = {
	name: 'house',
	get paths() { return written; },
	read: async ( path ) => new Uint8Array( readFileSync( join( root, path ) ) ),
	modified: async () => 0,
	async write( path, data ) {

		writeFileSync( join( root, path ), data );
		if ( ! written.includes( path ) ) written.push( path );

	},
};
const sync = ( ...options: string[] ) => {

	const { stdout, stderr, status } = spawnSync( process.execPath, [ 'scripts/sync-models.mjs', join( root, 'house.ifcfed' ), ...options ], { encoding: 'utf8' } );
	return { status, text: stdout + stderr };

};

it( 'brings a file of costs up to date from the command line', async () => {

	// the project comes from the app: an architect's model, and the costs of its walls
	const { app, session } = await startApp( { folder: async () => folder } );
	const wall = app.run( 'add-wall', { from: [ 0, 0 ], to: [ 5, 0 ] } ) as string;
	await app.run( 'calculate-quantities' );
	const house = app.active.value;
	await app.run( 'add-empty-model', { name: 'Costs' } );
	const item = app.run( 'add-cost-item', { name: 'Walls', rate: 100, ids: [ wall ], quantity: 'NetVolume' } ) as string;
	app.run( 'edit-cost-item', { id: item, query: 'IfcWall' } );
	await app.run( 'save' );
	expect( sync() ).toEqual( { status: 0, text: expect.stringContaining( 'Everything is up to date' ) } );

	// the architect draws one more wall, and does not calculate the quantities
	mkdirSync( join( root, 'before' ) );
	writeFileSync( join( root, 'before/Untitled.ifc' ), session.file.toString() );
	await app.run( 'use-model', { id: house } );
	app.run( 'add-wall', { from: [ 0, 5 ], to: [ 10, 5 ] } );
	app.run( 'set-property', { id: wall, set: 'Pset_WallCommon', name: 'FireRating', value: 'REI 60' } );
	await app.run( 'save' );
	const costs = readFileSync( join( root, 'Costs.ifc' ), 'utf8' );
	const said = sync( '--since', join( root, 'before' ) );
	expect( said.status ).toBe( 1 );
	expect( said.text ).toMatch( /Costs ← Untitled: 2 changes, 1 elements used, 0 not used/ );
	expect( said.text ).toMatch( /~ .*\(Walls\): properties changed/ );
	expect( said.text ).toMatch( /\+ .*: joins Walls/ );
	expect( readFileSync( join( root, 'Costs.ifc' ), 'utf8' ) ).toBe( costs );

	// 5 m and 10 m of a wall of 200 mm by 3 m
	const model = readFileSync( join( root, 'Untitled.ifc' ), 'utf8' );
	const done = sync( '--write', '--measure' );
	expect( done ).toEqual( { status: 0, text: expect.stringMatching( /: 300\.00 → 900\.00/ ) } );
	expect( readFileSync( join( root, 'Untitled.ifc' ), 'utf8' ) ).toBe( model );
	expect( sync( '--measure' ).status ).toBe( 0 );

} );
