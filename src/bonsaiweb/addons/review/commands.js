// This file was generated with the assistance of an AI coding tool.
//
// review.* commands: the 4D/5D construction review. review.timeline reads
// a work schedule and a cost schedule into one timeline (Review). The
// others drive the session's player (engine.js): play, seek, capture, film.
// They run without the panel; the panel draws what the reviewState event says.
// The work schedule and cost schedule default to the active ones of the
// Sequence and Cost modules.

import { Command } from '../../src/core/commands.js';
import { Cost } from '../costing/Cost.js';
import { Sequence } from '../planning/Sequence.js';
import { playerOf } from './engine.js';
import { Review } from './Review.js';

// The demo project written by addons/tests/make_review_fixture.py, next to this file.
const DEMO_URL = new URL( './files/review_4d5d.ifc', import.meta.url ).href;

const MOMENT = { name: 'moment', type: 'string', description: 'The id of a moment, as Review.Capture returns it' };

// LOADING

// One load at a time per session: a second request while one runs shares it.
const loads = new WeakMap();

export function isStarting( bonsai ) {

	return loads.has( bonsai );

}

export function startReview( bonsai ) {

	if ( ! loads.has( bonsai ) ) loads.set( bonsai, loadActive( bonsai ).finally( () => loads.delete( bonsai ) ) );
	return loads.get( bonsai );

}

// The Gantt's active schedule (else the first), priced by the cost module's
// schedule of the same model (else its first), played by the this.player.
async function loadActive( bonsai ) {

	const player = playerOf( bonsai );
	const sequence = bonsai.plugins.runtime( 'sequence' );
	const cost = bonsai.plugins.runtime( 'cost' );
	const models = bonsai.models.list();
	const first = Sequence.schedules( models )[ 0 ];
	const model = sequence?.schedule ? sequence.model : first?.modelId;
	const schedule = sequence?.schedule ? sequence.schedule : first?.id;
	if ( ! schedule ) return;
	const costs = Cost.schedules( models ).filter( ( entry ) => entry.modelId === model );
	const costSchedule = cost.model === model && costs.some( ( entry ) => entry.id === cost.schedule )
		? cost.schedule
		: costs[ 0 ]?.id ?? 0;

	let timeline;
	try {

		timeline = Review.timeline( bonsai.ifc.get( model ), bonsai.ifc.byId( model, schedule, 'IfcWorkSchedule' ), costSchedule ? bonsai.ifc.byId( model, costSchedule, 'IfcCostSchedule' ) : null );

	} catch ( error ) {

		player.status( `The schedule could not be read: ${ error?.message || error }` );
		throw error;

	}

	player.scheduleKey = `${ model }:${ schedule }`;
	const modelName = bonsai.models.bySource( model )?.name ?? '';
	try {

		await player.load( timeline, { modelId: model, modelName } );

	} catch ( error ) {

		player.status( error?.message || String( error ) );
		throw error;

	}

}

// DATA

// The timeline of options.schedule (an IfcWorkSchedule id) priced by
// options.cost (an IfcCostSchedule id, 0 for none) in options.model.
// A review command reaches the player of its session as this.player.
class ReviewBase extends Command {

	get player() {

		return playerOf( this.bonsai );

	}

}

class ReviewTimeline extends ReviewBase {

	static id = 'review.timeline';
	static label = '4D/5D Timeline';
	static description = 'The work schedule as a timeline of task events, with the cost when a cost schedule is given.';
	static kind = 'query';
	static params = [ {
		name: 'options',
		type: 'object',
		optional: true,
		default: {},
		description: 'What is left out is taken from the active work schedule and cost schedule.',
		properties: {
			model: { type: 'number', description: 'the model id' },
			schedule: { type: 'number', description: 'STEP id of an IfcWorkSchedule' },
			cost: { type: 'number', description: 'STEP id of an IfcCostSchedule, 0 for none' },
		},
	} ];

	get model() {

		return this.options.model ?? this.bonsai.plugins.runtime( 'sequence' ).model ?? null;

	}

	get schedule() {

		return this.bonsai.ifc.byId( this.model, this.options.schedule ?? this.bonsai.plugins.runtime( 'sequence' ).schedule, 'IfcWorkSchedule' );

	}

	get cost() {

		const fallback = this.bonsai.plugins.runtime( 'cost' ).model === this.model ? this.bonsai.plugins.runtime( 'cost' ).schedule : 0;
		const id = this.options.cost ?? fallback;
		return id ? this.bonsai.ifc.byId( this.model, id, 'IfcCostSchedule' ) : null;

	}

	poll() {

		return this.schedule ? true : 'no work schedule';

	}

	execute() {

		return Review.timeline( this.bonsai.ifc.get( this.model ), this.schedule, this.cost );

	}

}

// PLAYING

class ReviewStart extends ReviewBase {

	static id = 'review.start';
	static label = 'Start the 4D/5D Review';
	static description = 'Play the active work schedule in the model and show the review panel. Again, it reloads the schedule and keeps the date.';

	poll() {

		return this.bonsai.viewer.api ? true : 'the viewer is not ready';

	}

	async execute() {

		// The panel starts the review when it is shown; that second call joins this one.
		const joining = isStarting( this.bonsai );
		const loading = startReview( this.bonsai );
		if ( ! joining ) this.bonsai.emit( 'reviewPanel', { show: true } );
		await loading;
		if ( ! this.player.timeline ) return { status: 'CANCELLED', message: 'no work schedule to play' };
		return this.player.summary();

	}

}

// A command on a running review. It shows the panel and starts the review
// first when it is not running.
class ReviewCommand extends ReviewBase {

	poll() {

		return this.bonsai.viewer.api ? true : 'the viewer is not ready';

	}

	async execute() {

		this.bonsai.emit( 'reviewPanel', { show: true } );
		if ( ! this.player.active ) await startReview( this.bonsai );
		if ( ! this.player.active ) return { status: 'CANCELLED', message: 'no work schedule with dates to play' };
		try {

			return await this.run();

		} catch ( error ) {

			this.player.status( error?.message || String( error ) );
			throw error;

		}

	}

}

class ReviewPlay extends ReviewCommand {

	static id = 'review.play';
	static label = 'Play / Pause the Construction';
	static description = 'Play or pause the construction animation.';

	run() {

		this.player.toggle();

	}

}

class ReviewPrevEvent extends ReviewCommand {

	static id = 'review.prevEvent';
	static label = 'Previous Task Event';
	static description = 'Go to the previous start or finish of a task.';

	run() {

		this.player.jumpEvent( - 1 );

	}

}

class ReviewNextEvent extends ReviewCommand {

	static id = 'review.nextEvent';
	static label = 'Next Task Event';
	static description = 'Go to the next start or finish of a task.';

	run() {

		this.player.jumpEvent( 1 );

	}

}

class ReviewSeek extends ReviewCommand {

	static id = 'review.seek';
	static label = 'Show the Site on a Date';
	static description = 'Show the site on a date, inside the programme.';
	static params = [
		{ name: 'date', type: 'string', description: 'YYYY-MM-DD, or a time in ms' },
		{ name: 'instant', type: 'boolean', default: false, description: 'Jump instead of gliding there' },
	];

	run() {

		const t = typeof this.date === 'number' ? this.date : Date.parse( this.date );
		if ( ! Number.isFinite( t ) ) return { status: 'CANCELLED', message: `not a date: ${ this.date }` };
		if ( this.instant ) this.player.setTime( t );
		else this.player.glideTo( t );

	}

}

class ReviewCapture extends ReviewCommand {

	static id = 'review.capture';
	static label = 'Capture a Review Moment';
	static description = 'Keep the current date, view and look as a moment, with a thumbnail. Returns { id, label, t }.';
	static params = [ { name: 'label', type: 'string', optional: true, description: 'The name of the moment' } ];

	async run() {

		const moment = await this.player.capture( this.label );
		return moment ? { id: moment.id, label: moment.label, t: moment.t } : null;

	}

}

class ReviewExportStill extends ReviewCommand {

	static id = 'review.exportStill';
	static label = 'Export a Captioned Still';
	static description = 'Download the current view as a 1920 × 1080 PNG with the date, progress and cost written on it.';

	run() {

		return this.player.exportStill();

	}

}

class ReviewRecord extends ReviewCommand {

	static id = 'review.record';
	static label = 'Record the Construction Film';
	static description = 'Play the whole programme and download it as a 1280 × 720 WebM film with captions.';
	static params = [
		{ name: 'seconds', type: 'number', default: 20, description: 'Length of the film' },
		{ name: 'orbit', type: 'boolean', default: true, description: 'Turn the camera around the model while it plays' },
	];

	run() {

		return this.player.record( { seconds: this.seconds, orbit: this.orbit } );

	}

}

// Animation settings for the reviewer, in one operator so the Gantt's Review
// dialog sets them together. Before the review runs they are kept, and it starts.
class ReviewSetOptions extends ReviewBase {

	static id = 'review.setOptions';
	static label = 'Review Animation Settings';
	static description = 'Set the animation settings of the review in one call. Settings left out keep their value.';
	static params = [ {
		name: 'options',
		type: 'object',
		description: 'The settings to change',
		properties: {
			speed: { type: 'number', description: 'days per second' },
			colorBy: { type: 'string', enum: [ 'status', 'critical', 'cost', 'phase' ], description: 'what the colour of a running task shows' },
			ghost: { type: 'boolean', description: 'show what is not built yet, faintly' },
			motion: { type: 'boolean', description: 'grow and drop elements into place' },
			sun: { type: 'boolean', description: 'the real sun over the site' },
			tod: { type: 'number', description: 'time of day of the sun, in hours' },
			orbit: { type: 'boolean', description: 'turn the camera while it plays' },
			loop: { type: 'boolean', description: 'start again at the end' },
		},
	} ];

	async execute() {

		this.player.setOptions( this.options ?? {} );
		// A failed start is on the status line; the settings are kept either way.
		if ( ! this.player.active && this.bonsai.viewer.api ) await startReview( this.bonsai ).catch( () => {} );
		return { ...this.player.options };

	}

}

class ReviewExit extends ReviewBase {

	static id = 'review.exit';
	static label = 'Leave the Review';
	static description = 'Leave the review and show the model as it is.';

	execute() {

		this.player.exit();

	}

}

// ON A RUNNING REVIEW

class ReviewRunning extends ReviewBase {

	poll() {

		return this.player.active ? true : 'the review is not running';

	}

}

class ReviewFocusTask extends ReviewRunning {

	static id = 'review.focusTask';
	static label = 'Focus a Task';
	static description = 'Go to a date inside one task, select what it touches and frame it.';
	static params = [ { name: 'task', type: 'number', description: 'STEP id of the IfcTask' } ];

	execute() {

		const task = this.player.timeline.tasks.find( ( entry ) => entry.id === this.task );
		if ( ! task ) return { status: 'CANCELLED', message: `task ${ this.task } is not in the review` };
		this.player.focusTask( task );

	}

}

class ReviewSelectElements extends ReviewRunning {

	static id = 'review.selectElements';
	static label = 'Select Review Elements';
	static description = 'Select and frame elements of the reviewed model.';
	static params = [
		{ name: 'guids', type: 'ids', description: 'IFC GlobalIds' },
		{ name: 'label', type: 'string', optional: true, description: 'What they are, for the status line' },
	];

	execute() {

		this.player.showGuids( this.guids, this.label );

	}

}

class ReviewRestoreMoment extends ReviewRunning {

	static id = 'review.restoreMoment';
	static label = 'Go Back to a Moment';
	static description = 'Go back to the date, view and look of a moment.';
	static params = [ MOMENT ];

	execute() {

		const moment = this.player.moments.find( ( entry ) => entry.id === this.moment );
		if ( ! moment ) return { status: 'CANCELLED', message: `no moment ${ this.moment }` };
		return this.player.restore( moment );

	}

}

class ReviewRenameMoment extends ReviewRunning {

	static id = 'review.renameMoment';
	static label = 'Rename a Moment';
	static description = 'Give a moment another name.';
	static params = [ MOMENT, { name: 'label', type: 'string', description: 'The new name' } ];

	execute() {

		this.player.renameMoment( this.moment, String( this.label ?? '' ).trim() );

	}

}

class ReviewRemoveMoment extends ReviewRunning {

	static id = 'review.removeMoment';
	static label = 'Forget a Moment';
	static description = 'Remove a moment.';
	static params = [ MOMENT ];

	execute() {

		this.player.removeMoment( this.moment );

	}

}

class ReviewLoadDemo extends ReviewBase {

	static id = 'review.loadDemo';
	static label = 'Open the 4D/5D Demo Project';
	static description = 'Load the demo project that has a 4D and 5D schedule.';

	execute() {

		this.bonsai.emit( 'reviewPanel', { show: true } );
		return this.bonsai.run( 'project.load', { source: DEMO_URL } );

	}

}

export {
	ReviewCapture,
	ReviewExit,
	ReviewExportStill,
	ReviewFocusTask,
	ReviewLoadDemo,
	ReviewNextEvent,
	ReviewPlay,
	ReviewPrevEvent,
	ReviewRecord,
	ReviewRemoveMoment,
	ReviewRenameMoment,
	ReviewRestoreMoment,
	ReviewSeek,
	ReviewSelectElements,
	ReviewSetOptions,
	ReviewStart,
	ReviewTimeline,
};

export default [
	ReviewTimeline,
	ReviewStart,
	ReviewSetOptions,
	ReviewPrevEvent,
	ReviewNextEvent,
	ReviewPlay,
	ReviewSeek,
	ReviewCapture,
	ReviewExportStill,
	ReviewRecord,
	ReviewExit,
	ReviewFocusTask,
	ReviewSelectElements,
	ReviewRestoreMoment,
	ReviewRenameMoment,
	ReviewRemoveMoment,
	ReviewLoadDemo,
];

// SESSION

// What the player reports becomes the reviewState event, so the Gantt, its
// Review dialog and the review panel follow one review. Returns the cleanup.
const PLAYER_EVENTS = [ 'load', 'time', 'play', 'options', 'moments', 'status' ];

export function setup( bonsai ) {

	const player = playerOf( bonsai );
	const reload = () => startReview( bonsai ).catch( () => { /* reported on the status line */ } );
	const offs = [
		bonsai.on( 'modelCleared', () => player.exit() ),
		// The schedule was edited: replay it, at the same date.
		bonsai.on( 'scheduleChanged', () => {

			if ( player.active ) reload();

		} ),
		// The Gantt picked another schedule while reviewing: follow it.
		bonsai.on( 'scheduleActivated', ( change ) => {

			const sequence = bonsai.plugins.runtime( 'sequence' );
			if ( change?.module === 'sequence' && player.active && sequence.schedule && `${ sequence.model }:${ sequence.schedule }` !== player.scheduleKey ) reload();

		} ),
		...PLAYER_EVENTS.map( ( change ) => player.on( change, ( payload ) => bonsai.emit( 'reviewState', {
			...player.summary(),
			change,
			...( change === 'status' ? { message: payload } : {} ),
		} ) ) ),
	];
	return () => {

		player.exit();
		for ( const off of offs ) off();

	};

}
