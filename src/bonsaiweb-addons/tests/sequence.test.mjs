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
import sequence from '../sequence/index.js';
import { addonSession } from './session.mjs';
import { Sequence } from '../sequence/Sequence.js';


const expected = JSON.parse( await readFile( new URL( 'sequence_4d.json', import.meta.url ), 'utf8' ) );

async function open() {

	// The runtime the session uses: a second init would leave this file behind.
const runtime = await ( await import( '@aeco-dev/bonsaiweb' ) ).initIfcOpenShell();
	await runtime.loadPlugin( 'schema', 'ifc4' );
	const bytes = new Uint8Array( await readFile( new URL( 'sequence_4d.ifc', import.meta.url ) ) );
	return ifcopenshell.open( bytes, 'sequence_4d.ifc' );

}

const file = await open();
const bonsai = addonSession( [ sequence ] );
const MODEL_ID = bonsai.tool.Models.add( { name: 'sequence_4d.ifc', file } ).modelId;

const schedule = ( id ) => bonsai.tool.Ifc.byId( MODEL_ID, id, 'IfcWorkSchedule' );
const task = ( id ) => bonsai.tool.Ifc.byId( MODEL_ID, id, 'IfcTask' );

test( 'schedules lists every work schedule with its task count', () => {

	assert.deepEqual(
		Sequence.schedules( bonsai.tool.Models.list() ).map( ( s ) => [ s.modelId, s.id, s.name, s.taskCount ] ),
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

		const got = Sequence.productTasks( bonsai.tool.Ifc.byGuid( MODEL_ID, guid ) );
		assert.deepEqual( got.inputs.map( ( t ) => t.id ).sort( ( a, b ) => a - b ), want.inputs );
		assert.deepEqual( got.outputs.map( ( t ) => t.id ).sort( ( a, b ) => a - b ), want.outputs );
		for ( const t of [ ...got.inputs, ...got.outputs ] ) {

			assert.equal( t.schedule, 'Construction' );
			assert.equal( t.scheduleId, expected.schedules[ 0 ].id );

		}

	}

} );

test( 'tool.Ifc lookups return null for unknown models, ids, classes and GlobalIds', () => {

	assert.equal( bonsai.tool.Ifc.byId( 99, 1 ), null );
	assert.equal( bonsai.tool.Ifc.byId( MODEL_ID, 999999 ), null );
	assert.equal( bonsai.tool.Ifc.byId( MODEL_ID, expected.schedules[ 0 ].id, 'IfcTask' ), null );
	assert.equal( bonsai.tool.Ifc.byGuid( MODEL_ID, 'not-a-guid' ), null );

} );

test( 'authoring through the Sequence operators ends where ifcopenshell.api does in Python', async () => {

	const model = await open();
	const AUTHOR_ID = bonsai.tool.Models.add( { name: 'authoring.ifc', file: model } ).modelId;
	const revisions = () => bonsai.state.get().session.models.find( ( entry ) => entry.modelId === AUTHOR_ID ).revision;
	const before = revisions();
	const taskNamed = ( name ) => model.byType( 'IfcTask' ).find( ( t ) => t.Name === name ).id();
	const wallGuid = ( name ) => model.byType( 'IfcWall' ).find( ( wall ) => wall.Name === name ).GlobalId;

	try {

		bonsai.plugins.setSession( 'sequence', { model: AUTHOR_ID, schedule: 0, task: 0 } );
		await bonsai.ops.run( 'sequence.addWorkSchedule', { options: { name: 'Fit-out 2', predefinedType: 'PLANNED' } } );
		const plan = bonsai.plugins.session( 'sequence' ).schedule;
		await bonsai.ops.run( 'sequence.editWorkSchedule', { attributes: { Name: 'Interiors' } } );
		await bonsai.ops.run( 'sequence.addTask', { options: { name: 'Partitions', identification: 'F' } } );
		const partitions = bonsai.plugins.session( 'sequence' ).task;
		await bonsai.ops.run( 'sequence.addTask', { options: { parent: partitions, name: 'Studs', identification: 'F.1' } } );
		const studs = bonsai.plugins.session( 'sequence' ).task;
		await bonsai.ops.run( 'sequence.addTask', { options: { parent: partitions, name: 'Boards', identification: 'F.2' } } );
		const boards = bonsai.plugins.session( 'sequence' ).task;

		bonsai.plugins.setSession( 'sequence', { task: studs } );
		await bonsai.ops.run( 'sequence.editTask', { attributes: { Status: 'STARTED', PredefinedType: 'CONSTRUCTION' } } );
		await bonsai.ops.run( 'sequence.editTaskTime', { attributes: { ScheduleStart: '2024-04-01T09:00:00', ScheduleDuration: 'P3D' } } );
		await bonsai.ops.run( 'sequence.editTaskTime', { attributes: { ScheduleStart: '2024-04-08T09:00:00', ScheduleFinish: '2024-04-10T17:00:00' }, options: { task: boards } } );
		await bonsai.ops.run( 'sequence.assignPredecessor', { predecessor: studs, options: { task: boards } } );
		await bonsai.ops.run( 'sequence.editTaskTime', { attributes: { ScheduleDuration: 'P5D' } } );
		assert.equal( await bonsai.ops.run( 'sequence.assignProducts', { options: { guids: [ wallGuid( 'Wall 4' ), wallGuid( 'Wall 3' ) ] } } ), 2 );
		await bonsai.ops.run( 'sequence.unassignProducts', { options: { guids: [ wallGuid( 'Wall 3' ) ] } } );
		await bonsai.ops.run( 'sequence.assignProducts', { options: { kind: 'inputs', guids: [ wallGuid( 'Wall 1' ) ], task: boards } } );

		await bonsai.ops.run( 'sequence.addTask', { options: { parent: partitions, name: 'Temporary' } } );
		await bonsai.ops.run( 'sequence.removeTask' );
		assert.equal( bonsai.plugins.session( 'sequence' ).task, partitions, 'removing the active task activates its parent' );
		await bonsai.ops.run( 'sequence.editTask', { attributes: { IsMilestone: false }, options: { task: taskNamed( 'Handover' ) } } );
		const fitOut = model.byType( 'IfcWorkSchedule' ).find( ( s ) => s.Name === 'Fit-out' ).id();
		await bonsai.ops.run( 'sequence.removeWorkSchedule', { options: { schedule: fitOut } } );
		assert.equal( bonsai.plugins.session( 'sequence' ).schedule, plan, 'removing another schedule keeps the active one' );

		const want = expected.authoring;
		assert.deepEqual( model.byType( 'IfcWorkSchedule' ).map( ( s ) => s.Name ).sort(), want.schedules );
		const rows = ( await bonsai.ops.run( 'sequence.tasks' ) );
		assert.deepEqual( rows.map( ( row ) => row.name ), want.tasks.map( ( t ) => t.name ) );
		for ( const t of want.tasks ) {

			const details = ( await bonsai.ops.run( 'sequence.taskDetails', { options: { task: taskNamed( t.name ) } } ) );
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

		assert.equal( ( await bonsai.ops.run( 'sequence.taskDetails', { options: { task: taskNamed( 'Handover' ) } } ) ).isMilestone, want.handoverIsMilestone );
		assert.ok( revisions() > before, 'each change counts as an edit of the model, which panels watch' );

		await assert.rejects( bonsai.ops.run( 'sequence.assignPredecessor', { predecessor: studs, options: { task: studs } } ), { message: /cannot precede itself/ } );
		await assert.rejects( bonsai.ops.run( 'sequence.editTask', { attributes: { Name: 'x' }, options: { task: plan } } ), 'a schedule is not a task' );

	} finally {

		bonsai.state.setSession( { plugins: { ...bonsai.state.get().session.plugins, sequence: {} } } );

	}

} );

test( 'activate and addTask placement change the working state', () => {

	const requested = [];
	const off_onRequest = bonsai.events.on( 'panelRequested', ( request ) => requested.push( request ) );

	try {

		const construction = expected.schedules[ 0 ];
		const shell = construction.tasks.find( ( t ) => t.name === 'Shell' ).id;
		bonsai.ops.run( 'sequence.activate', { options: { model: MODEL_ID, schedule: construction.id, task: shell, show: true } } );
		assert.deepEqual( bonsai.plugins.session( 'sequence' ), { model: MODEL_ID, schedule: construction.id, task: shell } );
		// show: true asks the shell, if there is one, to show the panel.
		assert.deepEqual( requested.at( - 1 ), { panel: 'sequence-panel' } );

		const parentOf = ( id ) => bonsai.tool.Ifc.byId( MODEL_ID, id, 'IfcTask' ).Nests[ 0 ].RelatingObject.id();
		bonsai.ops.run( 'sequence.addTask', { options: { placement: 'child', name: 'Child of shell' } } );
		assert.equal( parentOf( bonsai.plugins.session( 'sequence' ).task ), shell );
		bonsai.ops.run( 'sequence.addTask', { options: { placement: 'sibling', name: 'Next to the child' } } );
		assert.equal( parentOf( bonsai.plugins.session( 'sequence' ).task ), shell );
		bonsai.ops.run( 'sequence.activate', { options: { task: construction.roots[ 0 ] } } );
		bonsai.ops.run( 'sequence.addTask', { options: { name: 'Second root' } } );
		assert.ok( bonsai.tool.Ifc.byId( MODEL_ID, bonsai.plugins.session( 'sequence' ).task, 'IfcTask' ).HasAssignments.some( ( rel ) => rel.isA( 'IfcRelAssignsToControl' ) ), 'a sibling of a root task is a root task' );


	} finally {

		off_onRequest();
		bonsai.state.setSession( { plugins: { ...bonsai.state.get().session.plugins, sequence: {} } } );

	}

} );

test( 'an IFC2X3 schedule has task columns and no task time columns', async () => {

	const runtime = await ( await import( '@aeco-dev/bonsaiweb' ) ).initIfcOpenShell();
	if ( ! runtime.loadedPlugins().includes( 'schema:ifc2x3' ) ) await runtime.loadPlugin( 'schema', 'ifc2x3' );
	const old = new ifcopenshell.File( 'IFC2X3' );
	const plan = old.create( 'IfcWorkSchedule', { GlobalId: ifcopenshell.guid.new(), Name: 'Plan' } );
	const columns = Sequence.taskColumns( plan );
	assert.ok( columns.task.some( ( column ) => column.name === 'Name' ) );
	assert.deepEqual( columns.taskTime, [] );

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

	const model = await open();
	const LINK_ID = bonsai.tool.Models.add( { name: 'links.ifc', file: model } ).modelId;

	try {

		bonsai.plugins.setSession( 'sequence', { model: LINK_ID, schedule: 0, task: 0 } );
		await bonsai.ops.run( 'sequence.addWorkSchedule', { options: { name: 'Links', predefinedType: 'PLANNED' } } );
		await bonsai.ops.run( 'sequence.addTask', { options: { name: 'First' } } );
		const first = bonsai.plugins.session( 'sequence' ).task;
		await bonsai.ops.run( 'sequence.editTaskTime', { attributes: { ScheduleStart: '2024-01-01T09:00:00', ScheduleDuration: 'P5D' }, options: { task: first } } );
		await bonsai.ops.run( 'sequence.addTask', { options: { name: 'Second' } } );
		const second = bonsai.plugins.session( 'sequence' ).task;
		await bonsai.ops.run( 'sequence.editTaskTime', { attributes: { ScheduleStart: '2024-01-08T09:00:00', ScheduleDuration: 'P5D' }, options: { task: second } } );

		await bonsai.ops.run( 'sequence.assignPredecessor', { predecessor: first, options: { task: second, sequenceType: 'FINISH_START', lagDays: 2 } } );
		let rows = ( await bonsai.ops.run( 'sequence.tasks' ) );
		let link = rows.find( ( row ) => row.id === second ).predecessors[ 0 ];
		assert.equal( link.id, first );
		assert.equal( link.sequenceType, 'FINISH_START' );
		assert.equal( link.lagDays, 2 );

		await bonsai.ops.run( 'sequence.editPredecessor', { predecessor: first, options: { task: second, fromType: 'FINISH_START', sequenceType: 'START_START', lagDays: - 1 } } );
		rows = ( await bonsai.ops.run( 'sequence.tasks' ) );
		link = rows.find( ( row ) => row.id === second ).predecessors[ 0 ];
		assert.equal( link.sequenceType, 'START_START' );
		assert.equal( link.lagDays, - 1 );

		await bonsai.ops.run( 'sequence.editPredecessor', { predecessor: first, options: { task: second, sequenceType: 'START_START', lagDays: null } } );
		rows = ( await bonsai.ops.run( 'sequence.tasks' ) );
		assert.equal( rows.find( ( row ) => row.id === second ).predecessors[ 0 ].lagDays, null );

		await bonsai.ops.run( 'sequence.unassignPredecessor', { predecessor: first, options: { task: second } } );
		assert.equal( ( await bonsai.ops.run( 'sequence.tasks' ) ).find( ( row ) => row.id === second ).predecessors.length, 0 );

	} finally {

		bonsai.state.setSession( { plugins: { ...bonsai.state.get().session.plugins, sequence: {} } } );
		bonsai.tool.Models.write( bonsai.tool.Models.list().filter( ( entry ) => entry.modelId !== LINK_ID ) );

	}

} );
