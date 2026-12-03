// This file was generated with the assistance of an AI coding tool.
//
// Undo of IFC edits: each operation run is an ifcopenshell transaction on the
// live files of bonsai.tool.Models (src/core/operations.js).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import { TextDecoder } from 'node:util';

import * as ifcopenshell from 'ifcopenshell';
import cost from '../cost/index.js';
import { addonSession } from './session.mjs';
import { Operation } from '@aeco-dev/bonsaiweb';


const runtime = await ( await import( '@aeco-dev/bonsaiweb' ) ).initIfcOpenShell();
await runtime.loadPlugin( 'schema', 'ifc4' );
const bytes = new Uint8Array( await readFile( new URL( 'cost_5d.ifc', import.meta.url ) ) );
const file = ifcopenshell.open( bytes, 'cost_5d.ifc' );

const bonsai = addonSession( [ cost ] );
const MODEL_ID = bonsai.tool.Models.add( { name: 'cost_5d.ifc', file } ).modelId;
bonsai.plugins.setSession( 'cost', { model: MODEL_ID, schedule: 0, item: 0 } );

const names = () => file.byType( 'IfcCostSchedule' ).map( ( schedule ) => schedule.Name ).sort();

test( 'an IFC edit is one undo step, and undo and redo revert and make it again', async () => {

	const start = names();
	await bonsai.ops.run( 'cost.addCostSchedule', { options: { name: 'Tender' } } );
	assert.deepEqual( names(), [ ...start, 'Tender' ].sort() );
	assert.equal( file.transaction, null, 'the run ended its transaction' );
	assert.equal( bonsai.state.get().session.history.undo > 0, true );

	await bonsai.ops.run( 'cost.editCostSchedule', { attributes: { Name: 'Tender pricing' } } );
	assert.ok( names().includes( 'Tender pricing' ) );

	assert.equal( await bonsai.ops.history.undo(), 'cost.editCostSchedule' );
	assert.ok( names().includes( 'Tender' ) && ! names().includes( 'Tender pricing' ) );
	assert.equal( await bonsai.ops.history.undo(), 'cost.addCostSchedule' );
	assert.deepEqual( names(), start );

	assert.equal( await bonsai.ops.history.redo(), 'cost.addCostSchedule' );
	assert.equal( await bonsai.ops.history.redo(), 'cost.editCostSchedule' );
	assert.ok( names().includes( 'Tender pricing' ) );

	// The live file is what a save writes.
	assert.match( new TextDecoder().decode( bonsai.tool.Models.ifcBytes( bonsai.tool.Models.get( MODEL_ID ) ).data ), /'Tender pricing'/ );

} );

test( 'a query or an operation that changes nothing adds no step', async () => {

	const steps = bonsai.state.get().session.history.undo;
	await bonsai.ops.run( 'cost.schedules' );
	await bonsai.ops.run( 'cost.activate', { options: { schedule: 0 } } );
	assert.equal( bonsai.state.get().session.history.undo, steps );
	assert.equal( file.transaction, null );

} );

test( 'an operation that fails puts the file back as it was', async () => {

	class Broken extends Operation {

		static id = 'test.brokenEdit';
		execute() {

			file.create( 'IfcCostSchedule', { GlobalId: '0YvctVUKr0kugbFTf53O9L', Name: 'Half done' } );
			throw new Error( 'stopped halfway' );

		}

	}

	bonsai.ops.register( Broken );
	const steps = bonsai.state.get().session.history.undo;
	await assert.rejects( bonsai.ops.run( 'test.brokenEdit' ), { code: 'FAILED', message: 'stopped halfway' } );
	assert.ok( ! names().includes( 'Half done' ) );
	assert.equal( bonsai.state.get().session.history.undo, steps );
	assert.equal( file.transaction, null );

} );

test( 'undo raises the revision of the model the schedule panels watch', async () => {

	await bonsai.ops.run( 'cost.addCostSchedule', { options: { name: 'Refresh' } } );
	const seen = [];
	const off = bonsai.state.subscribe( ( state ) => state.session.models, ( models ) => seen.push( models ) );
	try {

		await bonsai.ops.history.undo();

	} finally {

		off();

	}

	assert.equal( seen.length, 1, 'one state change for one undo' );
	const before = bonsai.state.get().session.models.find( ( entry ) => entry.modelId === MODEL_ID );
	assert.ok( before.revision > 0 );

} );

test( 'undoing a whole authoring session gives back the file as loaded, and redo the edited one', async () => {

	const model = ifcopenshell.open( bytes, 'authoring.ifc' );
	const AUTHOR_ID = bonsai.tool.Models.add( { name: 'authoring.ifc', file: model } ).modelId;
	bonsai.plugins.setSession( 'cost', { model: AUTHOR_ID, schedule: 0, item: 0 } );
	bonsai.history.clear();
	const loaded = model.toString();
	const wallGuid = ( name ) => model.byType( 'IfcWall' ).find( ( wall ) => wall.Name === name ).GlobalId;
	const rate = model.byType( 'IfcCostItem' ).find( ( item ) => item.Name === 'Kerb per 2 m' ).id();
	const valueOf = async () => ( await bonsai.ops.run( 'cost.itemDetails' ) ).values[ 0 ].id;

	await bonsai.ops.run( 'cost.addCostSchedule', { options: { name: 'Tender', predefinedType: 'COSTPLAN' } } );
	await bonsai.ops.run( 'cost.addCostItem', { options: { name: 'Works', identification: 'T' } } );
	await bonsai.ops.run( 'cost.addValue', { options: { type: 'SUM' } } );
	await bonsai.ops.run( 'cost.addCostItem', { options: { placement: 'child', name: 'Concrete', identification: 'T.1' } } );
	await bonsai.ops.run( 'cost.addQuantity', { options: { ifcClass: 'IfcQuantityVolume', value: 12.5 } } );
	await bonsai.ops.run( 'cost.addValue', { options: { type: 'FIXED', value: 0 } } );
	await bonsai.ops.run( 'cost.editValueFormula', { value: await valueOf(), formula: '100+20.5' } );
	await bonsai.ops.run( 'cost.assignProducts', { options: { guids: [ wallGuid( 'Wall 1' ), wallGuid( 'Wall 2' ) ] } } );
	await bonsai.ops.run( 'cost.unassignProducts', { options: { guids: [ wallGuid( 'Wall 2' ) ] } } );
	await bonsai.ops.run( 'cost.addCostItem', { options: { name: 'Kerbs', identification: 'T.2' } } );
	await bonsai.ops.run( 'cost.addQuantity', { options: { ifcClass: 'IfcQuantityLength', value: 40 } } );
	await bonsai.ops.run( 'cost.assignRate', { rate } );
	await bonsai.ops.run( 'cost.addCostItem', { options: { name: 'Temporary' } } );
	await bonsai.ops.run( 'cost.removeCostItem' );
	const budget = model.byType( 'IfcCostSchedule' ).find( ( s ) => s.Name === 'Budget' ).id();
	await bonsai.ops.run( 'cost.removeCostSchedule', { options: { schedule: budget } } );
	const edited = model.toString();
	assert.notEqual( edited, loaded );

	while ( bonsai.state.get().session.history.undo > 0 ) await bonsai.ops.history.undo();
	assert.equal( model.toString(), loaded );
	while ( bonsai.state.get().session.history.redo > 0 ) await bonsai.ops.history.redo();
	assert.equal( model.toString(), edited );

} );
