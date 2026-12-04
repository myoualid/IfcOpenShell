// This file was generated with the assistance of an AI coding tool.
//
// review.* operations: the 4D/5D construction review. review.timeline reads
// a work schedule and a cost schedule into one timeline (Review). The
// others drive the session's player (engine.js): play, seek, capture, film.
// They run without the panel; the panel draws bonsai.plugins.context( 'review' ).
// The player, the load and the timeline are tool.Review (tool.js). The work
// schedule and cost schedule default to the active ones of tool.Sequence and
// tool.Cost.

import { BonsaiError, Operation } from '@aeco-dev/bonsaiweb';

// The demo project written by addons/tests/make_review_fixture.py, next to this file.
const DEMO_URL = new URL( './files/review_4d5d.ifc', import.meta.url ).href;

// DATA

// The timeline of options.schedule (an IfcWorkSchedule id) priced by
// options.cost (an IfcCostSchedule id, 0 for none) in options.model.
/**
 * @typedef {object} ReviewTimelineArgs
 * @property {object} [options={}] What is left out is taken from the active work schedule and cost schedule.
 * @property {string} [options.model] the model id
 * @property {number} [options.schedule] STEP id of an IfcWorkSchedule
 * @property {number} [options.cost] STEP id of an IfcCostSchedule, 0 for none
 */
class ReviewTimeline extends Operation {

	static id = 'review.timeline';
	static label = '4D/5D Timeline';
	static description = 'The work schedule as a timeline of task events, with the cost when a cost schedule is given.';
	static kind = 'query';

	/** @param {ReviewTimelineArgs} args */
	poll( { options }, { tool } ) {

		return tool.Review.source( options ).schedule ? true : 'no work schedule';

	}

	/** @param {ReviewTimelineArgs} args */
	execute( { options }, { tool } ) {

		return tool.Review.timelineOf( options );

	}

}

// PLAYING

class ReviewStart extends Operation {

	static id = 'review.start';
	static label = 'Start the 4D/5D Review';
	static description = 'Play the active work schedule in the model and show the review panel. Again, it reloads the schedule and keeps the date.';

	poll( args, { tool } ) {

		return tool.Viewer.api() ? true : 'the viewer is not ready';

	}

	async execute( args, { tool, signals } ) {

		// The panel starts the review when it is shown; that second call joins this one.
		const joining = tool.Review.isStarting();
		const loading = tool.Review.start();
		if ( ! joining ) signals.emit( 'panelRequested', { panel: 'review-panel' } );
		await loading;
		const player = tool.Review.player();
		if ( ! player.timeline ) throw new BonsaiError( 'NOT_ALLOWED', 'no work schedule to play' );
		return player.summary();

	}

}

// An operation on a running review. It shows the panel and starts the review
// first when it is not running. Each subclass does its part in
// run( args, player ).
class ReviewOperation extends Operation {

	poll( args, { tool } ) {

		return tool.Viewer.api() ? true : 'the viewer is not ready';

	}

	async execute( args, { tool, signals } ) {

		signals.emit( 'panelRequested', { panel: 'review-panel' } );
		const player = tool.Review.player();
		if ( ! player.active ) await tool.Review.start();
		if ( ! player.active ) throw new BonsaiError( 'NOT_ALLOWED', 'no work schedule with dates to play' );
		try {

			return await this.run( args, player );

		} catch ( error ) {

			player.status( error?.message || String( error ) );
			throw error;

		}

	}

}

class ReviewPlay extends ReviewOperation {

	static id = 'review.play';
	static label = 'Play / Pause the Construction';
	static description = 'Play or pause the construction animation.';

	run( args, player ) {

		player.toggle();

	}

}

class ReviewPrevEvent extends ReviewOperation {

	static id = 'review.prevEvent';
	static label = 'Previous Task Event';
	static description = 'Go to the previous start or finish of a task.';

	run( args, player ) {

		player.jumpEvent( - 1 );

	}

}

class ReviewNextEvent extends ReviewOperation {

	static id = 'review.nextEvent';
	static label = 'Next Task Event';
	static description = 'Go to the next start or finish of a task.';

	run( args, player ) {

		player.jumpEvent( 1 );

	}

}

/**
 * @typedef {object} ReviewSeekArgs
 * @property {string} date YYYY-MM-DD, or a time in ms
 * @property {boolean} [instant=false] Jump instead of gliding there
 */
class ReviewSeek extends ReviewOperation {

	static id = 'review.seek';
	static label = 'Show the Site on a Date';
	static description = 'Show the site on a date, inside the programme.';

	/** @param {ReviewSeekArgs} args */
	run( { date, instant }, player ) {

		const t = typeof date === 'number' ? date : Date.parse( date );
		if ( ! Number.isFinite( t ) ) throw new BonsaiError( 'INVALID_ARGUMENT', `not a date: ${ date }` );
		if ( instant ) player.setTime( t );
		else player.glideTo( t );

	}

}

/**
 * @typedef {object} ReviewCaptureArgs
 * @property {string} [label] The name of the moment
 */
class ReviewCapture extends ReviewOperation {

	static id = 'review.capture';
	static label = 'Capture a Review Moment';
	static description = 'Keep the current date, view and look as a moment, with a thumbnail. Returns { id, label, t }.';

	/** @param {ReviewCaptureArgs} args */
	async run( { label }, player ) {

		const moment = await player.capture( label );
		return moment ? { id: moment.id, label: moment.label, t: moment.t } : null;

	}

}

class ReviewExportStill extends ReviewOperation {

	static id = 'review.exportStill';
	static label = 'Export a Captioned Still';
	static description = 'Download the current view as a 1920 × 1080 PNG with the date, progress and cost written on it.';

	run( args, player ) {

		return player.exportStill();

	}

}

/**
 * @typedef {object} ReviewRecordArgs
 * @property {number} [seconds=20] Length of the film
 * @property {boolean} [orbit=true] Turn the camera around the model while it plays
 */
class ReviewRecord extends ReviewOperation {

	static id = 'review.record';
	static label = 'Record the Construction Film';
	static description = 'Play the whole programme and download it as a 1280 × 720 WebM film with captions.';

	/** @param {ReviewRecordArgs} args */
	run( { seconds, orbit }, player ) {

		return player.record( { seconds, orbit } );

	}

}

// Animation settings for the reviewer, in one operator so the Gantt's Review
// dialog sets them together. Before the review runs they are kept, and it starts.
/**
 * @typedef {object} ReviewSetOptionsArgs
 * @property {object} options The settings to change
 * @property {number} [options.speed] days per second
 * @property {'status'|'critical'|'cost'|'phase'} [options.colorBy] what the colour of a running task shows
 * @property {boolean} [options.ghost] show what is not built yet, faintly
 * @property {boolean} [options.motion] grow and drop elements into place
 * @property {boolean} [options.sun] the real sun over the site
 * @property {number} [options.tod] time of day of the sun, in hours
 * @property {boolean} [options.orbit] turn the camera while it plays
 * @property {boolean} [options.loop] start again at the end
 */
class ReviewSetOptions extends Operation {

	static id = 'review.setOptions';
	static label = 'Review Animation Settings';
	static description = 'Set the animation settings of the review in one call. Settings left out keep their value.';

	/** @param {ReviewSetOptionsArgs} args */
	async execute( { options }, { tool } ) {

		const player = tool.Review.player();
		player.setOptions( options ?? {} );
		// A failed start is on the status line; the settings are kept either way.
		if ( ! player.active && tool.Viewer.api() ) await tool.Review.start().catch( () => {} );
		return { ...player.options };

	}

}

class ReviewExit extends Operation {

	static id = 'review.exit';
	static label = 'Leave the Review';
	static description = 'Leave the review and show the model as it is.';

	execute( args, { tool } ) {

		tool.Review.player().exit();

	}

}

// ON A RUNNING REVIEW

class ReviewRunning extends Operation {

	poll( args, { tool } ) {

		return tool.Review.player().active ? true : 'the review is not running';

	}

}

/**
 * @typedef {object} ReviewFocusTaskArgs
 * @property {number} task STEP id of the IfcTask
 */
class ReviewFocusTask extends ReviewRunning {

	static id = 'review.focusTask';
	static label = 'Focus a Task';
	static description = 'Go to a date inside one task, select what it touches and frame it.';

	/** @param {ReviewFocusTaskArgs} args */
	execute( { task }, { tool } ) {

		const player = tool.Review.player();
		const entry = player.timeline.tasks.find( ( item ) => item.id === task );
		if ( ! entry ) throw new BonsaiError( 'NOT_FOUND', `task ${ task } is not in the review` );
		player.focusTask( entry );

	}

}

/**
 * @typedef {object} ReviewSelectElementsArgs
 * @property {Ids} guids IFC GlobalIds
 * @property {string} [label] What they are, for the status line
 */
class ReviewSelectElements extends ReviewRunning {

	static id = 'review.selectElements';
	static label = 'Select Review Elements';
	static description = 'Select and frame elements of the reviewed model.';

	/** @param {ReviewSelectElementsArgs} args */
	execute( { guids, label }, { tool } ) {

		tool.Review.player().showGuids( guids, label );

	}

}

/**
 * @typedef {object} ReviewRestoreMomentArgs
 * @property {string} moment The id of a moment, as review.capture returns it
 */
class ReviewRestoreMoment extends ReviewRunning {

	static id = 'review.restoreMoment';
	static label = 'Go Back to a Moment';
	static description = 'Go back to the date, view and look of a moment.';

	/** @param {ReviewRestoreMomentArgs} args */
	execute( { moment }, { tool } ) {

		const player = tool.Review.player();
		const found = player.moments.find( ( entry ) => entry.id === moment );
		if ( ! found ) throw new BonsaiError( 'NOT_FOUND', `no moment ${ moment }` );
		return player.restore( found );

	}

}

/**
 * @typedef {object} ReviewRenameMomentArgs
 * @property {string} moment The id of a moment, as review.capture returns it
 * @property {string} label The new name
 */
class ReviewRenameMoment extends ReviewRunning {

	static id = 'review.renameMoment';
	static label = 'Rename a Moment';
	static description = 'Give a moment another name.';

	/** @param {ReviewRenameMomentArgs} args */
	execute( { moment, label }, { tool } ) {

		tool.Review.player().renameMoment( moment, String( label ?? '' ).trim() );

	}

}

/**
 * @typedef {object} ReviewRemoveMomentArgs
 * @property {string} moment The id of a moment, as review.capture returns it
 */
class ReviewRemoveMoment extends ReviewRunning {

	static id = 'review.removeMoment';
	static label = 'Forget a Moment';
	static description = 'Remove a moment.';

	/** @param {ReviewRemoveMomentArgs} args */
	execute( { moment }, { tool } ) {

		tool.Review.player().removeMoment( moment );

	}

}

class ReviewLoadDemo extends Operation {

	static id = 'review.loadDemo';
	static label = 'Open the 4D/5D Demo Project';
	static description = 'Load the demo project that has a 4D and 5D schedule.';

	execute( args, { ops, signals } ) {

		signals.emit( 'panelRequested', { panel: 'review-panel' } );
		return ops.run( 'model.load', { source: DEMO_URL } );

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

