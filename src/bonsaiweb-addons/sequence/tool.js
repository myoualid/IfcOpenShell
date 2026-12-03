// This file was generated with the assistance of an AI coding tool.
//
// bonsai.tool.Sequence: the functions of Sequence (Sequence.js) on entities
// it is given, and what the sequence.* operations and the planning panels
// act on. The active model, work schedule, task and baseline are the
// working state of the plugin (bonsai.plugins.session( 'sequence' )). Each
// lookup takes the options of an operation, { model, schedule, task,
// baseline } as STEP ids, and uses the active one for what is left out.

import { Sequence } from './Sequence.js';

export class SequenceTool extends Sequence {

	// { model, schedule, task, baseline }: the active ones.
	static state() {

		return this.bonsai.plugins.session( 'sequence' );

	}

	static model( options = {} ) {

		return options.model ?? this.state().model ?? null;

	}

	static file( options ) {

		return this.bonsai.tool.Ifc.get( this.model( options ) );

	}

	static schedule( options = {} ) {

		return this.bonsai.tool.Ifc.byId( this.model( options ), options.schedule ?? this.state().schedule, 'IfcWorkSchedule' );

	}

	static task( options = {} ) {

		return this.bonsai.tool.Ifc.byId( this.model( options ), options.task ?? this.state().task, 'IfcTask' );

	}

	static baseline( options = {} ) {

		return this.bonsai.tool.Ifc.byId( this.model( options ), options.baseline ?? this.state().baseline, 'IfcWorkSchedule' );

	}

	// An entity of the model of these options.
	static entity( options, id, ifcClass ) {

		return this.bonsai.tool.Ifc.byId( this.model( options ), id, ifcClass );

	}

	// The first model with a live IFC file: where a new schedule goes.
	static liveModel() {

		return this.bonsai.tool.Models.list().find( ( entry ) => entry.file )?.modelId ?? null;

	}

	// Moves the active model, schedule, task or baseline.
	static activate( changes ) {

		this.bonsai.plugins.setSession( 'sequence', changes );

	}

	// An edit of the model of these options: the panels read it again.
	static changed( options ) {

		this.bonsai.tool.Ifc.changed( this.model( options ) );

	}

	// What the panels draw. Each gives an empty value when the entity is not there.

	static tasks( options ) {

		const schedule = this.schedule( options );
		return schedule ? this.taskRows( schedule ) : [];

	}

	static columns( options ) {

		const schedule = this.schedule( options );
		return schedule ? this.taskColumns( schedule ) : { task: [], taskTime: [] };

	}

	static baselinesOf( options ) {

		const schedule = this.schedule( options );
		return schedule ? this.baselines( schedule ) : [];

	}

	static baselineDatesOf( options ) {

		const baseline = this.baseline( options );
		return baseline?.PredefinedType === 'BASELINE' ? this.baselineDates( baseline ) : null;

	}

	static details( options ) {

		const task = this.task( options );
		return task ? this.taskDetails( task ) : null;

	}

}
