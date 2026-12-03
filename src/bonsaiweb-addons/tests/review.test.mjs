// This file was generated with the assistance of an AI coding tool.
//
// tool.Review on the demo project from make_review_fixture.py: the timeline
// joins the work schedule and the cost plan, spends the whole budget over
// the programme, and answers "what is on site at t" without a viewer.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';

import * as ifcopenshell from 'ifcopenshell';
import review from '../review/index.js';
import sequence from '../sequence/index.js';
import cost from '../cost/index.js';
import { addonSession } from './session.mjs';
import { playerOf } from '../review/engine.js';
import { DAY, Review } from '../review/Review.js';
import { Sequence } from '../sequence/Sequence.js';
import { Cost } from '../cost/Cost.js';


// The runtime the session uses: a second init would leave this file behind.
const runtime = await ( await import( '@aeco-dev/bonsaiweb' ) ).initIfcOpenShell();
if ( ! runtime.loadedPlugins().includes( 'schema:ifc4' ) ) await runtime.loadPlugin( 'schema', 'ifc4' );
const bytes = new Uint8Array( await readFile( new URL( '../review/files/review_4d5d.ifc', import.meta.url ) ) );
const file = ifcopenshell.open( bytes, 'review_4d5d.ifc' );
const bonsai = addonSession( [ sequence, cost, review ] );
bonsai.tool.Models.add( { name: 'review_4d5d.ifc', file } );

const schedule = file.byType( 'IfcWorkSchedule' )[ 0 ];
const costSchedule = file.byType( 'IfcCostSchedule' )[ 0 ];
const tools = { Sequence, Cost };
const timeline = Review.timeline( file, schedule, costSchedule, tools );
const task = ( name ) => timeline.tasks.find( ( t ) => t.name === name );

test( 'tasks carry what they build, remove and use for a while', () => {

	assert.deepEqual( task( 'Demolish existing shed' ).parts.map( ( p ) => [ p.kind, p.guids.length ] ), [ [ 'demolish', 5 ] ] );
	assert.deepEqual( task( 'Pad footings' ).parts.map( ( p ) => [ p.kind, p.guids.length ] ), [ [ 'construct', 12 ] ] );
	assert.deepEqual( task( 'Scaffolding (erect → strike)' ).parts.map( ( p ) => [ p.kind, p.guids.length ] ), [ [ 'temporary', 16 ] ] );
	assert.equal( task( 'Steel columns L1' ).phase, 'Superstructure' );
	assert.ok( task( 'Topping out' ).isMilestone );
	assert.equal( timeline.products[ task( 'Pad footings' ).parts[ 0 ].guids[ 0 ] ].type, 'IfcFooting' );

} );

test( 'the whole cost plan is spread over the programme', () => {

	const { cost } = timeline;
	assert.ok( Math.abs( cost.total - 553603.44 ) < 0.01, `total ${ cost.total }` );
	assert.ok( cost.unscheduled < 0.01 );
	const sum = timeline.tasks.reduce( ( a, t ) => a + t.cost, 0 );
	assert.ok( Math.abs( sum - cost.total ) < 0.01 );
	// Excavation is priced through a task assignment, not through elements.
	assert.ok( Math.abs( task( 'Excavation & setting out' ).cost - 23560 ) < 0.01 );
	// Floor slabs: one item over three slabs, a third to each slab task.
	assert.ok( Math.abs( task( 'Floor slab L1' ).cost - 97594.2 / 3 ) < 0.01 );

} );

test( 'stateAt answers what is on site at a date', () => {

	const before = Review.stateAt( timeline, timeline.start - DAY );
	assert.equal( before.spent, 0 );
	assert.equal( before.active.length, 0 );

	const end = Review.stateAt( timeline, timeline.finish + DAY );
	assert.ok( Math.abs( end.spent - timeline.cost.total ) < 0.01 );
	assert.equal( end.built, 1 );

	const slab = task( 'Ground slab' );
	const mid = Review.stateAt( timeline, ( slab.start + slab.finish ) / 2 );
	assert.ok( mid.active.some( ( t ) => t.id === slab.id ) );
	assert.ok( mid.done.some( ( t ) => t.name === 'Pad footings' ) );
	assert.ok( mid.spent > 0 && mid.spent < timeline.cost.total );
	assert.equal( mid.milestone.name, 'Topping out' );

	const curve = Review.curve( timeline, 20 );
	assert.equal( curve.length, 21 );
	for ( let i = 1; i < curve.length; i ++ ) assert.ok( curve[ i ][ 1 ] >= curve[ i - 1 ][ 1 ] );

} );

test( 'insights check the plan', () => {

	const ids = timeline.insights.map( ( i ) => i.id );
	assert.ok( ids.includes( 'all-scheduled' ), ids.join() );
	assert.ok( ids.includes( 'all-priced' ), ids.join() );
	assert.ok( ids.includes( 'peak-spend' ) );
	assert.ok( ids.includes( 'busiest' ) );
	assert.ok( ! ids.includes( 'logic' ) );
	assert.ok( timeline.site && Math.abs( timeline.site.latitude - 45.7639 ) < 0.001 );

} );

test( 'compareAt lines a baseline up with the plan at one date', () => {

	const baseline = Sequence.createBaseline( file, schedule, 'Baseline for compare' );
	const expected = Review.timeline( file, baseline, null, tools );
	// Baseline copies declare their originals, so they key to the plan.
	const planKeys = new Set( timeline.tasks.map( ( t ) => t.key ) );
	assert.ok( expected.tasks.every( ( t ) => planKeys.has( t.key ) ) );
	assert.ok( expected.tasks.some( ( t ) => t.id !== t.key ), 'copies have their own ids' );

	// Nothing has moved yet: on any date the two programmes agree.
	const same = Review.compareAt( expected, timeline, timeline.start + 30 * DAY );
	assert.equal( same.behind.length, 0 );
	assert.equal( same.ahead.length, 0 );

	// Move one task two weeks later in the plan; at its baseline finish
	// it is now behind, and its elements are not built yet.
	const footings = task( 'Pad footings' );
	const entity = file.byId( footings.id );
	const later = new Date( footings.finish + 14 * DAY ).toISOString().slice( 0, 10 );
	Sequence.editTaskTime( file, entity.TaskTime, { ScheduleFinish: `${ later }T17:00:00` } );
	const moved = Review.timeline( file, schedule, costSchedule, tools );
	const diff = Review.compareAt( expected, moved, footings.finish + DAY );
	assert.ok( diff.behind.some( ( t ) => t.name === 'Pad footings' ), diff.behind.map( ( t ) => t.name ).join() );
	assert.ok( diff.builtOnlyExpected > 0 );

} );

test( 'review.timeline reads the active schedules', async () => {

	// The review needs a viewer: a started session with the fake one, and
	// its own copy of the file, which its destroy() disposes.
	const live = addonSession( [ sequence, cost, review ] );
	const liveId = live.tool.Models.add( { name: 'review_4d5d.ifc', file: ifcopenshell.open( bytes, 'review_4d5d.ifc' ) } ).modelId;
	await live.start();
	live.plugins.setSession( 'sequence', { model: liveId, schedule: schedule.id() } );
	live.plugins.setSession( 'cost', { model: liveId, schedule: costSchedule.id() } );
	const result = await live.ops.review.timeline();
	assert.equal( result.tasks.length, timeline.tasks.length );
	assert.equal( result.costSchedule.id, costSchedule.id() );
	live.destroy();

} );

test( 'Review operators drive the player without a panel', async () => {

	// No viewer in node: the operations say why instead of doing nothing.
	await assert.rejects( bonsai.ops.run( 'review.play' ), { code: 'NOT_ALLOWED', message: 'the viewer is not ready' } );
	await assert.rejects( bonsai.ops.run( 'review.focusTask', { task: 1 } ), { code: 'NOT_ALLOWED', message: 'the review is not running' } );
	const result = await bonsai.ops.run( 'review.setOptions', { options: { speed: 3, colorBy: 'cost' } } );
	assert.equal( result.speed, 3 );
	assert.equal( playerOf( bonsai ).options.colorBy, 'cost' );
	assert.ok( bonsai.ops.agentTools().some( ( tool ) => tool.name === 'review_seek' && tool.inputSchema.required.includes( 'date' ) ) );

} );

test( 'setup writes what the player reports into the review working state, and its cleanup stops it', () => {

	const other = addonSession( [ sequence, cost, review ] );
	const player = playerOf( other );
	const statuses = [];
	other.state.subscribe( ( state ) => state.session.plugins.review?.status, ( status ) => statuses.push( status ) );
	player.status( 'hello' );
	assert.equal( other.plugins.session( 'review' ).status, 'hello' );
	assert.equal( other.plugins.session( 'review' ).active, false );
	assert.equal( bonsai.plugins.session( 'review' ).status, undefined, 'another session does not see it' );
	other.destroy();
	player.status( 'after' );
	assert.deepEqual( statuses, [ 'hello' ] );
	assert.notEqual( other.plugins.session( 'review' ).status, 'after' );

} );
