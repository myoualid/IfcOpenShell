// This file was generated with the assistance of an AI coding tool.
//
// sequence.* commands. The active model, work schedule and task are
// bonsai.plugins.runtime( 'sequence' ).model, .schedule and .task (STEP
// ids); every command works on them unless its options name others.
// Commands that change that state emit scheduleActivated; commands that
// change the IFC file emit scheduleChanged and count as an edit of the
// model, so a save writes it. Authoring commands carry the logic of
// Bonsai's core/sequence.py and call Sequence for each step. Their IFC
// changes are undoable: each run is an ifcopenshell transaction (see
// src/core/commands.js).

import { Command } from '../../src/core/commands.js';
import { Sequence } from './Sequence.js';

const OPTIONS = { name: 'options', type: 'object', optional: true, description: 'Named options: model, and schedule, item or task as STEP ids, plus keys of this operator. What is left out is taken from the active ones.' };
const ATTRIBUTES = { name: 'attributes', type: 'object', description: 'The IFC attributes to set, by name.' };

// Resolves what a command acts on: options.model / .schedule / .task when
// given, else the active ones.
class SequenceOperator extends Command {

	constructor( bonsai, args ) {

		super( bonsai, args );
		this.options ??= {};
		this.attributes ??= {};

	}

	get state() {

		return this.bonsai.plugins.runtime( 'sequence' );

	}

	get model() {

		return this.options.model ?? this.state.model ?? null;

	}

	get file() {

		return this.bonsai.ifc.get( this.model );

	}

	get schedule() {

		return this.bonsai.ifc.byId( this.model, this.options.schedule ?? this.state.schedule, 'IfcWorkSchedule' );

	}

	get task() {

		return this.bonsai.ifc.byId( this.model, this.options.task ?? this.state.task, 'IfcTask' );

	}

	// Move the active state and tell the panels.
	activate( changes ) {

		Object.assign( this.state, changes );
		this.bonsai.emit( 'scheduleActivated', { module: 'sequence' } );

	}

	changed() {

		this.bonsai.models.touch( this.model );
		this.bonsai.emit( 'scheduleChanged', { module: 'sequence', modelId: this.model } );

	}

}

// STATE

// Make a model, schedule and task active: options.model, .schedule, .task
// (a task of 0 clears it), and .baseline, the baseline the Gantt compares
// the schedule with (0 for none). With options.show, also show the Gantt.
class SequenceActivate extends SequenceOperator {

	static id = 'sequence.activate';
	static label = 'Activate Schedule or Task';
	static description = 'Make a model, work schedule and task the active ones that the other Sequence operators work on. With show, also open the Gantt chart.';
	static params = [ OPTIONS ];

	execute() {

		const changes = {};
		for ( const key of [ 'model', 'schedule', 'task', 'baseline' ] ) {

			if ( this.options[ key ] !== undefined ) changes[ key ] = this.options[ key ];

		}

		this.activate( changes );
		if ( this.options.show ) this.bonsai.emit( 'scheduleActivated', { module: 'sequence', show: true } );
		return { status: 'FINISHED' };

	}

}

// READ

class SequenceSchedules extends Command {

	static id = 'sequence.schedules';
	static label = 'Work Schedules';
	static description = 'The work schedules of every loaded model.';
	static kind = 'query';

	execute() {

		return { status: 'FINISHED', result: Sequence.schedules( this.bonsai.models.list() ) };

	}

}

class SequenceTasks extends SequenceOperator {

	static id = 'sequence.tasks';
	static label = 'Work Schedule Tasks';
	static description = 'The tasks of a work schedule, as table rows.';
	static kind = 'query';
	static params = [ OPTIONS ];

	poll() {

		return Boolean( this.schedule );

	}

	execute() {

		return { status: 'FINISHED', result: Sequence.taskRows( this.schedule ) };

	}

}

// The baselines of the active (or options.schedule) planned schedule.
class SequenceBaselines extends SequenceOperator {

	static id = 'sequence.baselines';
	static label = 'Baselines';
	static description = 'The baselines of the active work schedule.';
	static kind = 'query';
	static params = [ OPTIONS ];

	poll() {

		return Boolean( this.schedule );

	}

	execute() {

		return { status: 'FINISHED', result: Sequence.baselines( this.schedule ) };

	}

}

// A baseline's dates by planned task id: options.baseline, else the one
// the Gantt compares with.
class SequenceBaselineDates extends SequenceOperator {

	static id = 'sequence.baselineDates';
	static label = 'Baseline Dates';
	static description = 'A baseline dates by planned task id: options.baseline, else the one the Gantt compares with.';
	static kind = 'query';
	static params = [ OPTIONS ];

	get baseline() {

		return this.bonsai.ifc.byId( this.model, this.options.baseline ?? this.state.baseline, 'IfcWorkSchedule' );

	}

	poll() {

		return this.baseline?.PredefinedType === 'BASELINE';

	}

	execute() {

		return { status: 'FINISHED', result: Sequence.baselineDates( this.baseline ) };

	}

}

class SequenceTaskDetails extends SequenceOperator {

	static id = 'sequence.taskDetails';
	static label = 'Task Details';
	static description = 'One task: its attributes, task time, predecessors and products.';
	static kind = 'query';
	static params = [ OPTIONS ];

	poll() {

		return Boolean( this.task );

	}

	execute() {

		return { status: 'FINISHED', result: Sequence.taskDetails( this.task ) };

	}

}

class SequenceProductTasks extends Command {

	static id = 'sequence.productTasks';
	static label = 'Tasks for Selection';
	static description = 'The tasks that build, use or demolish a product. Without a pick it uses the active object.';
	static kind = 'query';
	static params = [ { name: 'pick', type: 'object', optional: true, description: 'A pick, as bonsai.state.get().session.active gives it.', properties: { objectId: { type: 'number' }, guid: { type: 'string', description: 'IFC GlobalId' }, sourceId: { type: 'number', description: 'the model id' } } } ];

	constructor( bonsai, args ) {

		super( bonsai, args );
		if ( args.pick === undefined ) this.pick = bonsai.state.get().session.active;

	}

	execute() {

		const product = this.bonsai.ifc.byGuid( this.pick?.sourceId, this.pick?.guid );
		const result = product ? Sequence.productTasks( product ) : { outputs: [], inputs: [] };
		return { status: 'FINISHED', result };

	}

}

// The products selected in the viewport, in the active model (or
// options.model): [ { guid, name, type } ]. The task dialog stages them.
class SequenceSelectedProducts extends SequenceOperator {

	static id = 'sequence.selectedProducts';
	static label = 'Selected Products for Tasks';
	static description = 'The products selected in the viewport, in the active model: { guid, name, type }.';
	static kind = 'query';
	static params = [ OPTIONS ];

	async execute() {

		const result = [];
		for ( const guid of await this.bonsai.viewer.selectedGuids( this.model ) ) {

			const product = this.bonsai.ifc.byGuid( this.model, guid );
			if ( product?.isA( 'IfcProduct' ) ) result.push( { guid, name: product.Name ?? '', type: product.isA() } );

		}

		return { status: 'FINISHED', result };

	}

}

// Select what a task builds and uses; with options.isolate, hide everything
// else. A summary task selects the products of all its subtasks.
class SequenceSelectTask extends SequenceOperator {

	static id = 'sequence.selectTask';
	static label = 'Select Task Products';
	static description = 'Select the products of a task, with those of its nested tasks. With options.isolate, hide everything else.';
	static params = [ OPTIONS ];

	poll() {

		return Boolean( this.bonsai.viewer.api && this.task );

	}

	async execute() {

		const viewer = this.bonsai.viewer.api;
		const { outputs, inputs } = Sequence.taskProducts( this.task, { recursive: true } );
		const guids = [ ...new Set( [ ...outputs, ...inputs ] ) ];
		const ids = await this.bonsai.viewer.objectIds( this.model, guids );
		viewer.setSelection( ids );
		if ( ids.length && this.options.isolate ) {

			viewer.isolateSelected();
			this.bonsai.emit( 'visibilityChanged', { action: 'isolate', target: ids } );

		}

		if ( ids.length && ( this.options.frame || this.options.isolate ) ) viewer.frameSelection();
		return { status: 'FINISHED', result: { ids, products: guids.length, outputs: outputs.length, inputs: inputs.length } };

	}

}

// AUTHORING: WORK SCHEDULES

class SequenceAddWorkSchedule extends SequenceOperator {

	static id = 'sequence.addWorkSchedule';
	static label = 'Add Work Schedule';
	static description = 'Add a work schedule to the model. Returns its id.';
	static params = [ OPTIONS ];

	get model() {

		return this.options.model ?? this.state.model ?? this.bonsai.models.list().find( ( entry ) => entry.file )?.sourceId ?? null;

	}

	poll() {

		return Boolean( this.file );

	}

	execute() {

		const { name = 'Work schedule', predefinedType = 'PLANNED' } = this.options;
		const schedule = Sequence.addWorkSchedule( this.file, { name, predefinedType } );
		this.activate( { model: this.model, schedule: schedule.id(), task: 0 } );
		this.changed();
		return { status: 'FINISHED', result: schedule.id() };

	}

}

class SequenceEditWorkSchedule extends SequenceOperator {

	static id = 'sequence.editWorkSchedule';
	static label = 'Edit Work Schedule';
	static description = 'Change attributes of a work schedule.';
	static params = [ ATTRIBUTES, OPTIONS ];

	poll() {

		return Boolean( this.schedule );

	}

	execute() {

		Sequence.editWorkSchedule( this.file, this.schedule, this.attributes );
		this.changed();
		return { status: 'FINISHED' };

	}

}

class SequenceRemoveWorkSchedule extends SequenceOperator {

	static id = 'sequence.removeWorkSchedule';
	static label = 'Remove Work Schedule';
	static description = 'Delete a work schedule with its tasks.';
	static params = [ OPTIONS ];

	poll() {

		return Boolean( this.schedule );

	}

	execute() {

		const id = this.schedule.id();
		Sequence.removeWorkSchedule( this.file, this.schedule );
		if ( this.state.schedule === id ) this.activate( { schedule: 0, task: 0 } );
		this.changed();
		return { status: 'FINISHED' };

	}

}

// AUTHORING: TASKS

// Where the new task goes: options.parent (a task id); else options
// .placement 'child' (under the active task) or 'sibling' (the default:
// next to the active task, under its parent); a root task of the schedule
// when there is no parent.
class SequenceAddTask extends SequenceOperator {

	static id = 'sequence.addTask';
	static label = 'Add Task';
	static description = 'Add a task to a work schedule, or under another task. Returns its id.';
	static params = [ OPTIONS ];

	get parent() {

		if ( this.options.parent ) return this.bonsai.ifc.byId( this.model, this.options.parent, 'IfcTask' );
		const active = this.task;
		if ( ! active ) return null;
		if ( this.options.placement === 'child' ) return active;
		const parent = active.Nests?.[ 0 ]?.RelatingObject;
		return parent?.isA( 'IfcTask' ) ? parent : null;

	}

	poll() {

		return Boolean( this.options.parent ? this.parent : this.parent || this.schedule );

	}

	execute() {

		const { name = 'New task', identification = null } = this.options;
		const parentTask = this.parent;
		const task = Sequence.addTask( this.file, { workSchedule: parentTask ? null : this.schedule, parentTask, name, identification } );
		this.activate( { task: task.id() } );
		this.changed();
		return { status: 'FINISHED', result: task.id() };

	}

}

class SequenceEditTask extends SequenceOperator {

	static id = 'sequence.editTask';
	static label = 'Edit Task';
	static description = 'Change attributes of a task.';
	static params = [ ATTRIBUTES, OPTIONS ];

	poll() {

		return Boolean( this.task );

	}

	execute() {

		Sequence.editTask( this.file, this.task, this.attributes );
		this.changed();
		return { status: 'FINISHED' };

	}

}

class SequenceRemoveTask extends SequenceOperator {

	static id = 'sequence.removeTask';
	static label = 'Remove Task';
	static description = 'Delete a task with its nested tasks.';
	static params = [ OPTIONS ];

	poll() {

		return Boolean( this.task );

	}

	execute() {

		const task = this.task;
		const id = task.id();
		const parent = task.Nests?.[ 0 ]?.RelatingObject;
		Sequence.removeTask( this.file, task );
		if ( this.state.task === id ) this.activate( { task: parent?.isA( 'IfcTask' ) ? parent.id() : 0 } );
		this.changed();
		return { status: 'FINISHED' };

	}

}

// ScheduleStart / ScheduleFinish / ScheduleDuration and the rest of
// IfcTaskTime. Like Bonsai, a task without a task time gets one first.
class SequenceEditTaskTime extends SequenceOperator {

	static id = 'sequence.editTaskTime';
	static label = 'Edit Task Time';
	static description = 'Change the task time of a task: schedule start, finish, duration and the rest. A task without one gets one first.';
	static params = [ ATTRIBUTES, OPTIONS ];

	poll() {

		return Boolean( this.task );

	}

	execute() {

		const task = this.task;
		const taskTime = task.TaskTime ?? Sequence.addTaskTime( this.file, task );
		Sequence.editTaskTime( this.file, taskTime, this.attributes );
		this.changed();
		return { status: 'FINISHED' };

	}

}

// Freeze the active PLANNED schedule as a baseline (options.name), and
// compare the schedule with it from now on. The result is its id.
class SequenceCreateBaseline extends SequenceOperator {

	static id = 'sequence.createBaseline';
	static label = 'Create Baseline';
	static description = 'Freeze the active planned schedule as a baseline named options.name, and compare the schedule with it from now on. Returns its id.';
	static params = [ OPTIONS ];

	poll() {

		return this.schedule?.PredefinedType === 'PLANNED';

	}

	execute() {

		const count = Sequence.baselines( this.schedule ).length;
		const day = new Date().toISOString().slice( 0, 10 );
		const name = this.options.name || `Baseline ${ count + 1 } — ${ day }`;
		const baseline = Sequence.createBaseline( this.file, this.schedule, name );
		this.activate( { baseline: baseline.id() } );
		this.changed();
		return { status: 'FINISHED', result: baseline.id() };

	}

}

// What happened on site, on a work task (not a summary, whose progress is
// its subtasks'). attributes.actualStart / .actualFinish are 'YYYY-MM-DD'
// (null clears, undefined keeps), .completion is 0 to 1, .statusDate is
// the day progress was measured. Finishing completes the task, and starts
// it on its planned start if it had no actual start. Starting it again
// from nothing clears its finish and completion.
class SequenceRecordProgress extends SequenceOperator {

	static id = 'sequence.recordProgress';
	static label = 'Record Progress';
	static description = 'Record the actual start, finish or completion of a task on a day.';
	static params = [ ATTRIBUTES, OPTIONS ];

	poll() {

		return Boolean( this.task );

	}

	execute() {

		const task = this.task;
		if ( task.IsNestedBy?.some( ( rel ) => rel.RelatedObjects?.some( ( child ) => child.isA( 'IfcTask' ) ) ) ) {

			return { status: 'CANCELLED', message: 'A summary task follows its subtasks: record progress on them.' };

		}

		const time = task.TaskTime;
		const day = ( value ) => value ? String( value ).slice( 0, 10 ) : null;
		const has = ( key ) => this.attributes[ key ] !== undefined;
		let start = has( 'actualStart' ) ? day( this.attributes.actualStart ) : day( time?.ActualStart );
		let finish = has( 'actualFinish' ) ? day( this.attributes.actualFinish ) : day( time?.ActualFinish );
		let completion = has( 'completion' ) ? this.attributes.completion : ( time?.Completion ?? null );
		if ( ! has( 'completion' ) && completion > 1 ) completion /= 100;
		const statusDate = day( this.attributes.statusDate );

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

			return { status: 'CANCELLED', message: 'The actual finish is before the actual start.' };

		}

		const attributes = {
			ActualStart: start ? `${ start }T09:00:00` : null,
			ActualFinish: finish ? `${ finish }T17:00:00` : null,
			Completion: completion,
		};
		if ( statusDate ) attributes.StatusTime = `${ statusDate }T17:00:00`;
		Sequence.editTaskTime( this.file, time ?? Sequence.addTaskTime( this.file, task ), attributes );
		this.changed();
		return { status: 'FINISHED', result: { actualStart: start, actualFinish: finish, completion } };

	}

}

// Assign products to the task: options.kind 'outputs' (it builds them,
// the default) or 'inputs' (it uses them). options.guids, else the
// viewport selection in the task's model. The result is how many products
// were found.
class SequenceAssignProducts extends SequenceOperator {

	static id = 'sequence.assignProducts';
	static label = 'Assign Selection to Task';
	static description = 'Assign the products selected in the viewport, or options.guids, to a task as outputs. Returns how many.';
	static params = [ OPTIONS ];
	static assign = true;

	poll() {

		return Boolean( this.task );

	}

	async execute() {

		const guids = this.options.guids ?? await this.bonsai.viewer.selectedGuids( this.model );
		const assign = this.constructor.assign;
		const inputs = this.options.kind === 'inputs';
		const task = this.task;
		let count = 0;
		for ( const guid of new Set( guids ) ) {

			const product = this.bonsai.ifc.byGuid( this.model, guid );
			if ( ! product?.isA( 'IfcProduct' ) ) continue;
			count ++;
			if ( inputs && assign ) Sequence.assignInput( this.file, task, product );
			else if ( inputs ) Sequence.unassignInput( this.file, task, product );
			else if ( assign ) Sequence.assignOutput( this.file, task, product );
			else Sequence.unassignOutput( this.file, task, product );

		}

		if ( count ) this.changed();
		return { status: 'FINISHED', result: count };

	}

}

class SequenceUnassignProducts extends SequenceAssignProducts {

	static id = 'sequence.unassignProducts';
	static label = 'Unassign Selection from Task';
	static description = 'Remove the products selected in the viewport, or options.guids, from a task. Returns how many.';
	static assign = false;

}

// AUTHORING: SEQUENCE LINKS

// `predecessor` (a task id) comes before the task.
class SequenceAssignPredecessor extends SequenceOperator {

	static id = 'sequence.assignPredecessor';
	static label = 'Assign Predecessor';
	static description = 'Make a task wait for another one.';
	static params = [ { name: 'predecessor', type: 'number', description: 'the STEP id of the task that comes first' }, OPTIONS ];

	// The predecessor task; `predecessor` is its STEP id.
	get predecessorTask() {

		return this.bonsai.ifc.byId( this.model, this.predecessor, 'IfcTask' );

	}

	poll() {

		return Boolean( this.task && this.predecessorTask );

	}

	execute() {

		const task = this.task;
		const predecessor = this.predecessorTask;
		if ( task.id() === predecessor.id() ) return { status: 'CANCELLED', message: 'A task cannot precede itself.' };
		Sequence.assignSequence( this.file, predecessor, task, this.options.sequenceType ?? 'FINISH_START' );
		if ( this.options.lagDays ) {

			const rel = Sequence.findSequence( task, predecessor.id(), this.options.sequenceType ?? 'FINISH_START' );
			if ( rel ) Sequence.setLag( this.file, rel, this.options.lagDays );

		}

		this.changed();
		return { status: 'FINISHED' };

	}

}

class SequenceUnassignPredecessor extends SequenceAssignPredecessor {

	static id = 'sequence.unassignPredecessor';
	static label = 'Unassign Predecessor';
	static description = 'Remove the link that makes a task wait for another one.';

	execute() {

		Sequence.unassignSequence( this.file, this.predecessorTask, this.task );
		this.changed();
		return { status: 'FINISHED' };

	}

}

// The schema columns the Gantt may show: IfcTask / IfcTaskTime scalar
// attributes of the active schedule's schema. See tool.Sequence.
class SequenceTaskColumns extends SequenceOperator {

	static id = 'sequence.taskColumns';
	static label = 'Task Columns';
	static description = 'The task columns that the Gantt chart may show: the scalar attributes of IfcTask and IfcTaskTime in the schema of the schedule.';
	static kind = 'query';
	static params = [ OPTIONS ];

	poll() {

		return Boolean( this.schedule );

	}

	execute() {

		return { status: 'FINISHED', result: Sequence.taskColumns( this.schedule ) };

	}

}

// Change an existing link: options.sequenceType and / or options.lagDays
// (whole days, negative allowed; null clears the lag). The link is found
// by its predecessor and, when options.fromType is given, its old type —
// a pair of tasks may be linked twice with different types.
class SequenceEditPredecessor extends SequenceAssignPredecessor {

	static id = 'sequence.editPredecessor';
	static label = 'Edit Predecessor Link';
	static description = 'Change a link between tasks: options.sequenceType and options.lagDays.';

	execute() {

		const rel = Sequence.findSequence( this.task, this.predecessor, this.options.fromType ?? null )
			?? Sequence.findSequence( this.task, this.predecessor );
		if ( ! rel ) return { status: 'CANCELLED', message: 'That link is no longer there.' };
		if ( this.options.sequenceType && this.options.sequenceType !== rel.SequenceType ) {

			Sequence.editSequence( this.file, rel, { SequenceType: this.options.sequenceType } );

		}

		if ( this.options.lagDays !== undefined ) Sequence.setLag( this.file, rel, this.options.lagDays );
		this.changed();
		return { status: 'FINISHED' };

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

