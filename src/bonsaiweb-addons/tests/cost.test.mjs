// This file was generated with the assistance of an AI coding tool.
//
// tool.Cost and the Cost.* operators against Bonsai's cost panel in Python
// (bim/module/cost/data.py on top of ifcopenshell.util.cost, and
// core/cost.py over ifcopenshell.api.cost). cost_5d.ifc and the expected
// values in cost_5d.json come from make_cost_fixture.py.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';

import * as ifcopenshell from 'ifcopenshell';
import cost from '../cost/index.js';
import { addonSession } from './session.mjs';
import { Cost } from '../cost/Cost.js';


const expected = JSON.parse( await readFile( new URL( 'cost_5d.json', import.meta.url ), 'utf8' ) );

async function open() {

	// The runtime the session uses: a second init would leave this file behind.
const runtime = await ( await import( '@aeco-dev/bonsaiweb' ) ).initIfcOpenShell();
	await runtime.loadPlugin( 'schema', 'ifc4' );
	const bytes = new Uint8Array( await readFile( new URL( 'cost_5d.ifc', import.meta.url ) ) );
	return ifcopenshell.open( bytes, 'cost_5d.ifc' );

}

const file = await open();
const bonsai = addonSession( [ cost ] );
const MODEL_ID = bonsai.tool.Models.add( { name: 'cost_5d.ifc', file } ).modelId;

function close( actual, wanted, label ) {

	if ( wanted === null ) assert.equal( actual, null, label );
	else assert.ok( Math.abs( actual - wanted ) < 1e-9, `${ label }: ${ actual } != ${ wanted }` );

}

// One row of tool.Cost against one item of cost_5d.json.
function checkItem( row, item, label ) {

	assert.equal( row.identification, item.identification ?? '', label );
	close( row.quantity, item.quantity, `${ label } quantity` );
	assert.equal( row.unitSymbol, item.unitSymbol, `${ label } unit` );
	close( row.appliedValue, item.appliedValue, `${ label } applied value` );
	close( row.unitBasis, item.unitBasis, `${ label } unit basis` );
	close( row.totalCost, item.totalCost, `${ label } total` );
	assert.equal( row.rateItem?.id ?? null, item.rateItem, `${ label } rate` );
	assert.deepEqual(
		row.values.map( ( value ) => [ value.category, value.formula ] ),
		item.values.map( ( value ) => [ value.category, value.formula ] ),
		`${ label } formulas`,
	);
	row.values.forEach( ( value, i ) => close( value.applied, item.values[ i ].applied, `${ label } value ${ i }` ) );

}

test( 'schedules lists every cost schedule with the project currency', () => {

	assert.deepEqual(
		Cost.schedules( bonsai.tool.Models.list() ).map( ( s ) => [ s.modelId, s.id, s.name, s.predefinedType, s.itemCount, s.currency ] ),
		expected.schedules.map( ( s ) => [ MODEL_ID, s.id, s.name, s.predefinedType, s.items.length, expected.currency ] ),
	);

} );

test( 'itemRows prices every cost item as Bonsai does', () => {

	for ( const schedule of expected.schedules ) {

		const rows = Cost.itemRows( file, bonsai.tool.Ifc.byId( MODEL_ID, schedule.id, 'IfcCostSchedule' ) );
		assert.deepEqual( rows.map( ( row ) => row.id ), schedule.items.map( ( item ) => item.id ) );

		const parents = new Map();
		for ( const item of schedule.items ) for ( const child of item.nested ) parents.set( child, item.id );

		for ( const [ index, row ] of rows.entries() ) {

			const item = schedule.items[ index ];
			const label = `${ schedule.name } ${ item.identification } ${ item.name }`;
			checkItem( row, item, label );
			assert.equal( row.parentId, parents.get( item.id ) ?? 0, `${ label } parent` );
			assert.equal( row.hasChildren, item.nested.length > 0, `${ label } children` );
			assert.equal( row.productCount, item.products.length, `${ label } products` );

		}

	}

} );

test( 'itemProducts returns assigned elements, deep on request', () => {

	for ( const schedule of expected.schedules ) {

		for ( const item of schedule.items ) {

			const entity = bonsai.tool.Ifc.byId( MODEL_ID, item.id, 'IfcCostItem' );
			assert.deepEqual( Cost.itemProducts( entity ).sort(), item.products );
			assert.deepEqual( Cost.itemProducts( entity, { deep: true } ).sort(), item.deepProducts );

		}

	}

} );

test( 'productItems matches util.cost.get_cost_items_for_product', () => {

	const bill = expected.schedules.find( ( s ) => s.name === 'Bill' );
	for ( const [ guid, ids ] of Object.entries( expected.products ) ) {

		const items = Cost.productItems( file, bonsai.tool.Ifc.byGuid( MODEL_ID, guid ) );
		assert.deepEqual( items.map( ( item ) => item.id ).sort( ( a, b ) => a - b ), ids );
		for ( const item of items ) {

			assert.equal( item.scheduleId, bill.id );
			close( item.totalCost, bill.items.find( ( row ) => row.id === item.id ).totalCost, `${ item.name } total` );

		}

	}

} );

test( 'parseFormula follows Bonsai\'s formula grammar', () => {

	assert.deepEqual( Cost.parseFormula( '100' ), { AppliedValue: 100 } );
	assert.deepEqual( Cost.parseFormula( 'SUM()' ), { Category: '*', AppliedValue: null } );
	assert.deepEqual( Cost.parseFormula( 'Labour()+(Material()*1.2)' ), {
		ArithmeticOperator: 'ADD',
		Components: [
			{ Category: 'Labour', AppliedValue: null },
			{ Components: [ { Category: 'Material', AppliedValue: null }, { AppliedValue: 1.2 } ], ArithmeticOperator: 'MULTIPLY' },
		],
	} );
	// Several operators in one formula keep the last one, as in Python.
	assert.equal( Cost.parseFormula( '1+2*3' ).ArithmeticOperator, 'MULTIPLY' );
	assert.throws( () => Cost.parseFormula( 'Labour(' ), /not closed/ );
	assert.throws( () => Cost.parseFormula( '3 4' ) );
	assert.throws( () => Cost.parseFormula( 'abc' ), /needs brackets/ );

} );

test( 'authoring through the Cost operators ends where ifcopenshell.api does in Python', async () => {

	const model = await open();
	const AUTHOR_ID = bonsai.tool.Models.add( { name: 'authoring.ifc', file: model } ).modelId;
	const revisions = () => bonsai.state.get().session.models.find( ( entry ) => entry.modelId === AUTHOR_ID ).revision;
	const before = revisions();
	const wallGuid = ( name ) => model.byType( 'IfcWall' ).find( ( wall ) => wall.Name === name ).GlobalId;
	const rate = model.byType( 'IfcCostItem' ).find( ( item ) => item.Name === 'Kerb per 2 m' ).id();
	const valueOf = async () => ( await bonsai.ops.run( 'cost.itemDetails' ) ).values[ 0 ].id;

	try {

		bonsai.plugins.setSession( 'cost', { model: AUTHOR_ID, schedule: 0, item: 0 } );
		await bonsai.ops.run( 'cost.addCostSchedule', { options: { name: 'Tender', predefinedType: 'COSTPLAN' } } );
		const tender = bonsai.plugins.session( 'cost' ).schedule;
		await bonsai.ops.run( 'cost.editCostSchedule', { attributes: { Name: 'Tender pricing' } } );
		await bonsai.ops.run( 'cost.addCostItem', { options: { name: 'Works', identification: 'T' } } );
		const works = bonsai.plugins.session( 'cost' ).item;
		await bonsai.ops.run( 'cost.addValue', { options: { type: 'SUM' } } );

		await bonsai.ops.run( 'cost.addCostItem', { options: { placement: 'child', name: 'Concrete', identification: 'T.1' } } );
		await bonsai.ops.run( 'cost.addQuantity', { options: { ifcClass: 'IfcQuantityVolume', value: 12.5 } } );
		await bonsai.ops.run( 'cost.addValue', { options: { type: 'FIXED', value: 0 } } );
		await bonsai.ops.run( 'cost.editValueFormula', { value: await valueOf(), formula: '100+20.5' } );
		assert.equal( await bonsai.ops.run( 'cost.assignProducts', { options: { guids: [ wallGuid( 'Wall 1' ), wallGuid( 'Wall 2' ) ] } } ), 2 );
		await bonsai.ops.run( 'cost.unassignProducts', { options: { guids: [ wallGuid( 'Wall 2' ) ] } } );

		await bonsai.ops.run( 'cost.addCostItem', { options: { name: 'Kerbs', identification: 'T.2' } } );
		await bonsai.ops.run( 'cost.addQuantity', { options: { ifcClass: 'IfcQuantityLength', value: 40 } } );
		await bonsai.ops.run( 'cost.assignRate', { rate } );

		await bonsai.ops.run( 'cost.addCostItem', { options: { name: 'Doors', identification: 'T.3' } } );
		const doors = bonsai.plugins.session( 'cost' ).item;
		await bonsai.ops.run( 'cost.addQuantity', { options: { ifcClass: 'IfcQuantityCount', value: 3 } } );
		await bonsai.ops.run( 'cost.addValue', { options: { type: 'FIXED', value: 450 } } );
		await bonsai.ops.run( 'cost.editValueFormula', { value: await valueOf(), formula: 'Material(300)+Labour(150)' } );

		await bonsai.ops.run( 'cost.addCostItem', { options: { name: 'Temporary' } } );
		await bonsai.ops.run( 'cost.removeCostItem' );
		assert.equal( bonsai.plugins.session( 'cost' ).item, works, 'removing the active item activates its parent' );
		bonsai.ops.run( 'cost.activate', { options: { item: doors } } );
		const area = ( await bonsai.ops.run( 'cost.addQuantity', { options: { ifcClass: 'IfcQuantityArea', value: 2 } } ) );
		await bonsai.ops.run( 'cost.removeQuantity', { quantity: area } );
		const extras = ( await bonsai.ops.run( 'cost.addValue', { options: { type: 'CATEGORY', category: 'Extras' } } ) );
		await bonsai.ops.run( 'cost.removeValue', { value: extras } );
		const budget = model.byType( 'IfcCostSchedule' ).find( ( s ) => s.Name === 'Budget' ).id();
		await bonsai.ops.run( 'cost.removeCostSchedule', { options: { schedule: budget } } );
		assert.equal( bonsai.plugins.session( 'cost' ).schedule, tender, 'removing another schedule keeps the active one' );

		const want = expected.authoring;
		assert.deepEqual( model.byType( 'IfcCostSchedule' ).map( ( s ) => s.Name ).sort(), want.schedules );
		const rows = ( await bonsai.ops.run( 'cost.items' ) );
		assert.deepEqual( rows.map( ( row ) => row.name ), want.items.map( ( item ) => item.name ) );
		for ( const [ index, row ] of rows.entries() ) {

			const item = want.items[ index ];
			checkItem( row, item, item.name );
			const names = Cost.itemProducts( bonsai.tool.Ifc.byId( AUTHOR_ID, row.id, 'IfcCostItem' ) ).map( ( guid ) => bonsai.tool.Ifc.byGuid( AUTHOR_ID, guid ).Name ).sort();
			assert.deepEqual( names, item.productNames, `${ item.name } elements` );

		}

		assert.ok( revisions() > before, 'each change counts as an edit of the model, which panels watch' );
		await assert.rejects( bonsai.ops.run( 'cost.editValueFormula', { value: await valueOf(), formula: 'Labour(' } ), { message: /not closed/ } );
		await bonsai.ops.run( 'cost.checkFormula', { formula: 'Labour()+Material()*1.2' } );
		await assert.rejects( bonsai.ops.run( 'cost.checkFormula', { formula: 'Labour(' } ), { code: 'INVALID_ARGUMENT', message: /not closed/ } );
		await assert.rejects( bonsai.ops.run( 'cost.addValue', { options: { type: 'CATEGORY' } } ), 'a category value needs a category' );
		await assert.rejects( bonsai.ops.run( 'cost.assignRate', { rate: doors } ) );

	} finally {

		bonsai.state.setSession( { plugins: { ...bonsai.state.get().session.plugins, cost: {} } } );

	}

} );

test( 'activate and addItem placement change the working state', () => {

	const requested = [];
	const off_onRequest = bonsai.events.on( 'panelRequested', ( request ) => requested.push( request ) );

	try {

		const bill = expected.schedules.find( ( s ) => s.name === 'Bill' );
		const substructure = bill.items.find( ( item ) => item.name === 'Substructure' ).id;
		bonsai.ops.run( 'cost.activate', { options: { model: MODEL_ID, schedule: bill.id, item: substructure, show: true } } );
		assert.deepEqual( bonsai.plugins.session( 'cost' ), { model: MODEL_ID, schedule: bill.id, item: substructure } );
		// show: true asks the shell, if there is one, to show the panel.
		assert.deepEqual( requested.at( - 1 ), { panel: 'cost-panel' } );

		const parentOf = ( id ) => bonsai.tool.Ifc.byId( MODEL_ID, id, 'IfcCostItem' ).Nests[ 0 ].RelatingObject.id();
		bonsai.ops.run( 'cost.addCostItem', { options: { placement: 'child' } } );
		assert.equal( parentOf( bonsai.plugins.session( 'cost' ).item ), substructure );
		bonsai.ops.run( 'cost.addCostItem', { options: { placement: 'sibling' } } );
		assert.equal( parentOf( bonsai.plugins.session( 'cost' ).item ), substructure );


	} finally {

		off_onRequest();
		bonsai.state.setSession( { plugins: { ...bonsai.state.get().session.plugins, cost: {} } } );

	}

} );
