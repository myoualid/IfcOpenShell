// This file was generated with the assistance of an AI coding tool.
//
// Undo of IFC edits: each command run is an ifcopenshell transaction on the
// live files of bonsai.models (src/core/commands.js).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import { TextDecoder } from 'node:util';

import * as ifcopenshell from 'ifcopenshell';
import costing from '../costing/index.js';
import { addonSession } from './session.mjs';
import { Command } from '../../src/core/commands.js';

const MODEL_ID = 7;

const runtime = await ( await import( '../../src/runtime.js' ) ).initIfcOpenShell();
await runtime.loadPlugin( 'schema', 'ifc4' );
const bytes = new Uint8Array( await readFile( new URL( 'cost_5d.ifc', import.meta.url ) ) );
const file = ifcopenshell.open( bytes, 'cost_5d.ifc' );

const bonsai = addonSession( [ costing ] );
bonsai.models.set( MODEL_ID, { name: 'cost_5d.ifc', file } );
Object.assign( bonsai.plugins.runtime( 'cost' ), { model: MODEL_ID, schedule: 0, item: 0 } );

const names = () => file.byType( 'IfcCostSchedule' ).map( ( schedule ) => schedule.Name ).sort();
const finished = ( result ) => assert.equal( result?.status, 'FINISHED', result?.message );

test( 'an IFC edit is one undo step, and undo and redo revert and make it again', () => {

	const start = names();
	finished( bonsai.run( 'cost.addCostSchedule', { options: { name: 'Tender' } } ) );
	assert.deepEqual( names(), [ ...start, 'Tender' ].sort() );
	assert.equal( file.transaction, null, 'the run ended its transaction' );
	assert.equal( bonsai.commands.canUndo, true );

	finished( bonsai.run( 'cost.editCostSchedule', { attributes: { Name: 'Tender pricing' } } ) );
	assert.ok( names().includes( 'Tender pricing' ) );

	assert.equal( bonsai.undo(), 'cost.editCostSchedule' );
	assert.ok( names().includes( 'Tender' ) && ! names().includes( 'Tender pricing' ) );
	assert.equal( bonsai.undo(), 'cost.addCostSchedule' );
	assert.deepEqual( names(), start );

	assert.equal( bonsai.redo(), 'cost.addCostSchedule' );
	assert.equal( bonsai.redo(), 'cost.editCostSchedule' );
	assert.ok( names().includes( 'Tender pricing' ) );

	// The live file is what a save writes.
	assert.match( new TextDecoder().decode( bonsai.models.ifcBytes( MODEL_ID ).data ), /'Tender pricing'/ );

} );

test( 'a query or a command that changes nothing adds no step', () => {

	const steps = bonsai.commands.undos.length;
	finished( bonsai.run( 'cost.schedules' ) );
	finished( bonsai.run( 'cost.activate', { options: { schedule: 0 } } ) );
	assert.equal( bonsai.commands.undos.length, steps );
	assert.equal( file.transaction, null );

} );

test( 'a command that fails puts the file back as it was', () => {

	class Broken extends Command {

		static id = 'test.brokenEdit';
		execute() {

			file.create( 'IfcCostSchedule', { GlobalId: '0YvctVUKr0kugbFTf53O9L', Name: 'Half done' } );
			throw new Error( 'stopped halfway' );

		}

	}

	bonsai.commands.register( Broken );
	const steps = bonsai.commands.undos.length;
	const result = bonsai.run( 'test.brokenEdit' );
	assert.equal( result.status, 'ERROR' );
	assert.ok( ! names().includes( 'Half done' ) );
	assert.equal( bonsai.commands.undos.length, steps );
	assert.equal( file.transaction, null );

} );

test( 'undo tells the schedule panels to refresh', () => {

	finished( bonsai.run( 'cost.addCostSchedule', { options: { name: 'Refresh' } } ) );
	const changes = [];
	const off = bonsai.on( 'scheduleChanged', ( change ) => changes.push( change ) );
	try {

		bonsai.undo();

	} finally {

		off();

	}

	assert.deepEqual( changes, [ { module: 'cost', modelId: MODEL_ID } ] );

} );

test( 'undoing a whole authoring session gives back the file as loaded, and redo the edited one', async () => {

	const AUTHOR_ID = 8;
	const model = ifcopenshell.open( bytes, 'authoring.ifc' );
	bonsai.models.set( AUTHOR_ID, { name: 'authoring.ifc', file: model } );
	Object.assign( bonsai.plugins.runtime( 'cost' ), { model: AUTHOR_ID, schedule: 0, item: 0 } );
	bonsai.commands.clearHistory();
	const loaded = model.toString();
	const wallGuid = ( name ) => model.byType( 'IfcWall' ).find( ( wall ) => wall.Name === name ).GlobalId;
	const rate = model.byType( 'IfcCostItem' ).find( ( item ) => item.Name === 'Kerb per 2 m' ).id();
	const valueOf = () => bonsai.run( 'cost.itemDetails' ).result.values[ 0 ].id;

	finished( bonsai.run( 'cost.addCostSchedule', { options: { name: 'Tender', predefinedType: 'COSTPLAN' } } ) );
	finished( bonsai.run( 'cost.addCostItem', { options: { name: 'Works', identification: 'T' } } ) );
	finished( bonsai.run( 'cost.addValue', { options: { type: 'SUM' } } ) );
	finished( bonsai.run( 'cost.addCostItem', { options: { placement: 'child', name: 'Concrete', identification: 'T.1' } } ) );
	finished( bonsai.run( 'cost.addQuantity', { options: { ifcClass: 'IfcQuantityVolume', value: 12.5 } } ) );
	finished( bonsai.run( 'cost.addValue', { options: { type: 'FIXED', value: 0 } } ) );
	finished( bonsai.run( 'cost.editValueFormula', { value: valueOf(), formula: '100+20.5' } ) );
	finished( await bonsai.run( 'cost.assignProducts', { options: { guids: [ wallGuid( 'Wall 1' ), wallGuid( 'Wall 2' ) ] } } ) );
	finished( await bonsai.run( 'cost.unassignProducts', { options: { guids: [ wallGuid( 'Wall 2' ) ] } } ) );
	finished( bonsai.run( 'cost.addCostItem', { options: { name: 'Kerbs', identification: 'T.2' } } ) );
	finished( bonsai.run( 'cost.addQuantity', { options: { ifcClass: 'IfcQuantityLength', value: 40 } } ) );
	finished( bonsai.run( 'cost.assignRate', { rate } ) );
	finished( bonsai.run( 'cost.addCostItem', { options: { name: 'Temporary' } } ) );
	finished( bonsai.run( 'cost.removeCostItem' ) );
	const budget = model.byType( 'IfcCostSchedule' ).find( ( s ) => s.Name === 'Budget' ).id();
	finished( bonsai.run( 'cost.removeCostSchedule', { options: { schedule: budget } } ) );
	const edited = model.toString();
	assert.notEqual( edited, loaded );

	while ( bonsai.commands.canUndo ) bonsai.undo();
	assert.equal( model.toString(), loaded );
	while ( bonsai.commands.canRedo ) bonsai.redo();
	assert.equal( model.toString(), edited );

} );
