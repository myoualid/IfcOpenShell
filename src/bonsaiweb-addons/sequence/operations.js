// This file was generated with the assistance of an AI coding tool.
//
// sequence.* operations. The active model, work schedule and task are
// bonsai.plugins.session( 'sequence' ).model, .schedule and .task (STEP
// ids); every operation works on them unless its options name others.
// Operations that change the IFC file count as an edit of the model, so a
// save writes it and the panels, which watch the models, read it again. Authoring operations carry the logic of
// Bonsai's core/sequence.py and call Sequence for each step. Their IFC
// changes are undoable: each run is an ifcopenshell transaction (see
// src/core/operations.js).

import { BonsaiError, Operation } from '@aeco-dev/bonsaiweb';

// The operations of the plugin. What one acts on is options.model, .schedule
// and .task when given, else the active ones: tool.Sequence.model( options ) and the
// other lookups of tool.js.
class SequenceOperator extends Operation {}

// STATE

// Make a model, schedule and task active: options.model, .schedule, .task
// (a task of 0 clears it), and .baseline, the baseline the Gantt compares
// the schedule with (0 for none). With options.show, also show the Gantt.
/**
 * @typedef {object} SequenceActivateArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceActivate extends SequenceOperator {

	static id = 'sequence.activate';
	static label = 'Activate Schedule or Task';
	static description = 'Make a model, work schedule and task the active ones that the other Sequence operators work on. With show, also open the Gantt chart.';

	/** @param {SequenceActivateArgs} args */
	execute( { options }, { tool, events } ) {

		const changes = {};
		for ( const key of [ 'model', 'schedule', 'task', 'baseline' ] ) {

			if ( options[ key ] !== undefined ) changes[ key ] = options[ key ];

		}

		tool.Sequence.activate( changes );
		if ( options.show ) events.emit( 'panelRequested', { panel: 'sequence-panel' } );
		return;

	}

}

// READ

class SequenceSchedules extends Operation {

	static id = 'sequence.schedules';
	static label = 'Work Schedules';
	static description = 'The work schedules of every loaded model.';
	static kind = 'query';

	execute( args, { tool } ) {

		return tool.Sequence.schedules( tool.Models.list() );

	}

}

/**
 * @typedef {object} SequenceTasksArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceTasks extends SequenceOperator {

	static id = 'sequence.tasks';
	static label = 'Work Schedule Tasks';
	static description = 'The tasks of a work schedule, as table rows.';
	static kind = 'query';

	/** @param {SequenceTasksArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Sequence.schedule( options ) );

	}

	/** @param {SequenceTasksArgs} args */
	execute( { options }, { tool } ) {

		return tool.Sequence.taskRows( tool.Sequence.schedule( options ) );

	}

}

// The baselines of the active (or options.schedule) planned schedule.
/**
 * @typedef {object} SequenceBaselinesArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceBaselines extends SequenceOperator {

	static id = 'sequence.baselines';
	static label = 'Baselines';
	static description = 'The baselines of the active work schedule.';
	static kind = 'query';

	/** @param {SequenceBaselinesArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Sequence.schedule( options ) );

	}

	/** @param {SequenceBaselinesArgs} args */
	execute( { options }, { tool } ) {

		return tool.Sequence.baselines( tool.Sequence.schedule( options ) );

	}

}

// A baseline's dates by planned task id: options.baseline, else the one
// the Gantt compares with.
/**
 * @typedef {object} SequenceBaselineDatesArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceBaselineDates extends SequenceOperator {

	static id = 'sequence.baselineDates';
	static label = 'Baseline Dates';
	static description = 'A baseline dates by planned task id: options.baseline, else the one the Gantt compares with.';
	static kind = 'query';

	/** @param {SequenceBaselineDatesArgs} args */
	poll( { options }, { tool } ) {

		return tool.Sequence.baseline( options )?.PredefinedType === 'BASELINE';

	}

	/** @param {SequenceBaselineDatesArgs} args */
	execute( { options }, { tool } ) {

		return tool.Sequence.baselineDates( tool.Sequence.baseline( options ) );

	}

}

/**
 * @typedef {object} SequenceTaskDetailsArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceTaskDetails extends SequenceOperator {

	static id = 'sequence.taskDetails';
	static label = 'Task Details';
	static description = 'One task: its attributes, task time, predecessors and products.';
	static kind = 'query';

	/** @param {SequenceTaskDetailsArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Sequence.task( options ) );

	}

	/** @param {SequenceTaskDetailsArgs} args */
	execute( { options }, { tool } ) {

		return tool.Sequence.taskDetails( tool.Sequence.task( options ) );

	}

}

/**
 * @typedef {object} SequenceProductTasksArgs
 * @property {object} [pick] A pick, as bonsai.state.get().session.active gives it.
 * @property {number} [pick.objectId]
 * @property {string} [pick.guid] IFC GlobalId
 * @property {string} [pick.modelId] the model id
 */
class SequenceProductTasks extends Operation {

	static id = 'sequence.productTasks';
	static label = 'Tasks for Selection';
	static description = 'The tasks that build, use or demolish a product. Without a pick it uses the active object.';
	static kind = 'query';

	/** @param {SequenceProductTasksArgs} args */
	execute( { pick }, { tool, state } ) {

		const target = pick ?? state.get().session.active;
		const product = tool.Ifc.byGuid( target?.modelId, target?.guid );
		const result = product ? tool.Sequence.productTasks( product ) : { outputs: [], inputs: [] };
		return result;

	}

}

// The products selected in the viewport, in the active model (or
// options.model): [ { guid, name, type } ]. The task dialog stages them.
/**
 * @typedef {object} SequenceSelectedProductsArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceSelectedProducts extends SequenceOperator {

	static id = 'sequence.selectedProducts';
	static label = 'Selected Products for Tasks';
	static description = 'The products selected in the viewport, in the active model: { guid, name, type }.';
	static kind = 'query';

	/** @param {SequenceSelectedProductsArgs} args */
	async execute( { options }, { tool } ) {

		const result = [];
		for ( const guid of await tool.Viewer.selectedGuids( tool.Sequence.model( options ) ) ) {

			const product = tool.Ifc.byGuid( tool.Sequence.model( options ), guid );
			if ( product?.isA( 'IfcProduct' ) ) result.push( { guid, name: product.Name ?? '', type: product.isA() } );

		}

		return result;

	}

}

// Select what a task builds and uses; with options.isolate, hide everything
// else. A summary task selects the products of all its subtasks.
/**
 * @typedef {object} SequenceSelectTaskArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceSelectTask extends SequenceOperator {

	static id = 'sequence.selectTask';
	static label = 'Select Task Products';
	static description = 'Select the products of a task, with those of its nested tasks. With options.isolate, hide everything else.';

	/** @param {SequenceSelectTaskArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Viewer.api() && tool.Sequence.task( options ) );

	}

	/** @param {SequenceSelectTaskArgs} args */
	async execute( { options }, { tool } ) {

		const viewer = tool.Viewer.api();
		const { outputs, inputs } = tool.Sequence.taskProducts( tool.Sequence.task( options ), { recursive: true } );
		const guids = [ ...new Set( [ ...outputs, ...inputs ] ) ];
		const ids = await tool.Viewer.objectIds( tool.Sequence.model( options ), guids );
		viewer.setSelection( ids );
		if ( ids.length && options.isolate ) {

			viewer.isolateSelected();

		}

		if ( ids.length && ( options.frame || options.isolate ) ) viewer.frameSelection();
		return { ids, products: guids.length, outputs: outputs.length, inputs: inputs.length };

	}

}

// AUTHORING: WORK SCHEDULES

/**
 * @typedef {object} SequenceAddWorkScheduleArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceAddWorkSchedule extends SequenceOperator {

	static id = 'sequence.addWorkSchedule';
	static label = 'Add Work Schedule';
	static description = 'Add a work schedule to the model. Returns its id.';

	/** @param {SequenceAddWorkScheduleArgs} args */
	poll( { options }, { tool } ) {

		const target = { ...options, model: tool.Sequence.model( options ) ?? tool.Sequence.liveModel() };
		return Boolean( tool.Sequence.file( target ) );

	}

	/** @param {SequenceAddWorkScheduleArgs} args */
	execute( { options }, { tool } ) {

		const target = { ...options, model: tool.Sequence.model( options ) ?? tool.Sequence.liveModel() };
		const { name = 'Work schedule', predefinedType = 'PLANNED' } = target;
		const schedule = tool.Sequence.addWorkSchedule( tool.Sequence.file( target ), { name, predefinedType } );
		tool.Sequence.activate( { model: tool.Sequence.model( target ), schedule: schedule.id(), task: 0 } );
		tool.Sequence.changed( target );
		return schedule.id();

	}

}

/**
 * @typedef {object} SequenceEditWorkScheduleArgs
 * @property {object} attributes The IFC attributes to set, by name.
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceEditWorkSchedule extends SequenceOperator {

	static id = 'sequence.editWorkSchedule';
	static label = 'Edit Work Schedule';
	static description = 'Change attributes of a work schedule.';

	/** @param {SequenceEditWorkScheduleArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Sequence.schedule( options ) );

	}

	/** @param {SequenceEditWorkScheduleArgs} args */
	execute( { options, attributes }, { tool } ) {

		tool.Sequence.editWorkSchedule( tool.Sequence.file( options ), tool.Sequence.schedule( options ), attributes );
		tool.Sequence.changed( options );
		return;

	}

}

/**
 * @typedef {object} SequenceRemoveWorkScheduleArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceRemoveWorkSchedule extends SequenceOperator {

	static id = 'sequence.removeWorkSchedule';
	static label = 'Remove Work Schedule';
	static description = 'Delete a work schedule with its tasks.';

	/** @param {SequenceRemoveWorkScheduleArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Sequence.schedule( options ) );

	}

	/** @param {SequenceRemoveWorkScheduleArgs} args */
	execute( { options }, { tool } ) {

		const id = tool.Sequence.schedule( options ).id();
		tool.Sequence.removeWorkSchedule( tool.Sequence.file( options ), tool.Sequence.schedule( options ) );
		if ( tool.Sequence.state().schedule === id ) tool.Sequence.activate( { schedule: 0, task: 0 } );
		tool.Sequence.changed( options );
		return;

	}

}

// AUTHORING: TASKS

// Where the new task goes: options.parent (a task id); else options
// .placement 'child' (under the active task) or 'sibling' (the default:
// next to the active task, under its parent); a root task of the schedule
// when there is no parent.
/**
 * @typedef {object} SequenceAddTaskArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceAddTask extends SequenceOperator {

	static id = 'sequence.addTask';
	static label = 'Add Task';
	static description = 'Add a task to a work schedule, or under another task. Returns its id.';

	parent( options, tool ) {

		if ( options.parent ) return tool.Ifc.byId( tool.Sequence.model( options ), options.parent, 'IfcTask' );
		const active = tool.Sequence.task( options );
		if ( ! active ) return null;
		if ( options.placement === 'child' ) return active;
		const parent = active.Nests?.[ 0 ]?.RelatingObject;
		return parent?.isA( 'IfcTask' ) ? parent : null;

	}

	/** @param {SequenceAddTaskArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( options.parent ? this.parent( options, tool ) : this.parent( options, tool ) || tool.Sequence.schedule( options ) );

	}

	/** @param {SequenceAddTaskArgs} args */
	execute( { options }, { tool } ) {

		const { name = 'New task', identification = null } = options;
		const parentTask = this.parent( options, tool );
		const task = tool.Sequence.addTask( tool.Sequence.file( options ), { workSchedule: parentTask ? null : tool.Sequence.schedule( options ), parentTask, name, identification } );
		tool.Sequence.activate( { task: task.id() } );
		tool.Sequence.changed( options );
		return task.id();

	}

}

/**
 * @typedef {object} SequenceEditTaskArgs
 * @property {object} attributes The IFC attributes to set, by name.
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceEditTask extends SequenceOperator {

	static id = 'sequence.editTask';
	static label = 'Edit Task';
	static description = 'Change attributes of a task.';

	/** @param {SequenceEditTaskArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Sequence.task( options ) );

	}

	/** @param {SequenceEditTaskArgs} args */
	execute( { options, attributes }, { tool } ) {

		tool.Sequence.editTask( tool.Sequence.file( options ), tool.Sequence.task( options ), attributes );
		tool.Sequence.changed( options );
		return;

	}

}

/**
 * @typedef {object} SequenceRemoveTaskArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceRemoveTask extends SequenceOperator {

	static id = 'sequence.removeTask';
	static label = 'Remove Task';
	static description = 'Delete a task with its nested tasks.';

	/** @param {SequenceRemoveTaskArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Sequence.task( options ) );

	}

	/** @param {SequenceRemoveTaskArgs} args */
	execute( { options }, { tool } ) {

		const task = tool.Sequence.task( options );
		const id = task.id();
		const parent = task.Nests?.[ 0 ]?.RelatingObject;
		tool.Sequence.removeTask( tool.Sequence.file( options ), task );
		if ( tool.Sequence.state().task === id ) tool.Sequence.activate( { task: parent?.isA( 'IfcTask' ) ? parent.id() : 0 } );
		tool.Sequence.changed( options );
		return;

	}

}

// ScheduleStart / ScheduleFinish / ScheduleDuration and the rest of
// IfcTaskTime. Like Bonsai, a task without a task time gets one first.
/**
 * @typedef {object} SequenceEditTaskTimeArgs
 * @property {object} attributes The IFC attributes to set, by name.
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceEditTaskTime extends SequenceOperator {

	static id = 'sequence.editTaskTime';
	static label = 'Edit Task Time';
	static description = 'Change the task time of a task: schedule start, finish, duration and the rest. A task without one gets one first.';

	/** @param {SequenceEditTaskTimeArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Sequence.task( options ) );

	}

	/** @param {SequenceEditTaskTimeArgs} args */
	execute( { options, attributes }, { tool } ) {

		const task = tool.Sequence.task( options );
		const taskTime = task.TaskTime ?? tool.Sequence.addTaskTime( tool.Sequence.file( options ), task );
		tool.Sequence.editTaskTime( tool.Sequence.file( options ), taskTime, attributes );
		tool.Sequence.changed( options );
		return;

	}

}

// Freeze the active PLANNED schedule as a baseline (options.name), and
// compare the schedule with it from now on. The result is its id.
/**
 * @typedef {object} SequenceCreateBaselineArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceCreateBaseline extends SequenceOperator {

	static id = 'sequence.createBaseline';
	static label = 'Create Baseline';
	static description = 'Freeze the active planned schedule as a baseline named options.name, and compare the schedule with it from now on. Returns its id.';

	/** @param {SequenceCreateBaselineArgs} args */
	poll( { options }, { tool } ) {

		return tool.Sequence.schedule( options )?.PredefinedType === 'PLANNED';

	}

	/** @param {SequenceCreateBaselineArgs} args */
	execute( { options }, { tool } ) {

		const count = tool.Sequence.baselines( tool.Sequence.schedule( options ) ).length;
		const day = new Date().toISOString().slice( 0, 10 );
		const name = options.name || `Baseline ${ count + 1 } — ${ day }`;
		const baseline = tool.Sequence.createBaseline( tool.Sequence.file( options ), tool.Sequence.schedule( options ), name );
		tool.Sequence.activate( { baseline: baseline.id() } );
		tool.Sequence.changed( options );
		return baseline.id();

	}

}

// What happened on site, on a work task (not a summary, whose progress is
// its subtasks'). attributes.actualStart / .actualFinish are 'YYYY-MM-DD'
// (null clears, undefined keeps), .completion is 0 to 1, .statusDate is
// the day progress was measured. Finishing completes the task, and starts
// it on its planned start if it had no actual start. Starting it again
// from nothing clears its finish and completion.
/**
 * @typedef {object} SequenceRecordProgressArgs
 * @property {object} attributes The IFC attributes to set, by name.
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceRecordProgress extends SequenceOperator {

	static id = 'sequence.recordProgress';
	static label = 'Record Progress';
	static description = 'Record the actual start, finish or completion of a task on a day.';

	/** @param {SequenceRecordProgressArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Sequence.task( options ) );

	}

	/** @param {SequenceRecordProgressArgs} args */
	execute( { attributes, options }, { tool } ) {

		const task = tool.Sequence.task( options );
		if ( task.IsNestedBy?.some( ( rel ) => rel.RelatedObjects?.some( ( child ) => child.isA( 'IfcTask' ) ) ) ) {

			throw new BonsaiError( 'NOT_ALLOWED', 'A summary task follows its subtasks: record progress on them.' );

		}

		const time = task.TaskTime;
		const day = ( value ) => value ? String( value ).slice( 0, 10 ) : null;
		const has = ( key ) => attributes[ key ] !== undefined;
		let start = has( 'actualStart' ) ? day( attributes.actualStart ) : day( time?.ActualStart );
		let finish = has( 'actualFinish' ) ? day( attributes.actualFinish ) : day( time?.ActualFinish );
		let completion = has( 'completion' ) ? attributes.completion : ( time?.Completion ?? null );
		if ( ! has( 'completion' ) && completion > 1 ) completion /= 100;
		const statusDate = day( attributes.statusDate );

		if ( has( 'actualStart' ) && ! start ) {

			finish = null;
			completion = null;

		}

		if ( completion !== null ) completion = Math.min( 1, Math.max( 0, Number( completion ) || 0 ) );
		if ( has( 'completion' ) && completion === 1 && ! finish ) finish = statusDate;
		if ( has( 'completion' ) && completion !== null && completion < 1 && ! has( 'actualFinish' ) ) finish = null;
		if ( ( finish || completion > 0 ) && ! start ) {

			const planned = day( time?.ScheduleStart );
			const until = finish || statusDate;
			start = planned && ( ! until || planned <= until ) ? planned : until;

		}

		if ( finish ) completion = 1;
		else if ( has( 'actualFinish' ) && completion === 1 ) completion = null;
		if ( start && finish && finish < start ) {

			throw new BonsaiError( 'NOT_ALLOWED', 'The actual finish is before the actual start.' );

		}

		const changes = {
			ActualStart: start ? `${ start }T09:00:00` : null,
			ActualFinish: finish ? `${ finish }T17:00:00` : null,
			Completion: completion,
		};
		if ( statusDate ) changes.StatusTime = `${ statusDate }T17:00:00`;
		tool.Sequence.editTaskTime( tool.Sequence.file( options ), time ?? tool.Sequence.addTaskTime( tool.Sequence.file( options ), task ), changes );
		tool.Sequence.changed( options );
		return { actualStart: start, actualFinish: finish, completion };

	}

}

// Assign products to the task: options.kind 'outputs' (it builds them,
// the default) or 'inputs' (it uses them). options.guids, else the
// viewport selection in the task's model. The result is how many products
// were found.
/**
 * @typedef {object} SequenceAssignProductsArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceAssignProducts extends SequenceOperator {

	static id = 'sequence.assignProducts';
	static label = 'Assign Selection to Task';
	static description = 'Assign the products selected in the viewport, or options.guids, to a task as outputs. Returns how many.';
	static assign = true;

	/** @param {SequenceAssignProductsArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Sequence.task( options ) );

	}

	/** @param {SequenceAssignProductsArgs} args */
	async execute( { options }, { tool } ) {

		const guids = options.guids ?? await tool.Viewer.selectedGuids( tool.Sequence.model( options ) );
		const assign = this.constructor.assign;
		const inputs = options.kind === 'inputs';
		const task = tool.Sequence.task( options );
		let count = 0;
		for ( const guid of new Set( guids ) ) {

			const product = tool.Ifc.byGuid( tool.Sequence.model( options ), guid );
			if ( ! product?.isA( 'IfcProduct' ) ) continue;
			count ++;
			if ( inputs && assign ) tool.Sequence.assignInput( tool.Sequence.file( options ), task, product );
			else if ( inputs ) tool.Sequence.unassignInput( tool.Sequence.file( options ), task, product );
			else if ( assign ) tool.Sequence.assignOutput( tool.Sequence.file( options ), task, product );
			else tool.Sequence.unassignOutput( tool.Sequence.file( options ), task, product );

		}

		if ( count ) tool.Sequence.changed( options );
		return count;

	}

}

/**
 * @typedef {object} SequenceUnassignProductsArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceUnassignProducts extends SequenceAssignProducts {

	static id = 'sequence.unassignProducts';
	static label = 'Unassign Selection from Task';
	static description = 'Remove the products selected in the viewport, or options.guids, from a task. Returns how many.';
	static assign = false;

}

// AUTHORING: SEQUENCE LINKS

// `predecessor` (a task id) comes before the task.
/**
 * @typedef {object} SequenceAssignPredecessorArgs
 * @property {number} predecessor the STEP id of the task that comes first
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceAssignPredecessor extends SequenceOperator {

	static id = 'sequence.assignPredecessor';
	static label = 'Assign Predecessor';
	static description = 'Make a task wait for another one.';

	// The predecessor task; `predecessor` is its STEP id.
	/** @param {SequenceAssignPredecessorArgs} args */
	poll( { options, predecessor }, { tool } ) {

		return Boolean( tool.Sequence.task( options ) && tool.Sequence.entity( options, predecessor, 'IfcTask' ) );

	}

	/** @param {SequenceAssignPredecessorArgs} args */
	execute( { predecessor, options }, { tool } ) {

		const task = tool.Sequence.task( options );
		const first = tool.Sequence.entity( options, predecessor, 'IfcTask' );
		if ( task.id() === first.id() ) throw new BonsaiError( 'NOT_ALLOWED', 'A task cannot precede itself.' );
		tool.Sequence.assignSequence( tool.Sequence.file( options ), first, task, options.sequenceType ?? 'FINISH_START' );
		if ( options.lagDays ) {

			const rel = tool.Sequence.findSequence( task, first.id(), options.sequenceType ?? 'FINISH_START' );
			if ( rel ) tool.Sequence.setLag( tool.Sequence.file( options ), rel, options.lagDays );

		}

		tool.Sequence.changed( options );
		return;

	}

}

/**
 * @typedef {object} SequenceUnassignPredecessorArgs
 * @property {number} predecessor the STEP id of the task that comes first
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceUnassignPredecessor extends SequenceAssignPredecessor {

	static id = 'sequence.unassignPredecessor';
	static label = 'Unassign Predecessor';
	static description = 'Remove the link that makes a task wait for another one.';

	/** @param {SequenceUnassignPredecessorArgs} args */
	execute( { options, predecessor }, { tool } ) {

		tool.Sequence.unassignSequence( tool.Sequence.file( options ), tool.Sequence.entity( options, predecessor, 'IfcTask' ), tool.Sequence.task( options ) );
		tool.Sequence.changed( options );
		return;

	}

}

// The schema columns the Gantt may show: IfcTask / IfcTaskTime scalar
// attributes of the active schedule's schema. See tool.Sequence.
/**
 * @typedef {object} SequenceTaskColumnsArgs
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceTaskColumns extends SequenceOperator {

	static id = 'sequence.taskColumns';
	static label = 'Task Columns';
	static description = 'The task columns that the Gantt chart may show: the scalar attributes of IfcTask and IfcTaskTime in the schema of the schedule.';
	static kind = 'query';

	/** @param {SequenceTaskColumnsArgs} args */
	poll( { options }, { tool } ) {

		return Boolean( tool.Sequence.schedule( options ) );

	}

	/** @param {SequenceTaskColumnsArgs} args */
	execute( { options }, { tool } ) {

		return tool.Sequence.taskColumns( tool.Sequence.schedule( options ) );

	}

}

// Change an existing link: options.sequenceType and / or options.lagDays
// (whole days, negative allowed; null clears the lag). The link is found
// by its predecessor and, when options.fromType is given, its old type —
// a pair of tasks may be linked twice with different types.
/**
 * @typedef {object} SequenceEditPredecessorArgs
 * @property {number} predecessor the STEP id of the task that comes first
 * @property {object} [options={}] Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.
 */
class SequenceEditPredecessor extends SequenceAssignPredecessor {

	static id = 'sequence.editPredecessor';
	static label = 'Edit Predecessor Link';
	static description = 'Change a link between tasks: options.sequenceType and options.lagDays.';

	/** @param {SequenceEditPredecessorArgs} args */
	execute( { options, predecessor }, { tool } ) {

		const rel = tool.Sequence.findSequence( tool.Sequence.task( options ), predecessor, options.fromType ?? null )
			?? tool.Sequence.findSequence( tool.Sequence.task( options ), predecessor );
		if ( ! rel ) throw new BonsaiError( 'NOT_FOUND', 'That link is no longer there.' );
		if ( options.sequenceType && options.sequenceType !== rel.SequenceType ) {

			tool.Sequence.editSequence( tool.Sequence.file( options ), rel, { SequenceType: options.sequenceType } );

		}

		if ( options.lagDays !== undefined ) tool.Sequence.setLag( tool.Sequence.file( options ), rel, options.lagDays );
		tool.Sequence.changed( options );
		return;

	}

}

export {
	SequenceActivate,
	SequenceAddTask,
	SequenceAddWorkSchedule,
	SequenceAssignPredecessor,
	SequenceAssignProducts,
	SequenceEditTask,
	SequenceBaselineDates,
	SequenceBaselines,
	SequenceCreateBaseline,
	SequenceEditTaskTime,
	SequenceEditWorkSchedule,
	SequenceProductTasks,
	SequenceRecordProgress,
	SequenceRemoveTask,
	SequenceRemoveWorkSchedule,
	SequenceSchedules,
	SequenceSelectTask,
	SequenceSelectedProducts,
	SequenceTaskColumns,
	SequenceEditPredecessor,
	SequenceTaskDetails,
	SequenceTasks,
	SequenceUnassignPredecessor,
	SequenceUnassignProducts,
};

export default [
	SequenceActivate,
	SequenceSchedules,
	SequenceTasks,
	SequenceTaskDetails,
	SequenceBaselines,
	SequenceBaselineDates,
	SequenceProductTasks,
	SequenceSelectTask,
	SequenceSelectedProducts,
	SequenceAddWorkSchedule,
	SequenceEditWorkSchedule,
	SequenceRemoveWorkSchedule,
	SequenceAddTask,
	SequenceEditTask,
	SequenceRemoveTask,
	SequenceEditTaskTime,
	SequenceCreateBaseline,
	SequenceRecordProgress,
	SequenceTaskColumns,
	SequenceAssignProducts,
	SequenceUnassignProducts,
	SequenceAssignPredecessor,
	SequenceEditPredecessor,
	SequenceUnassignPredecessor,
];

