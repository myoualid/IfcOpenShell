// This file was generated with the assistance of an AI coding tool.
//
// The Gantt's dialogs: task details and work schedule settings. Each one
// keeps its edits until Save, then runs the Sequence.* operators in order.

import { Button, FloatingDialog, InputDropdown, StackPanel, Text } from '@aeco-dev/gui';

import {
	confirmDialog,
	enumLabel,
	FormDialog,
	listLine,
	row,
	runSteps,
	section,
	stepFailure,
	suggestInput,
} from '../shared/dialog.js';
import {
	checkboxInput,
	dropdownInput,
	field,
	iconButton,
	plural,
	setButtonLabel,
	setDropdown,
	textButton,
	textInput,
} from '../shared/sheet.js';

const SCHEDULE_TYPES = [ 'PLANNED', 'ACTUAL', 'BASELINE', 'NOTDEFINED' ];
const TASK_TYPES = [
	'CONSTRUCTION', 'INSTALLATION', 'DEMOLITION', 'DISMANTLE', 'REMOVAL', 'RENOVATION', 'LOGISTIC', 'MOVE',
	'MAINTENANCE', 'OPERATION', 'ATTENDANCE', 'DISPOSAL', 'USERDEFINED', 'NOTDEFINED',
];
const STATUSES = [ 'NOTSTARTED', 'STARTED', 'COMPLETED', 'ONHOLD' ];
export const SEQUENCE_TYPES = [
	{ value: 'FINISH_START', label: 'Finish to start' },
	{ value: 'START_START', label: 'Start to start' },
	{ value: 'FINISH_FINISH', label: 'Finish to finish' },
	{ value: 'START_FINISH', label: 'Start to finish' },
];
const INDENT = ' ';

// Whole days of an ISO duration such as P5D or P2W, or '' for anything else.
export function durationDays( value ) {

	const match = /^P(?:(\d+)W)?(?:(\d+)D)?$/.exec( value || '' );
	if ( ! match || ( ! match[ 1 ] && ! match[ 2 ] ) ) return '';
	return String( Number( match[ 1 ] || 0 ) * 7 + Number( match[ 2 ] || 0 ) );

}

function taskLabel( task ) {

	return [ task.identification, task.name ].filter( Boolean ).join( '  ' ) || 'Unnamed task';

}

// Everything about one task, staged until Save.
export class TaskDialog {

	// onSaved( message ) reports what was done, for the sheet's status line.
	constructor( { bonsai, onSaved } ) {

		this.bonsai = bonsai;

		this.onSaved = onSaved;
		this.task = null;

		this.form = new FormDialog( {
			title: 'Task',
			icon: 'edit_calendar',
			width: '34rem',
			note: 'Nothing changes until you save.',
			onSave: () => this._save(),
			onDelete: () => this._remove(),
			deleteLabel: 'Delete task',
		} );

		this._identification = textInput( () => {}, { placeholder: 'e.g. A.1.2' } );
		this._name = textInput( () => {}, { placeholder: 'What is done' } );
		this._description = textInput( () => {}, { placeholder: 'Optional notes' } );
		this._type = dropdownInput( TASK_TYPES.map( ( value ) => ( { value, label: enumLabel( value ) } ) ), () => {} );
		this._status = suggestInput( `bonsai-task-status-${ Math.random().toString( 36 ).slice( 2 ) }`, STATUSES, 'e.g. Not started' );
		this._milestone = checkboxInput( 'Milestone (a point in time, no duration)', () => {} );

		this._start = textInput( () => {}, { type: 'date' } );
		this._finish = textInput( () => {}, { type: 'date' } );
		this._days = textInput( () => {}, { type: 'number', placeholder: 'days' } );
		this._days.dom.min = '1';
		this._datesNote = new Text( '' ).addClass( 'bonsai-dialog-note' );

		this._outputs = new StackPanel( { isVertical: true } ).addClass( 'bonsai-dialog-list' );
		this._inputs = new StackPanel( { isVertical: true } ).addClass( 'bonsai-dialog-list' );
		this._outputsTitle = new Text( '' ).addClass( 'bonsai-dialog-subheading' );
		this._inputsTitle = new Text( '' ).addClass( 'bonsai-dialog-subheading' );

		this._links = new StackPanel( { isVertical: true } ).addClass( 'bonsai-dialog-list' );
		this._linkPick = new InputDropdown();
		this._linkPick.dom.setAttribute( 'aria-label', 'Task that comes before' );
		this._linkType = dropdownInput( SEQUENCE_TYPES, () => {} );
		this._linkType.setValue( 'FINISH_START' );

		this.form.body.add(
			section( 'Task',
				row( field( 'Code', this._identification ).addClass( 'is-narrow' ), field( 'Name', this._name ) ),
				field( 'Notes', this._description ),
				row( field( 'Kind of work', this._type ), field( 'Status', this._status ) ),
				this._milestone,
			),
			section( 'Dates',
				row( field( 'Start', this._start ), field( 'Finish', this._finish ), field( 'Working days', this._days ).addClass( 'is-narrow' ) ),
				this._datesNote,
			),
			section( 'Elements',
				this._outputsTitle,
				this._outputs,
				row(
					textButton( 'Add selected', 'add_link', () => this._stageSelection( 'outputs' ), { title: 'Add the elements selected in the 3D view: this task builds them' } ),
					textButton( 'Show in 3D', 'center_focus_strong', () => this._show(), { title: 'Select and frame what this task builds and uses' } ),
				),
				this._inputsTitle,
				this._inputs,
				row( textButton( 'Add selected', 'add_link', () => this._stageSelection( 'inputs' ), { title: 'Add the elements selected in the 3D view: this task uses them' } ) ),
			),
			section( 'Depends on',
				this._links,
				row( this._linkPick, this._linkType, textButton( 'Add', 'add', () => this._stageLink() ) ),
			),
		);
		this.form.body.dom.append( this._status.list );

	}

	get isOpen() {

		return this.form.isOpen;

	}

	// Open on a task of the active schedule.
	open( taskId ) {

		const result = this.bonsai.run( 'sequence.taskDetails', { options: { task: taskId } } );
		if ( ! result?.result ) return false;
		this._load( result.result );
		this.form.open();
		return true;

	}

	_load( task ) {

		this.task = task;
		this.draft = {
			products: { outputs: { add: new Map(), remove: new Set() }, inputs: { add: new Map(), remove: new Set() } },
			links: { add: new Map(), remove: new Set() },
		};

		this.form.setTitle( taskLabel( task ) );
		this._identification.setValue( task.identification );
		this._name.setValue( task.name );
		this._description.setValue( task.description );
		this._type.setValue( task.predefinedType || 'NOTDEFINED' );
		this._status.setValue( task.status );
		this._milestone.box.setValue( task.isMilestone );

		this._start.setValue( task.time?.scheduleStart?.slice( 0, 10 ) ?? '' );
		this._finish.setValue( task.time?.scheduleFinish?.slice( 0, 10 ) ?? '' );
		const days = durationDays( task.time?.scheduleDuration );
		this._days.setValue( days );
		this._days.dom.placeholder = task.time?.scheduleDuration && ! days ? task.time.scheduleDuration : 'days';
		const hasDates = Boolean( task.time?.scheduleStart || task.time?.scheduleFinish );
		this._datesNote.setValue( task.hasChildren && ! hasDates
			? 'Its subtasks set its dates. Dates typed here belong to this task itself.'
			: 'A new start keeps the working days; a new finish changes them. Tasks that come after move along.' );

		this._renderProducts();
		this._renderLinks();

	}

	_renderProducts() {

		for ( const kind of [ 'outputs', 'inputs' ] ) {

			const list = kind === 'outputs' ? this._outputs : this._inputs;
			const staged = this.draft.products[ kind ];
			const existing = this.task[ kind ];
			const count = existing.length - staged.remove.size + staged.add.size;
			const title = kind === 'outputs' ? this._outputsTitle : this._inputsTitle;
			title.setValue( kind === 'outputs' ? `Builds ${ plural( count, 'element' ) }` : `Uses ${ plural( count, 'element' ) }` );

			list.clear();
			for ( const product of existing ) {

				const removed = staged.remove.has( product.guid );
				list.add( listLine( product.name || product.type, product.type, {
					state: removed ? 'removed' : '',
					action: removed
						? [ 'undo', 'Keep this element', () => staged.remove.delete( product.guid ) ]
						: [ 'close', 'Remove this element from the task', () => staged.remove.add( product.guid ) ],
					after: () => this._renderProducts(),
				} ) );

			}

			for ( const [ guid, label ] of staged.add ) {

				list.add( listLine( label, 'to add', {
					state: 'added',
					action: [ 'close', 'Do not add', () => staged.add.delete( guid ) ],
					after: () => this._renderProducts(),
				} ) );

			}

			if ( ! existing.length && ! staged.add.size ) {

				list.add( new Text( kind === 'outputs' ? 'Nothing yet. Select elements in the 3D view, then Add selected.' : 'None.' ).addClass( 'bonsai-dialog-empty' ) );

			}

		}

	}

	_renderLinks() {

		const staged = this.draft.links;
		this._links.clear();
		for ( const link of this.task.predecessors ) {

			const removed = staged.remove.has( link.id );
			this._links.add( listLine( taskLabel( link ), SEQUENCE_TYPES.find( ( type ) => type.value === link.sequenceType )?.label ?? link.sequenceType, {
				state: removed ? 'removed' : '',
				action: removed
					? [ 'undo', 'Keep this link', () => staged.remove.delete( link.id ) ]
					: [ 'close', 'Remove this link', () => staged.remove.add( link.id ) ],
				after: () => this._renderLinks(),
			} ) );

		}

		for ( const [ id, link ] of staged.add ) {

			this._links.add( listLine( link.label, SEQUENCE_TYPES.find( ( type ) => type.value === link.sequenceType )?.label, {
				state: 'added',
				action: [ 'close', 'Do not add', () => staged.add.delete( id ) ],
				after: () => this._renderLinks(),
			} ) );

		}

		if ( ! this.task.predecessors.length && ! staged.add.size ) {

			this._links.add( new Text( 'Nothing: this task can start any time.' ).addClass( 'bonsai-dialog-empty' ) );

		}

		const taken = new Set( [ this.task.id, ...this.task.predecessors.map( ( link ) => link.id ), ...staged.add.keys() ] );
		const options = ( this.bonsai.run( 'sequence.tasks' ).result ?? [] )
			.filter( ( task ) => ! taken.has( task.id ) )
			.map( ( task ) => ( { value: String( task.id ), label: `${ INDENT.repeat( task.depth ) }${ taskLabel( task ) }` } ) );
		setDropdown( this._linkPick, [ { value: '', label: 'Choose a task…' }, ...options ], '' );

	}

	async _stageSelection( kind ) {

		const result = await this.bonsai.run( 'sequence.selectedProducts' );
		const products = result?.result ?? [];
		if ( ! products.length ) {

			this.form.setMessage( 'Select elements in the 3D view first (this model only).', 'error' );
			return;

		}

		const staged = this.draft.products[ kind ];
		const existing = new Set( this.task[ kind ].map( ( product ) => product.guid ) );
		let added = 0;
		for ( const product of products ) {

			if ( existing.has( product.guid ) ) {

				staged.remove.delete( product.guid );
				continue;

			}

			if ( ! staged.add.has( product.guid ) ) added ++;
			staged.add.set( product.guid, product.name || product.type );

		}

		this.form.setMessage( added ? `${ plural( added, 'element' ) } will be added when you save.` : 'Those elements are already on this task.' );
		this._renderProducts();

	}

	_stageLink() {

		const id = Number( this._linkPick.getValue() );
		if ( ! id ) {

			this.form.setMessage( 'Choose the task that comes before this one.', 'error' );
			return;

		}

		const option = this._linkPick.dom.selectedOptions[ 0 ];
		this.draft.links.add.set( id, { label: option.textContent.trim(), sequenceType: this._linkType.getValue() } );
		this.form.setMessage( '' );
		this._renderLinks();

	}

	_show() {

		this.bonsai.run( 'sequence.selectTask', { options: { task: this.task.id, isolate: false, frame: true } } );

	}

	// The operator calls Save makes, in order: attributes, links, dates,
	// elements. Each date is its own call, so the API keeps the others.
	_steps() {

		const task = { task: this.task.id };
		const steps = [];
		const attributes = {};
		const text = ( input ) => input.getValue().trim();
		const set = ( key, value, old ) => {

			if ( value !== old ) attributes[ key ] = value;

		};

		set( 'Identification', text( this._identification ) || null, this.task.identification || null );
		set( 'Name', text( this._name ) || 'Unnamed', this.task.name || 'Unnamed' );
		set( 'Description', text( this._description ) || null, this.task.description || null );
		set( 'Status', text( this._status ) || null, this.task.status || null );
		set( 'PredefinedType', this._type.getValue(), this.task.predefinedType || 'NOTDEFINED' );
		set( 'IsMilestone', this._milestone.box.getValue(), this.task.isMilestone );
		if ( Object.keys( attributes ).length ) steps.push( { label: 'rename the task', run: () => this.bonsai.run( 'sequence.editTask', { attributes, options: task } ) } );

		// Links first: removing one frees the dates, adding one moves them.
		for ( const id of this.draft.links.remove ) {

			steps.push( { label: 'remove a link', run: () => this.bonsai.run( 'sequence.unassignPredecessor', { predecessor: id, options: task } ) } );

		}

		for ( const [ id, link ] of this.draft.links.add ) {

			steps.push( { label: 'add a link', run: () => this.bonsai.run( 'sequence.assignPredecessor', { predecessor: id, options: { ...task, sequenceType: link.sequenceType } } ) } );

		}

		const start = this._start.getValue();
		const finish = this._finish.getValue();
		const days = this._days.getValue();
		if ( start && start !== ( this.task.time?.scheduleStart?.slice( 0, 10 ) ?? '' ) ) {

			steps.push( { label: 'change the start', run: () => this.bonsai.run( 'sequence.editTaskTime', { attributes: { ScheduleStart: `${ start }T09:00:00` }, options: task } ) } );

		}

		if ( finish && finish !== ( this.task.time?.scheduleFinish?.slice( 0, 10 ) ?? '' ) ) {

			steps.push( { label: 'change the finish', run: () => this.bonsai.run( 'sequence.editTaskTime', { attributes: { ScheduleFinish: `${ finish }T17:00:00` }, options: task } ) } );

		}

		if ( days !== '' && days !== durationDays( this.task.time?.scheduleDuration ) ) {

			const whole = Math.round( Number( days ) );
			if ( ! Number.isFinite( whole ) || whole < 1 ) throw new Error( 'Working days must be a whole number of 1 or more.' );
			steps.push( { label: 'change the working days', run: () => this.bonsai.run( 'sequence.editTaskTime', { attributes: { ScheduleDuration: `P${ whole }D` }, options: task } ) } );

		}

		for ( const kind of [ 'outputs', 'inputs' ] ) {

			const staged = this.draft.products[ kind ];
			if ( staged.remove.size ) steps.push( { label: 'remove elements', run: () => this.bonsai.run( 'sequence.unassignProducts', { options: { ...task, kind, guids: [ ...staged.remove ] } } ) } );
			if ( staged.add.size ) steps.push( { label: 'add elements', run: () => this.bonsai.run( 'sequence.assignProducts', { options: { ...task, kind, guids: [ ...staged.add.keys() ] } } ) } );

		}

		return steps;

	}

	async _save() {

		let steps;
		try {

			steps = this._steps();

		} catch ( error ) {

			this.form.setMessage( error.message, 'error' );
			return false;

		}

		if ( ! steps.length ) return true;
		const outcome = await runSteps( steps );
		if ( outcome.failed ) {

			this.form.setMessage( stepFailure( outcome ), 'error' );
			// What was saved is now the starting point.
			const fresh = this.bonsai.run( 'sequence.taskDetails', { options: { task: this.task.id } } );
			if ( fresh?.result ) {

				this._load( fresh.result );

			}

			return false;

		}

		this.onSaved?.( `Saved ${ taskLabel( { identification: this._identification.getValue().trim(), name: this._name.getValue().trim() } ) }` );
		return true;

	}

	async _remove() {

		const ok = await confirmTaskRemoval( this.task );
		if ( ! ok ) return false;
		const result = await this.bonsai.run( 'sequence.removeTask', { options: { task: this.task.id } } );
		if ( result?.status === 'CANCELLED' ) {

			this.form.setMessage( result.message || 'The task could not be deleted.', 'error' );
			return false;

		}

		this.onSaved?.( `Deleted ${ taskLabel( this.task ) }` );
		return true;

	}

}

export function confirmTaskRemoval( task ) {

	const what = taskLabel( task );
	return confirmDialog( {
		title: 'Delete task',
		message: task.hasChildren ? `Delete “${ what }” and all its subtasks?` : `Delete “${ what }”?`,
		detail: 'Its links and element assignments go too. This cannot be undone, but nothing is written to disk until you save the project.',
		confirmLabel: task.hasChildren ? 'Delete all' : 'Delete',
	} );

}

// Name and kind of a work schedule; or a new one.
export class ScheduleDialog {

	constructor( { bonsai, onSaved } ) {

		this.bonsai = bonsai;

		this.onSaved = onSaved;
		this.schedule = null;

		this.form = new FormDialog( {
			title: 'Work schedule',
			icon: 'calendar_month',
			width: '26rem',
			onSave: () => this._save(),
			onDelete: () => this._remove(),
			deleteLabel: 'Delete schedule',
		} );

		this._name = textInput( () => {}, { placeholder: 'e.g. Construction programme' } );
		this._type = dropdownInput( SCHEDULE_TYPES.map( ( value ) => ( { value, label: enumLabel( value ) } ) ), () => {} );
		this.form.body.add(
			field( 'Name', this._name ),
			field( 'Kind', this._type ),
			new Text( 'Planned is the programme you intend; Actual records what happened; Baseline is a frozen copy to compare against.' ).addClass( 'bonsai-dialog-note' ),
		);

	}

	// schedule: { id, modelId, name, predefinedType }, or null for a new one.
	open( schedule ) {

		this.schedule = schedule;
		this.form.setTitle( schedule ? 'Work schedule' : 'New work schedule' );
		this.form.setDeleteHidden( ! schedule );
		this.form.setSaveLabel( schedule ? 'Save' : 'Create' );
		this._name.setValue( schedule?.name ?? 'Construction programme' );
		this._type.setValue( schedule?.predefinedType || 'PLANNED' );
		this.form.open();

	}

	async _save() {

		const name = this._name.getValue().trim() || 'Work schedule';
		const predefinedType = this._type.getValue();
		const schedule = this.schedule;
		let result;
		if ( ! schedule ) result = await this.bonsai.run( 'sequence.addWorkSchedule', { options: { name, predefinedType } } );
		else if ( name !== schedule.name || predefinedType !== ( schedule.predefinedType || 'NOTDEFINED' ) ) {

			result = await this.bonsai.run( 'sequence.editWorkSchedule', { attributes: { Name: name, PredefinedType: predefinedType }, options: { model: schedule.modelId, schedule: schedule.id } } );

		} else return true;

		if ( result?.status === 'CANCELLED' ) {

			this.form.setMessage( result.message || 'The schedule could not be saved.', 'error' );
			return false;

		}

		this.onSaved?.( schedule ? `Saved ${ name }` : `Created ${ name }. Add its first task.` );
		return true;

	}

	async _remove() {

		const schedule = this.schedule;
		const ok = await confirmDialog( {
			title: 'Delete work schedule',
			message: `Delete “${ schedule.name }” and all its tasks?`,
			detail: 'This cannot be undone, but nothing is written to disk until you save the project.',
			confirmLabel: 'Delete schedule',
		} );
		if ( ! ok ) return false;
		const result = await this.bonsai.run( 'sequence.removeWorkSchedule', { options: { model: schedule.modelId, schedule: schedule.id } } );
		if ( result?.status === 'CANCELLED' ) {

			this.form.setMessage( result.message || 'The schedule could not be deleted.', 'error' );
			return false;

		}

		this.onSaved?.( `Deleted ${ schedule.name }` );
		return true;

	}

}

// COLUMN CHOOSER — tick which schema attributes of IfcTask / IfcTaskTime
// appear as extra columns in the Gantt. The list comes from
// Sequence.TaskColumns (the file's own schema), never a fixed list; the
// sheet's core columns (code, task, the mode's dates) always stay.
export class ColumnsDialog {

	// onSaved( keys ) receives the chosen column keys ('task:Status', …).
	constructor( { bonsai, onSaved } ) {

		this.bonsai = bonsai;

		this.onSaved = onSaved;
		this._boxes = new Map();
		this.form = new FormDialog( {
			title: 'Gantt columns',
			icon: 'view_column',
			width: '26rem',
			note: 'From the IFC schema of this file.',
			onSave: () => {

				this.onSaved?.( [ ...this._boxes ].filter( ( [ , box ] ) => box.box.getValue() ).map( ( [ key ] ) => key ) );
				return true;

			},
		} );
		this._taskList = new StackPanel( { isVertical: true } ).addClass( 'bonsai-dialog-list SequenceColumns' );
		this._timeList = new StackPanel( { isVertical: true } ).addClass( 'bonsai-dialog-list SequenceColumns' );
		this.form.body.add(
			section( 'Task (IfcTask)', this._taskList ),
			section( 'Task time (IfcTaskTime)', this._timeList ),
			new Text( 'Double-click a column cell in the Gantt to edit it. Dates, durations and links keep their own editing in the task dialog.' ).addClass( 'bonsai-dialog-note' ),
		);

	}

	// columns: Sequence.TaskColumns result; visible: Set of chosen keys;
	// core: keys already shown by the sheet itself (ticked, locked).
	open( columns, visible, core ) {

		this._boxes.clear();
		const fill = ( list, defs, prefix ) => {

			list.clear();
			for ( const def of defs ?? [] ) {

				const key = `${ prefix }:${ def.name }`;
				const locked = core.has( key );
				const box = checkboxInput( `${ def.name }${ locked ? ' — always shown' : '' }`, () => {} );
				box.box.setValue( locked || visible.has( key ) );
				if ( locked ) box.box.dom.disabled = true;
				this._boxes.set( key, box );
				if ( locked ) this._boxes.delete( key );
				list.add( box );

			}

			if ( ! defs?.length ) list.add( new Text( 'None in this schema.' ).addClass( 'bonsai-dialog-empty' ) );

		};

		fill( this._taskList, columns?.task, 'task' );
		fill( this._timeList, columns?.taskTime, 'time' );
		this.form.open();

	}

}

// LINK EDITOR — one IfcRelSequence between two tasks: its type and lag.
// Opened by dragging between bars in the Gantt, or by clicking a link.
export class LinkDialog {

	constructor( { bonsai, onSaved } ) {

		this.bonsai = bonsai;

		this.onSaved = onSaved;
		this.link = null;
		this.form = new FormDialog( {
			title: 'Task link',
			icon: 'link',
			width: '26rem',
			note: 'Changing a link can move the tasks after it.',
			onSave: () => this._save(),
			onDelete: () => this._remove(),
			deleteLabel: 'Delete link',
		} );
		this._title = new Text( '' ).addClass( 'bonsai-dialog-note' );
		this._type = dropdownInput( SEQUENCE_TYPES, () => {} );
		this._lag = textInput( () => {}, { type: 'number', placeholder: '0' } );
		this.form.body.add(
			this._title,
			row( field( 'How they follow', this._type ), field( 'Lag (days, can be negative)', this._lag ) ),
		);

	}

	// link: { fromId, toId, fromLabel, toLabel, sequenceType, lagDays,
	//         create } — create links a new pair, else edits the link.
	open( link ) {

		this.link = link;
		this.form.setTitle( link.create ? 'Link tasks' : 'Task link' );
		this.form.setDeleteHidden( link.create );
		this.form.setSaveLabel( link.create ? 'Create link' : 'Save' );
		this._title.setValue( `${ link.fromLabel }  →  ${ link.toLabel }` );
		this._type.setValue( link.sequenceType || 'FINISH_START' );
		this._lag.setValue( link.lagDays ? String( link.lagDays ) : '' );
		this.form.open();

	}

	async _save() {

		const link = this.link;
		const lagText = this._lag.getValue().trim();
		const lagDays = lagText === '' ? null : Number( lagText );
		if ( lagDays !== null && ! Number.isFinite( lagDays ) ) {

			this.form.setMessage( 'Lag is a number of days.', 'error' );
			return false;

		}

		const sequenceType = this._type.getValue();
		const result = link.create
			? await this.bonsai.run( 'sequence.assignPredecessor', { predecessor: link.fromId, options: { task: link.toId, sequenceType, lagDays: lagDays || undefined } } )
			: await this.bonsai.run( 'sequence.editPredecessor', { predecessor: link.fromId, options: { task: link.toId, fromType: link.sequenceType, sequenceType, lagDays } } );
		if ( result?.status === 'CANCELLED' ) {

			this.form.setMessage( result.message || 'The link could not be saved.', 'error' );
			return false;

		}

		this.onSaved?.( `${ link.fromLabel } → ${ link.toLabel }: ${ SEQUENCE_TYPES.find( ( type ) => type.value === sequenceType )?.label ?? sequenceType }${ lagDays ? `, ${ lagDays }d lag` : '' }` );
		return true;

	}

	async _remove() {

		const link = this.link;
		const result = await this.bonsai.run( 'sequence.unassignPredecessor', { predecessor: link.fromId, options: { task: link.toId } } );
		if ( result?.status === 'CANCELLED' ) {

			this.form.setMessage( result.message || 'The link could not be deleted.', 'error' );
			return false;

		}

		this.onSaved?.( `Link removed: ${ link.fromLabel } → ${ link.toLabel }` );
		return true;

	}

}

const REVIEW_SPEEDS = [[ '1', '1 day / s' ], [ '3', '3 days / s' ], [ '7', '1 week / s' ], [ '14', '2 weeks / s' ], [ '30', '1 month / s' ]];
const REVIEW_COLOURS = [[ 'status', 'Status' ], [ 'critical', 'Critical path' ], [ 'cost', 'Cost intensity' ], [ 'phase', 'Phase' ]];
const REVIEW_FILMS = [[ '12', '12 s film' ], [ '20', '20 s film' ], [ '40', '40 s film' ]];

// THE REVIEWER — every 4D/5D animation control in one dialog, opened
// from the Gantt (there is no second timeline any more: the Gantt is the
// timeline, its cyan line is the playhead and dragging it scrubs).
// Playback itself lives in the review engine; this only sends Review.*
// operators and follows signals.reviewState through setState().
// onCompareBaseline() is the Gantt's, and runs when a baseline is chosen.
export class ReviewDialog {

	constructor( { bonsai, onCompareBaseline } ) {

		this.bonsai = bonsai;

		this.onCompareBaseline = onCompareBaseline;
		this.state = { active: false, playing: false };
		this.dialog = new FloatingDialog( { title: '4D/5D Review', icon: 'movie', panelStyles: { width: '30rem', maxHeight: 'calc(100vh - 4rem)' } } );
		this.dialog.addClass( 'bonsai-dialog' );

		const set = ( options ) => this.bonsai.run( 'review.setOptions', { options } );
		this._play = textButton( 'Play', 'play_arrow', () => this.bonsai.run( 'review.play' ), { title: 'Play / pause the construction in the 3D view' } );
		this._date = textInput( ( value ) => value && this.bonsai.run( 'review.seek', { date: value } ), { type: 'date' } );
		this._date.dom.setAttribute( 'aria-label', 'Review date' );
		this._speed = dropdownInput( REVIEW_SPEEDS.map( ( [ value, label ] ) => ( { value, label } ) ), ( value ) => set( { speed: Number( value ) } ) );
		this._speed.setValue( '7' );
		this._colour = dropdownInput( REVIEW_COLOURS.map( ( [ value, label ] ) => ( { value, label } ) ), ( value ) => set( { colorBy: value } ) );
		this._colour.setValue( 'status' );
		this._toggles = {};
		const toggle = ( key, label ) => {

			const box = checkboxInput( label, ( value ) => set( { [ key ]: value } ) );
			this._toggles[ key ] = box;
			return box;

		};

		this._tod = textInput( ( value ) => value !== '' && set( { tod: Number( value ) } ), { type: 'number', placeholder: '10.5' } );
		this._tod.dom.min = '5';
		this._tod.dom.max = '21';
		this._tod.dom.step = '0.25';
		this._tod.dom.setAttribute( 'aria-label', 'Time of day for the sun, as an hour' );
		this._todRow = field( 'Sun time (hour, 5–21)', this._tod );
		this._film = dropdownInput( REVIEW_FILMS.map( ( [ value, label ] ) => ( { value, label } ) ), () => {} );
		this._film.setValue( '20' );
		this._compareBaseline = textButton( 'Compare with baseline', 'compare', () => this.onCompareBaseline?.(), { title: 'What the chosen baseline said would be done, against the plan now, on the review date' } );

		const body = new StackPanel( { isVertical: true } ).addClass( 'bonsai-dialog-body' );
		body.add(
			section( 'Play',
				row(
					iconButton( 'skip_previous', 'Back to the first day', () => this.state.start && this.bonsai.run( 'review.seek', { date: this.state.start } ) ),
					iconButton( 'chevron_left', 'Previous task start or finish', () => this.bonsai.run( 'review.prevEvent' ) ),
					this._play,
					iconButton( 'chevron_right', 'Next task start or finish', () => this.bonsai.run( 'review.nextEvent' ) ),
					iconButton( 'skip_next', 'Jump to completion', () => this.state.finish && this.bonsai.run( 'review.seek', { date: this.state.finish } ) ),
					field( 'Date', this._date ),
				),
				row( field( 'Speed', this._speed ), field( 'Colour by', this._colour ) ),
			),
			section( 'Look',
				toggle( 'ghost', 'Ghost what is not built yet' ),
				toggle( 'motion', 'Grow / drop elements into place' ),
				toggle( 'sun', 'Real sun on the review date' ),
				this._todRow,
				toggle( 'orbit', 'Orbit while it plays' ),
				toggle( 'loop', 'Loop' ),
			),
			section( 'Keep and share',
				row(
					textButton( 'Moment', 'add_a_photo', () => this.bonsai.run( 'review.capture' ), { title: 'Save this date, view and look as a moment (listed on the right)' } ),
					textButton( 'Still', 'image', () => this.bonsai.run( 'review.exportStill' ), { title: 'Download a captioned still' } ),
					textButton( 'Film', 'movie', () => this.bonsai.run( 'review.record', { seconds: Number( this._film.getValue() ), orbit: true } ), { title: 'Record the programme as a film' } ),
					this._film,
				),
				row( this._compareBaseline, textButton( 'Moments & checks', 'side_navigation', () => this.bonsai.run( 'review.start' ), { title: 'Show the moments and review checks on the right' } ) ),
			),
		);
		this._message = new Text( '' ).addClass( 'bonsai-dialog-message' );
		this.dialog.content( body, this._message );
		const close = new Button( 'Close' );
		close.dom.type = 'button';
		close.addClass( 'secondary' );
		close.onClick( ( event ) => {

			event.preventDefault();
			this.close();

		} );

		const exit = textButton( 'Exit review', 'logout', () => this.bonsai.run( 'review.exit' ), { title: 'Leave the review and show the model as it is' } );
		this.dialog.footer( [ exit, new Text( '' ).addClass( 'bonsai-dialog-spacer' ), close ] );
		this.dialog.dom.addEventListener( 'keydown', ( event ) => event.stopPropagation() );

	}

	get isOpen() {

		return Boolean( this.dialog.isActive );

	}

	open() {

		this.dialog.show();
		if ( ! this.state.active ) this.bonsai.run( 'review.start' );

	}

	close() {

		this.dialog.hide();

	}

	// From signals.reviewState: keep the transport and the toggles honest
	// while the review plays (also when driven from the ribbon).
	setState( state ) {

		this.state = state ?? this.state;
		const { active, playing, options } = this.state;
		setButtonLabel( this._play, playing ? 'Pause' : 'Play' );
		this._play.dom.classList.toggle( 'is-active', Boolean( playing ) );
		if ( active && this.state.t && document.activeElement !== this._date.dom ) {

			this._date.setValue( new Date( this.state.t ).toISOString().slice( 0, 10 ) );

		}

		if ( options ) {

			for ( const [ key, box ] of Object.entries( this._toggles ) ) box.box.setValue( Boolean( options[ key ] ) );
			this._todRow.setHidden( ! options.sun );
			if ( options.speed ) this._speed.setValue( String( options.speed ) );
			if ( options.colorBy ) this._colour.setValue( options.colorBy );
			if ( options.tod && document.activeElement !== this._tod.dom ) this._tod.setValue( String( options.tod ) );

		}

		this._compareBaseline.dom.classList.toggle( 'is-disabled', ! active );

	}

}
