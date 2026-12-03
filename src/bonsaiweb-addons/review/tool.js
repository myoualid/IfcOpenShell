// This file was generated with the assistance of an AI coding tool.
//
// bonsai.tool.Review: the functions of Review (Review.js), the player of the
// session (engine.js, made here on the first call) and the load of a schedule
// into it. The work schedule and the cost schedule default to the active
// ones of tool.Sequence and tool.Cost (Planning and Costing, which Review
// requires).

import { Review } from './Review.js';
import { ReviewEngine } from './engine.js';

export class ReviewTool extends Review {

	// The player of the session: play, seek, capture, film.
	static player() {

		this.engine ??= new ReviewEngine( this.bonsai );
		return this.engine;

	}

	// The tools that Review.timeline reads with.
	static tools() {

		const { Sequence, Cost } = this.bonsai.tool;
		return { Sequence, Cost };

	}

	// What a timeline reads: options.model, .schedule (an IfcWorkSchedule
	// id) and .cost (an IfcCostSchedule id, 0 for none). What is left out is
	// the active work schedule, and the active cost schedule of that model.
	static source( options = {} ) {

		const { Sequence, Cost, Ifc } = this.bonsai.tool;
		const model = Sequence.model( options );
		const schedule = Ifc.byId( model, options.schedule ?? Sequence.state().schedule, 'IfcWorkSchedule' );
		const active = Cost.state();
		const costId = options.cost ?? ( active.model === model ? active.schedule : 0 );
		const cost = costId ? Ifc.byId( model, costId, 'IfcCostSchedule' ) : null;
		return { model, schedule, cost };

	}

	// The timeline of these options, or null when there is no work schedule.
	static timelineOf( options ) {

		const { model, schedule, cost } = this.source( options );
		return schedule ? this.timeline( this.bonsai.tool.Ifc.get( model ), schedule, cost, this.tools() ) : null;

	}

	// LOADING

	// True while a load runs.
	static isStarting() {

		return Boolean( this.player().loading );

	}

	// Loads the active schedule into the player. One load at a time per
	// session: a second request while one runs shares it.
	static start() {

		const player = this.player();
		player.loading ??= this.loadActive().finally( () => ( player.loading = null ) );
		return player.loading;

	}

	// The Gantt's active schedule (else the first), priced by the cost
	// module's schedule of the same model (else its first).
	static async loadActive() {

		const player = this.player();
		const { Sequence, Cost, Ifc, Models } = this.bonsai.tool;
		const sequence = Sequence.state();
		const cost = Cost.state();
		const models = Models.list();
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

			timeline = this.timeline( Ifc.get( model ), Ifc.byId( model, schedule, 'IfcWorkSchedule' ), costSchedule ? Ifc.byId( model, costSchedule, 'IfcCostSchedule' ) : null, this.tools() );

		} catch ( error ) {

			player.status( `The schedule could not be read: ${ error?.message || error }` );
			throw error;

		}

		player.scheduleKey = `${ model }:${ schedule }`;
		const modelName = Models.get( model )?.name ?? '';
		try {

			await player.load( timeline, { modelId: model, modelName } );

		} catch ( error ) {

			player.status( error?.message || String( error ) );
			throw error;

		}

	}

}
