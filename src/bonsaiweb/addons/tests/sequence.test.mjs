// This file was generated with the assistance of an AI coding tool.
//
// tool.Sequence and the Sequence.* operators against ifcopenshell in
// Python. sequence_4d.ifc and the expected values in sequence_4d.json come
// from make_sequence_fixture.py.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';

import * as ifcopenshell from 'ifcopenshell';
import planning from '../planning/index.js';
import { addonSession } from './session.mjs';
import { Sequence } from '../planning/Sequence.js';

const MODEL_ID = 7;

const expected = JSON.parse( await readFile( new URL( 'sequence_4d.json', import.meta.url ), 'utf8' ) );

async function open() {

	// The runtime the session uses: a second init would leave this file behind.
const runtime = await ( await import( '../../src/runtime.js' ) ).initIfcOpenShell();
	await runtime.loadPlugin( 'schema', 'ifc4' );
	const bytes = new Uint8Array( await readFile( new URL( 'sequence_4d.ifc', import.meta.url ) ) );
	return ifcopenshell.open( bytes, 'sequence_4d.ifc' );

}

const file = await open();
const bonsai = addonSession( [ planning ] );
bonsai.models.set( MODEL_ID, { name: 'sequence_4d.ifc', file } );

const schedule = ( id ) => bonsai.ifc.byId( MODEL_ID, id, 'IfcWorkSchedule' );
const task = ( id ) => bonsai.ifc.byId( MODEL_ID, id, 'IfcTask' );

test( 'schedules lists every work schedule with its task count', () => {

	assert.deepEqual(
		Sequence.schedules( bonsai.models.list() ).map( ( s ) => [ s.modelId, s.id, s.name, s.taskCount ] ),
		expected.schedules.map( ( s ) => [ MODEL_ID, s.id, s.name, s.tasks.length ] ),
	);

} );

test( 'taskRows walks the tree in util.sequence order with derived dates', () => {

	for ( const want of expected.schedules ) {

		const rows = Sequence.taskRows( schedule( want.id ) );
		assert.deepEqual( rows.map( ( row ) => row.id ), want.tasks.map( ( t ) => t.id ) );

		const parents = new Map();
		for ( const t of want.tasks ) for ( const child of t.nested ) parents.set( child, t.id );

		for ( const [ index, row ] of rows.entries() ) {

			const t = want.tasks[ index ];
			assert.equal( row.name, t.name );
			assert.equal( row.identification, t.identification );
			assert.equal( row.start, t.start, `${ t.name } start` );
			assert.equal( row.finish, t.finish, `${ t.name } finish` );
			assert.equal( row.hasChildren, t.nested.length > 0 );
			assert.equal( row.parentId, parents.get( t.id ) ?? 0 );
			assert.equal( row.outputCount, t.outputs.length );
			assert.equal( row.inputCount, t.inputs.length );

		}

	}

} );

test( 'task rows carry milestone, critical, derived and readable duration', () => {

	const rows = Sequence.taskRows( schedule( expected.schedules[ 0 ].id ) );
	const byName = Object.fromEntries( rows.map( ( row ) => [ row.name, row ] ) );

	assert.equal( byName.Handover.isMilestone, true );
	assert.equal( byName.Excavation.isCritical, true );
	assert.equal( byName.Walls.isCritical, false );
	assert.equal( byName.Shell.derived, true );
	assert.equal( byName.Walls.derived, false );
	assert.equal( byName.Excavation.duration, '5D' );
	assert.equal( byName.Roof.duration, '2W' );
	assert.equal( byName.Snagging.start, null );
	assert.equal( byName.Construction.depth, 0 );
	assert.equal( byName.Excavation.depth, 2 );

} );

test( 'taskProducts returns outputs and inputs, recursively on request', () => {

	for ( const t of expected.schedules[ 0 ].tasks ) {

		const own = Sequence.taskProducts( task( t.id ) );
		assert.deepEqual( own.outputs.sort(), t.outputs );
		assert.deepEqual( own.inputs.sort(), t.inputs );
		assert.deepEqual( Sequence.taskProducts( task( t.id ), { recursive: true } ).outputs.sort(), t.deepOutputs );

	}

} );

test( 'productTasks matches util.sequence.get_tasks_for_product', () => {

	for ( const [ guid, want ] of Object.entries( expected.products ) ) {

		const got = Sequence.productTasks( bonsai.ifc.byGuid( MODEL_ID, guid ) );
		assert.deepEqual( got.inputs.map( ( t ) => t.id ).sort( ( a, b ) => a - b ), want.inputs );
		assert.deepEqual( got.outputs.map( ( t ) => t.id ).sort( ( a, b ) => a - b ), want.outputs );
		for ( const t of [ ...got.inputs, ...got.outputs ] ) {

			assert.equal( t.schedule, 'Construction' );
			assert.equal( t.scheduleId, expected.schedules[ 0 ].id );

		}

	}

} );

test( 'tool.Ifc lookups return null for unknown models, ids, classes and GlobalIds', () => {

	assert.equal( bonsai.ifc.byId( 99, 1 ), null );
	assert.equal( bonsai.ifc.byId( MODEL_ID, 999999 ), null );
	assert.equal( bonsai.ifc.byId( MODEL_ID, expected.schedules[ 0 ].id, 'IfcTask' ), null );
	assert.equal( bonsai.ifc.byGuid( MODEL_ID, 'not-a-guid' ), null );

} );

test( 'authoring through the Sequence operators ends where ifcopenshell.api does in Python', async () => {

	const AUTHOR_ID = 8;
	const model = await open();
	bonsai.models.set( AUTHOR_ID, { name: 'authoring.ifc', file: model } );
	const changes = [];
	const onChange = ( change ) => changes.push( change );
	const off_onChange = bonsai.on( 'scheduleChanged', onChange );
	const taskNamed = ( name ) => model.byType( 'IfcTask' ).find( ( t ) => t.Name === name ).id();
	const wallGuid = ( name ) => model.byType( 'IfcWall' ).find( ( wall ) => wall.Name === name ).GlobalId;
	const finished = ( result ) => assert.equal( result?.status, 'FINISHED', result?.message );

	try {

		Object.assign( bonsai.plugins.runtime( 'sequence' ), { model: AUTHOR_ID, schedule: 0, task: 0 } );
		finished( bonsai.run( 'sequence.addWorkSchedule', { options: { name: 'Fit-out 2', predefinedType: 'PLANNED' } } ) );
		const plan = bonsai.plugins.runtime( 'sequence' ).schedule;
		finished( bonsai.run( 'sequence.editWorkSchedule', { attributes: { Name: 'Interiors' } } ) );
		finished( bonsai.run( 'sequence.addTask', { options: { name: 'Partitions', identification: 'F' } } ) );
		const partitions = bonsai.plugins.runtime( 'sequence' ).task;
		finished( bonsai.run( 'sequence.addTask', { options: { parent: partitions, name: 'Studs', identification: 'F.1' } } ) );
		const studs = bonsai.plugins.runtime( 'sequence' ).task;
		finished( bonsai.run( 'sequence.addTask', { options: { parent: partitions, name: 'Boards', identification: 'F.2' } } ) );
		const boards = bonsai.plugins.runtime( 'sequence' ).task;

		bonsai.plugins.runtime( 'sequence' ).task = studs;
		finished( bonsai.run( 'sequence.editTask', { attributes: { Status: 'STARTED', PredefinedType: 'CONSTRUCTION' } } ) );
		finished( bonsai.run( 'sequence.editTaskTime', { attributes: { ScheduleStart: '2024-04-01T09:00:00', ScheduleDuration: 'P3D' } } ) );
		finished( bonsai.run( 'sequence.editTaskTime', { attributes: { ScheduleStart: '2024-04-08T09:00:00', ScheduleFinish: '2024-04-10T17:00:00' }, options: { task: boards } } ) );
		finished( bonsai.run( 'sequence.assignPredecessor', { predecessor: studs, options: { task: boards } } ) );
		finished( bonsai.run( 'sequence.editTaskTime', { attributes: { ScheduleDuration: 'P5D' } } ) );
		assert.equal( ( await bonsai.run( 'sequence.assignProducts', { options: { guids: [ wallGuid( 'Wall 4' ), wallGuid( 'Wall 3' ) ] } } ) ).result, 2 );
		finished( await bonsai.run( 'sequence.unassignProducts', { options: { guids: [ wallGuid( 'Wall 3' ) ] } } ) );
		finished( await bonsai.run( 'sequence.assignProducts', { options: { kind: 'inputs', guids: [ wallGuid( 'Wall 1' ) ], task: boards } } ) );

		finished( bonsai.run( 'sequence.addTask', { options: { parent: partitions, name: 'Temporary' } } ) );
		finished( bonsai.run( 'sequence.removeTask' ) );
		assert.equal( bonsai.plugins.runtime( 'sequence' ).task, partitions, 'removing the active task activates its parent' );
		finished( bonsai.run( 'sequence.editTask', { attributes: { IsMilestone: false }, options: { task: taskNamed( 'Handover' ) } } ) );
		const fitOut = model.byType( 'IfcWorkSchedule' ).find( ( s ) => s.Name === 'Fit-out' ).id();
		finished( bonsai.run( 'sequence.removeWorkSchedule', { options: { schedule: fitOut } } ) );
		assert.equal( bonsai.plugins.runtime( 'sequence' ).schedule, plan, 'removing another schedule keeps the active one' );

		const want = expected.authoring;
		assert.deepEqual( model.byType( 'IfcWorkSchedule' ).map( ( s ) => s.Name ).sort(), want.schedules );
		const rows = bonsai.run( 'sequence.tasks' ).result;
		assert.deepEqual( rows.map( ( row ) => row.name ), want.tasks.map( ( t ) => t.name ) );
		for ( const t of want.tasks ) {

			const details = bonsai.run( 'sequence.taskDetails', { options: { task: taskNamed( t.name ) } } ).result;
			assert.equal( details.identification, t.identification ?? '', t.name );
			assert.equal( details.status, t.status ?? '', `${ t.name } status` );
			assert.equal( details.predefinedType, t.predefinedType ?? '', `${ t.name } type` );
			assert.equal( details.time?.scheduleStart ?? null, t.start, `${ t.name } start` );
			assert.equal( details.time?.scheduleFinish ?? null, t.finish, `${ t.name } finish` );
			assert.equal( details.time?.scheduleDuration ?? null, t.duration, `${ t.name } duration` );
			assert.deepEqual( details.predecessors.map( ( link ) => link.name ), t.predecessors, `${ t.name } predecessors` );
			assert.deepEqual( details.outputs.map( ( product ) => product.name ).sort(), t.outputs, `${ t.name } outputs` );
			assert.deepEqual( details.inputs.map( ( product ) => product.name ).sort(), t.inputs, `${ t.name } inputs` );

		}

		assert.equal( bonsai.run( 'sequence.taskDetails', { options: { task: taskNamed( 'Handover' ) } } ).result.isMilestone, want.handoverIsMilestone );
		assert.ok( changes.length > 0 && changes.every( ( change ) => change.module === 'sequence' && change.modelId === AUTHOR_ID ) );

		const self = bonsai.run( 'sequence.assignPredecessor', { predecessor: studs, options: { task: studs } } );
		assert.equal( self.status, 'CANCELLED' );
		assert.match( self.message, /cannot precede itself/ );
		assert.equal( bonsai.run( 'sequence.editTask', { attributes: { Name: 'x' }, options: { task: plan } } ).status, 'CANCELLED', 'a schedule is not a task' );

	} finally {

		off_onChange();
		for ( const key of Object.keys( bonsai.plugins.runtime( 'sequence' ) ) ) delete bonsai.plugins.runtime( 'sequence' )[ key ];

	}

} );

test( 'activate and addTask placement go through events', () => {

	const activated = [];
	const onActivated = ( change ) => activated.push( change );
	const off_onActivated = bonsai.on( 'scheduleActivated', onActivated );

	try {

		const construction = expected.schedules[ 0 ];
		const shell = construction.tasks.find( ( t ) => t.name === 'Shell' ).id;
		Object.assign( bonsai.plugins.runtime( 'sequence' ), {} );
		bonsai.run( 'sequence.activate', { options: { model: MODEL_ID, schedule: construction.id, task: shell, show: true } } );
		assert.deepEqual( bonsai.plugins.runtime( 'sequence' ), { model: MODEL_ID, schedule: construction.id, task: shell } );
		// show: true asks the panel, if there is one, to show itself.
		assert.deepEqual( activated.at( - 1 ), { module: 'sequence', show: true } );

		const parentOf = ( id ) => bonsai.ifc.byId( MODEL_ID, id, 'IfcTask' ).Nests[ 0 ].RelatingObject.id();
		bonsai.run( 'sequence.addTask', { options: { placement: 'child', name: 'Child of shell' } } );
		assert.equal( parentOf( bonsai.plugins.runtime( 'sequence' ).task ), shell );
		bonsai.run( 'sequence.addTask', { options: { placement: 'sibling', name: 'Next to the child' } } );
		assert.equal( parentOf( bonsai.plugins.runtime( 'sequence' ).task ), shell );
		bonsai.run( 'sequence.activate', { options: { task: construction.roots[ 0 ] } } );
		bonsai.run( 'sequence.addTask', { options: { name: 'Second root' } } );
		assert.ok( bonsai.ifc.byId( MODEL_ID, bonsai.plugins.runtime( 'sequence' ).task, 'IfcTask' ).HasAssignments.some( ( rel ) => rel.isA( 'IfcRelAssignsToControl' ) ), 'a sibling of a root task is a root task' );


	} finally {

		off_onActivated();
		for ( const key of Object.keys( bonsai.plugins.runtime( 'sequence' ) ) ) delete bonsai.plugins.runtime( 'sequence' )[ key ];

	}

} );

test( 'taskColumns reads IfcTask / IfcTaskTime attributes from the schema, not a fixed list', () => {

	const columns = Sequence.taskColumns( schedule( expected.schedules[ 0 ].id ) );
	const task = Object.fromEntries( columns.task.map( ( column ) => [ column.name, column ] ) );
	const time = Object.fromEntries( columns.taskTime.map( ( column ) => [ column.name, column ] ) );
	assert.equal( task.Name.primitive, 'string' );
	assert.equal( task.Priority.primitive, 'integer' );
	assert.equal( task.IsMilestone.primitive, 'boolean' );
	assert.equal( task.PredefinedType.primitive, 'enum' );
	assert.ok( task.PredefinedType.enumItems.includes( 'CONSTRUCTION' ) );
	assert.equal( time.ScheduleStart.primitive, 'string' );
	assert.equal( time.Completion.primitive, 'float' );
	assert.equal( time.IsCritical.primitive, 'boolean' );
	// Entity references and aggregates cannot be sheet columns.
	assert.equal( task.OwnerHistory, undefined );
	assert.equal( task.TaskTime, undefined );
	assert.equal( task.GlobalId.primitive, 'string' );

	const rows = Sequence.taskRows( schedule( expected.schedules[ 0 ].id ) );
	const walls = rows.find( ( row ) => row.name === 'Walls' );
	assert.equal( walls.taskAttrs.Name, 'Walls' );
	assert.equal( typeof walls.timeAttrs.ScheduleStart, 'string' );

} );

test( 'sequence links carry type and lag, and can be created and edited through the operators', async () => {

	const LINK_ID = 9;
	const model = await open();
	bonsai.models.set( LINK_ID, { name: 'links.ifc', file: model } );
	const finished = ( result ) => assert.equal( result?.status, 'FINISHED', result?.message );

	try {

		Object.assign( bonsai.plugins.runtime( 'sequence' ), { model: LINK_ID, schedule: 0, task: 0 } );
		finished( bonsai.run( 'sequence.addWorkSchedule', { options: { name: 'Links', predefinedType: 'PLANNED' } } ) );
		finished( bonsai.run( 'sequence.addTask', { options: { name: 'First' } } ) );
		const first = bonsai.plugins.runtime( 'sequence' ).task;
		finished( bonsai.run( 'sequence.editTaskTime', { attributes: { ScheduleStart: '2024-01-01T09:00:00', ScheduleDuration: 'P5D' }, options: { task: first } } ) );
		finished( bonsai.run( 'sequence.addTask', { options: { name: 'Second' } } ) );
		const second = bonsai.plugins.runtime( 'sequence' ).task;
		finished( bonsai.run( 'sequence.editTaskTime', { attributes: { ScheduleStart: '2024-01-08T09:00:00', ScheduleDuration: 'P5D' }, options: { task: second } } ) );

		finished( bonsai.run( 'sequence.assignPredecessor', { predecessor: first, options: { task: second, sequenceType: 'FINISH_START', lagDays: 2 } } ) );
		let rows = bonsai.run( 'sequence.tasks' ).result;
		let link = rows.find( ( row ) => row.id === second ).predecessors[ 0 ];
		assert.equal( link.id, first );
		assert.equal( link.sequenceType, 'FINISH_START' );
		assert.equal( link.lagDays, 2 );

		finished( bonsai.run( 'sequence.editPredecessor', { predecessor: first, options: { task: second, fromType: 'FINISH_START', sequenceType: 'START_START', lagDays: - 1 } } ) );
		rows = bonsai.run( 'sequence.tasks' ).result;
		link = rows.find( ( row ) => row.id === second ).predecessors[ 0 ];
		assert.equal( link.sequenceType, 'START_START' );
		assert.equal( link.lagDays, - 1 );

		finished( bonsai.run( 'sequence.editPredecessor', { predecessor: first, options: { task: second, sequenceType: 'START_START', lagDays: null } } ) );
		rows = bonsai.run( 'sequence.tasks' ).result;
		assert.equal( rows.find( ( row ) => row.id === second ).predecessors[ 0 ].lagDays, null );

		finished( bonsai.run( 'sequence.unassignPredecessor', { predecessor: first, options: { task: second } } ) );
		assert.equal( bonsai.run( 'sequence.tasks' ).result.find( ( row ) => row.id === second ).predecessors.length, 0 );

	} finally {

		for ( const key of Object.keys( bonsai.plugins.runtime( 'sequence' ) ) ) delete bonsai.plugins.runtime( 'sequence' )[ key ];
		bonsai.models.records.splice( bonsai.models.records.findIndex( ( entry ) => entry.sourceId === LINK_ID ), 1 );

	}

} );
