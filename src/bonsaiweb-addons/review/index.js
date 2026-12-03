// This file was generated with the assistance of an AI coding tool.
//
// 4D/5D Review: plays the work schedule and the cost schedule on the model.
// Moments, checks, stills and film. Needs Planning and Costing. The moments
// are saved in the project (doc.plugins.review).

import { definePlugin, typed } from '@aeco-dev/bonsaiweb';
import operations from './operations.js';
import params from './params.js';
import { ReviewTool } from './tool.js';

export default definePlugin( {
	id: 'review',
	name: '4D/5D Review',
	version: '0.1.0',
	description: 'Plays the work schedule and cost schedule on the model: moments, checks, stills and film. Needs the Planning and Costing plugins.',
	operations: typed( operations, params ),
	doc: { version: 1, initial: { moments: {} } },
	// Installed after Planning and Costing; without them, not installed.
	requires: [ 'sequence', 'cost' ],
	// bonsai.tool.Review: the timeline, compareAt (Planning compares a
	// baseline with it when Review is loaded) and the player of this
	// session, which the tool makes and keeps.
	tools: { Review: ReviewTool },
	setup,
	ui: () => import( './ui.js' ),
	ribbon: {
		tab: 'Review',
		tabName: '4D/5D Review',
		groups: [
			{ name: 'Review', tab: 'Planning', buttons: [
				{ operation: 'review.play', label: 'Play 4D', icon: 'play_circle' },
				{ panel: 'plan-review', label: 'Plan review', icon: 'view_timeline' },
			] },
			{ name: 'Review', buttons: [
				{ panel: 'sequence-panel', label: 'Gantt', icon: 'view_timeline' },
				{ panel: 'review-panel', label: 'Moments & checks', icon: 'movie' },
				{ operation: 'review.play', label: 'Play', icon: 'play_circle' },
				{ operation: 'review.loadDemo', label: 'Demo project', icon: 'apartment' },
			] },
			{ name: 'Share', buttons: [
				{ operation: 'review.capture', label: 'Moment', icon: 'add_a_photo' },
				{ action: 'review.compare', label: 'Compare', icon: 'compare' },
				{ operation: 'review.exportStill', label: 'Still', icon: 'image' },
				{ operation: 'review.record', label: 'Film', icon: 'videocam' },
			] },
			{ name: 'Data', buttons: [
				{ panel: 'cost-panel', label: 'Cost sheet', icon: 'payments' },
				{ operation: 'review.exit', label: 'Exit review', icon: 'logout' },
			] },
		],
	},
} );

// SESSION

// What the player reports becomes bonsai.plugins.session( 'review' ), so the
// Gantt, its Review dialog and the review panel follow one review:
//   { active, playing, t, start, finish, scheduleId, options, timeline, moments, status }
// Each player change writes only what it changed. Returns the cleanup.
const PLAYER_CHANGES = {
	load: ( player ) => ( { timeline: player.timeline } ),
	time: ( player ) => ( { t: player.t } ),
	play: ( player ) => ( { playing: player.playing } ),
	options: ( player ) => ( { options: { ...player.options } } ),
	moments: ( player ) => ( { moments: [ ...player.moments ] } ),
	status: ( player, message ) => ( { status: message ?? '' } ),
};

function setup( bonsai ) {

	const player = bonsai.tool.Review.player();
	const reload = () => bonsai.tool.Review.start().catch( () => { /* reported on the status line */ } );
	const offs = [
		// Every model closed: the review ends.
		bonsai.state.subscribe( ( state ) => state.session.models.length === 0, ( empty ) => empty && player.exit() ),
		// A model was edited (a schedule, or undo): replay it, at the same date.
		bonsai.state.subscribe( ( state ) => state.session.models, ( models ) => {

			if ( player.active && models.length ) reload();

		} ),
		// The Gantt picked another schedule while reviewing: follow it.
		bonsai.state.subscribe( ( state ) => state.session.plugins.sequence, ( sequence ) => {

			if ( player.active && sequence?.schedule && `${ sequence.model }:${ sequence.schedule }` !== player.scheduleKey ) reload();

		} ),
		...Object.entries( PLAYER_CHANGES ).map( ( [ change, read ] ) => player.on( change, ( payload ) => bonsai.plugins.setSession( 'review', {
			active: player.active,
			scheduleId: player.timeline?.schedule.id ?? 0,
			start: player.timeline?.start ?? null,
			finish: player.timeline?.finish ?? null,
			...read( player, payload ),
		} ) ) ),
	];
	return () => {

		player.exit();
		for ( const off of offs ) off();

	};

}
