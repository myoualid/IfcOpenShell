// This file was generated with the assistance of an AI coding tool.
//
// Baselines and progress on the demo project from make_review_fixture.py:
// freeze the plan, move it, record what happened on site, and read the
// slip, forecast and completion the Gantt shows.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';

import * as ifcopenshell from 'ifcopenshell';
import sequence from '../sequence/index.js';
import { addonSession } from './session.mjs';
import {
	baselineSummary,
	forecastFinish,
	progressSummary,
	statusTime,
	taskCompletion,
	toTime,
	varianceDays,
} from '../sequence/progress.js';
import { Sequence } from '../sequence/Sequence.js';
import * as SequenceUtil from 'ifcopenshell/util/sequence';


// The runtime the session uses: a second init would leave this file behind.
const runtime = await ( await import( '@aeco-dev/bonsaiweb' ) ).initIfcOpenShell();
if ( ! runtime.loadedPlugins().includes( 'schema:ifc4' ) ) await runtime.loadPlugin( 'schema', 'ifc4' );
const bytes = new Uint8Array( await readFile( new URL( '../review/files/review_4d5d.ifc', import.meta.url ) ) );
const file = ifcopenshell.open( bytes, 'review_4d5d.ifc' );
const bonsai = addonSession( [ sequence ] );
const MODEL_ID = bonsai.tool.Models.add( { name: 'review_4d5d.ifc', file } ).modelId;


const plan = file.byType( 'IfcWorkSchedule' )[ 0 ];
bonsai.plugins.setSession( 'sequence', { model: MODEL_ID, schedule: plan.id(), task: 0 } );
const rows = () => Sequence.taskRows( plan );
const row = ( name ) => rows().find( ( r ) => r.name === name );

test( 'a baseline freezes the plan and is compared with from then on', async () => {

	const id = await bonsai.ops.run( 'sequence.createBaseline', { options: { name: 'Tender' } } );
	assert.equal( bonsai.plugins.session( 'sequence' ).baseline, id );

	const baselines = await bonsai.ops.run( 'sequence.baselines' );
	assert.deepEqual( baselines.map( ( b ) => b.name ), [ 'Tender' ] );
	const baseline = file.byId( id );
	assert.equal( baseline.PredefinedType, 'BASELINE' );
	assert.equal( Sequence.baselineOf( baseline ).id(), plan.id() );

	// Every planned task has its frozen dates, summary tasks included.
	const dates = await bonsai.ops.run( 'sequence.baselineDates' );
	for ( const r of rows() ) assert.deepEqual( dates[ r.id ], { start: r.start, finish: r.finish }, r.name );

	// The baseline's links stay among its own tasks, and the plan's among
	// the plan's: create_baseline alone links a copy to the original when
	// the link crosses from one root task to another.
	const planned = new Set( SequenceUtil.getWorkScheduleTasks( plan ).map( ( t ) => t.id() ) );
	const copies = new Set( SequenceUtil.getWorkScheduleTasks( baseline ).map( ( t ) => t.id() ) );
	let links = 0;
	for ( const rel of file.byType( 'IfcRelSequence' ) ) {

		const ends = [ rel.RelatingProcess.id(), rel.RelatedProcess.id() ];
		assert.ok( ends.every( ( e ) => planned.has( e ) ) || ends.every( ( e ) => copies.has( e ) ), `#${ rel.id() } crosses` );
		if ( ends.every( ( e ) => copies.has( e ) ) ) links ++;

	}

	assert.equal( links, file.byType( 'IfcRelSequence' ).length / 2, 'each link copied once' );

	// Only a planned schedule can be baselined.
	bonsai.plugins.setSession( 'sequence', { schedule: id } );
	await assert.rejects( bonsai.ops.run( 'sequence.createBaseline' ) );
	bonsai.plugins.setSession( 'sequence', { schedule: plan.id() } );

} );

test( 'moving the plan shows as slip against the baseline', async () => {

	const dates = await bonsai.ops.run( 'sequence.baselineDates' );
	// A linked task's start is held by its link: lengthen one instead.
	const excavation = row( 'Excavation & setting out' );
	const later = new Date( toTime( excavation.finish ) + 7 * 86400000 ).toISOString().slice( 0, 10 );
	await bonsai.ops.run( 'sequence.editTaskTime', { attributes: { ScheduleFinish: `${ later }T17:00:00` }, options: { task: excavation.id } } );

	const moved = row( 'Excavation & setting out' );
	assert.ok( varianceDays( toTime( moved.finish ), toTime( dates[ moved.id ].finish ) ) >= 7 );
	const summary = baselineSummary( rows(), dates );
	assert.ok( summary.late >= 10, 'successors follow the excavation' );
	// The baseline did not move with the plan.
	assert.deepEqual( await bonsai.ops.run( 'sequence.baselineDates' ), dates );
	assert.equal( summary.worstRow.name, 'Excavation & setting out' );
	// The scaffolding is not linked and still finishes last.
	assert.equal( summary.finishShift, 0 );
	assert.equal( summary.added, 0 );

} );

test( 'RecordProgress keeps actual dates and completion consistent', async () => {

	const task = { task: row( 'Excavation & setting out' ).id };
	const planned = row( 'Excavation & setting out' ).start.slice( 0, 10 );

	// Finishing a task that never started starts it on its planned start.
	let result = await bonsai.ops.run( 'sequence.recordProgress', { attributes: { actualFinish: '2027-03-12', statusDate: '2027-03-12' }, options: task } );
	assert.deepEqual( result, { actualStart: planned, actualFinish: '2027-03-12', completion: 1 } );
	let r = row( 'Excavation & setting out' );
	assert.equal( r.actualStart, `${ planned }T09:00:00` );
	assert.equal( r.actualFinish, '2027-03-12T17:00:00' );
	assert.equal( r.statusTime, '2027-03-12T17:00:00' );

	// Measuring it below 100% reopens it.
	result = await bonsai.ops.run( 'sequence.recordProgress', { attributes: { completion: 0.6 }, options: task } );
	assert.deepEqual( result, { actualStart: planned, actualFinish: null, completion: 0.6 } );

	// Clearing the start clears what followed from it.
	result = await bonsai.ops.run( 'sequence.recordProgress', { attributes: { actualStart: null }, options: task } );
	assert.deepEqual( result, { actualStart: null, actualFinish: null, completion: null } );
	r = row( 'Excavation & setting out' );
	assert.equal( r.actualStart, null );

	// A finish before the start is refused; summary tasks follow their subtasks.
	await bonsai.ops.run( 'sequence.recordProgress', { attributes: { actualStart: '2027-03-10' }, options: task } );
	await assert.rejects( bonsai.ops.run( 'sequence.recordProgress', { attributes: { actualFinish: '2027-03-01' }, options: task } ) );
	const summary = rows().find( ( x ) => x.hasChildren );
	await assert.rejects( bonsai.ops.run( 'sequence.recordProgress', { attributes: { actualStart: '2027-03-10' }, options: { task: summary.id } } ) );

} );

test( 'summary tasks start with their first subtask and finish with the last', async () => {

	const phase = rows().find( ( r ) => r.hasChildren && rows().some( ( c ) => c.parentId === r.id && c.name === 'Excavation & setting out' ) );
	assert.ok( phase.actualStart?.startsWith( '2027-03-10' ) );
	assert.equal( phase.actualFinish, null, 'not every subtask has finished' );
	for ( const child of rows().filter( ( c ) => c.parentId === phase.id && ! c.hasChildren ) ) {

		await bonsai.ops.run( 'sequence.recordProgress', { attributes: { actualFinish: child.finish.slice( 0, 10 ) }, options: { task: child.id } } );

	}

	const done = rows().find( ( r ) => r.id === phase.id );
	assert.ok( done.actualFinish );

} );

test( 'forecast, completion and progress summary at a status date', () => {

	const DAY = 86400000;
	const status = statusTime( '2027-03-20' );
	const base = { start: '2027-03-10T09:00:00', finish: '2027-03-19T17:00:00', hasChildren: false, completion: null };
	const span = toTime( base.finish ) - toTime( base.start );

	// Not started though it should have: the whole span from the status date.
	assert.equal( forecastFinish( { ...base }, status ), status + span );
	// Running at half way: the other half from the status date.
	assert.equal( forecastFinish( { ...base, actualStart: base.start, completion: 0.5 }, status ), status + span / 2 );
	// Running, nothing measured: the planned pace from its actual start.
	assert.equal( forecastFinish( { ...base, actualStart: '2027-03-15T09:00:00' }, status ), toTime( '2027-03-15T09:00:00' ) + span );
	// Finished: its actual finish. Not due yet: its planned finish.
	assert.equal( forecastFinish( { ...base, actualStart: base.start, actualFinish: '2027-03-18T17:00:00' }, status ), toTime( '2027-03-18T17:00:00' ) );
	assert.equal( forecastFinish( { ...base }, statusTime( '2027-03-01' ) ), toTime( base.finish ) );

	assert.deepEqual( taskCompletion( { ...base, completion: 0.3 }, status ), { value: 0.3, estimated: false } );
	const estimated = taskCompletion( { ...base, actualStart: base.start }, statusTime( '2027-03-14' ) );
	assert.ok( estimated.estimated && estimated.value > 0.4 && estimated.value < 0.6 );

	const summary = progressSummary( [
		{ ...base, id: 1, actualStart: base.start, actualFinish: base.finish },
		{ ...base, id: 2, actualStart: base.start, completion: 0.5 },
		{ ...base, id: 3 },
		{ ...base, id: 4, start: '2027-04-01T09:00:00', finish: '2027-04-10T17:00:00' },
	], status );
	assert.deepEqual( [ summary.finished, summary.running, summary.notStarted, summary.behind ], [ 1, 1, 2, 2 ] );
	assert.ok( Math.abs( summary.completion - 1.5 / 4 ) < 0.02 );
	assert.equal( varianceDays( status + 3 * DAY, status ), 3 );

} );
