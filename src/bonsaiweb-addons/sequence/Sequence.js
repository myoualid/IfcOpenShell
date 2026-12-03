// This file was generated with the assistance of an AI coding tool.
//
// Sequence — work schedules and tasks of the live IFC files, mirroring
// bonsai.tool.Sequence in Python. Operations and other plugins get it as
// tool.Sequence (tool.js adds the active ones). Reads go through
// ifcopenshell.util.sequence and writes through ifcopenshell.api.sequence,
// both transpiled into the local ifcopenshell build. Each method does one
// thing on entities it is given; the Sequence.* operators find those
// entities with tool.Ifc and combine the steps, as Bonsai's core does.

import * as SequenceAPI from 'ifcopenshell/api/sequence';
import * as AttributeUtil from 'ifcopenshell/util/attribute';
import * as DateUtil from 'ifcopenshell/util/date';
import * as SequenceUtil from 'ifcopenshell/util/sequence';


function text( value ) {

	return value == null ? '' : String( value );

}

function iso( value ) {

	return value ? value.isoformat() : null;

}

// Scalar EXPRESS values of an entity, in schema (declaration) order:
// { [attributeName]: string | number | boolean }. Entity references,
// aggregates and IFC nulls are left out — a sheet cell cannot hold them.
// The attribute names come from the entity itself, never a fixed list.
function scalarAttrs( entity ) {

	const out = {};
	if ( ! entity ) return out;
	let names;
	try {

		names = entity.attributes();

	} catch {

		return out;

	}

	for ( const name of names ) {

		let value;
		try {

			value = entity.get( name );

		} catch {

			continue;

		}

		if ( typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ) out[ name ] = value;

	}

	return out;

}

// Whole days of a lag duration ('P3D', 'P1W', '-P2D', 'PT8H'), or null.
function lagDays( value ) {

	const text = value && typeof value === 'object' ? value.wrappedValue : value;
	const match = /^(-)?P(?:(\d+(?:\.\d+)?)W)?(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?)?$/.exec( String( text ?? '' ) );
	if ( ! match || ( ! match[ 2 ] && ! match[ 3 ] && ! match[ 4 ] ) ) return null;
	const days = Number( match[ 2 ] || 0 ) * 7 + Number( match[ 3 ] || 0 ) + Number( match[ 4 ] || 0 ) / 24;
	return match[ 1 ] ? - days : days;

}

// The IfcRelSequence links into a task: its predecessors, with the lag
// read off IfcLagTime when there is one.
function predecessorsOf( task ) {

	return ( task.IsSuccessorFrom ?? [] ).map( ( rel ) => {

		const lag = rel.TimeLag?.LagValue;
		return {
			id: rel.RelatingProcess.id(),
			name: text( rel.RelatingProcess.Name ) || 'Unnamed',
			identification: text( rel.RelatingProcess.Identification ),
			sequenceType: text( rel.SequenceType ) || 'FINISH_START',
			lag: text( lag && typeof lag === 'object' ? lag.wrappedValue : lag ),
			lagDays: lagDays( lag ),
		};

	} );

}

// IfcTaskTime.Completion is a ratio or a percentage: 0 to 1 either way.
function ratio( value ) {

	if ( typeof value !== 'number' ) return null;
	return value > 1 ? Math.min( 1, value / 100 ) : value;

}

export class Sequence {

	// READ

	// Every IfcWorkSchedule in every model with a live file.
	// [{ modelId, modelName, id, name, predefinedType, taskCount }]
	static schedules( models ) {

		const result = [];
		for ( const entry of models ) {

			if ( ! entry.file ) continue;
			for ( const schedule of entry.file.byType( 'IfcWorkSchedule' ) ) {

				result.push( {
					modelId: entry.modelId,
					modelName: entry.name,
					id: schedule.id(),
					name: text( schedule.Name ) || `Schedule #${ schedule.id() }`,
					predefinedType: text( schedule.PredefinedType ),
					taskCount: SequenceUtil.getWorkScheduleTasks( schedule ).length,
				} );

			}

		}

		return result;

	}

	// The task tree of a schedule, depth first, one plain row per task.
	// start / finish are ISO strings: the task's own schedule dates, or for a
	// summary task the earliest start and latest finish of its subtasks
	// (util.sequence.derive_date). `derived` marks the second case.
	static taskRows( schedule ) {

		const rows = [];
		const walk = ( task, parentId, depth ) => {

			const time = task.TaskTime;
			const nested = SequenceUtil.getNestedTasks( task );
			const duration = time?.ScheduleDuration ?? null;
			rows.push( {
				id: task.id(),
				parentId,
				depth,
				name: text( task.Name ) || 'Unnamed',
				identification: text( task.Identification ),
				status: text( task.Status ),
				predefinedType: text( task.PredefinedType ),
				isMilestone: task.IsMilestone === true,
				isCritical: time?.IsCritical === true,
				completion: ratio( time?.Completion ),
				statusTime: text( time?.StatusTime ),
				start: iso( SequenceUtil.deriveDate( task, 'ScheduleStart', { isEarliest: true } ) ),
				finish: iso( SequenceUtil.deriveDate( task, 'ScheduleFinish', { isLatest: true } ) ),
				derived: ! time?.ScheduleStart && ! time?.ScheduleFinish,
				actualStart: iso( SequenceUtil.deriveDate( task, 'ActualStart', { isEarliest: true } ) ),
				actualFinish: nested.length ? Sequence.derivedActualFinish( nested ) : iso( time?.ActualFinish ? DateUtil.ifc2datetime( time.ActualFinish ) : null ),
				duration: duration ? DateUtil.readableIfcDuration( duration ) : '',
				hasChildren: nested.length > 0,
				outputCount: SequenceUtil.getTaskOutputs( task ).size,
				inputCount: SequenceUtil.getTaskInputs( task ).size,
				predecessors: predecessorsOf( task ),
				// Every scalar attribute the schema declares, so the sheet
				// can show any of them as a column. See taskColumns().
				taskAttrs: scalarAttrs( task ),
				timeAttrs: scalarAttrs( time ),
			} );
			for ( const child of nested ) walk( child, task.id(), depth + 1 );

		};

		for ( const root of SequenceUtil.getRootTasks( schedule ) ) walk( root, 0, 0 );
		return rows;

	}

	// A summary task has finished only once all of its subtasks have.
	static derivedActualFinish( nested ) {

		let latest = '';
		for ( const task of nested ) {

			const children = SequenceUtil.getNestedTasks( task );
			const time = task.TaskTime;
			const finish = children.length
				? Sequence.derivedActualFinish( children )
				: iso( time?.ActualFinish ? DateUtil.ifc2datetime( time.ActualFinish ) : null );
			if ( ! finish ) return null;
			if ( finish > latest ) latest = finish;

		}

		return latest || null;

	}

	// BASELINES — a baseline is a BASELINE work schedule copied from a
	// PLANNED one by api.sequence.create_baseline. Each copy is tied to its
	// original by IfcRelDefinesByObject: the schedule and every task Declare
	// their copies, and each copy IsDeclaredBy its original.

	// The baselines of a planned schedule, oldest first.
	// [{ id, name, creationDate }]
	static baselines( schedule ) {

		const result = [];
		for ( const rel of schedule.Declares ?? [] ) {

			for ( const object of rel.RelatedObjects ?? [] ) {

				if ( ! object.isA( 'IfcWorkSchedule' ) || object.PredefinedType !== 'BASELINE' ) continue;
				result.push( {
					id: object.id(),
					name: text( object.Name ) || `Baseline #${ object.id() }`,
					creationDate: text( object.CreationDate ),
				} );

			}

		}

		return result.sort( ( a, b ) => a.id - b.id );

	}

	// The planned schedule a baseline was copied from, or null.
	static baselineOf( baseline ) {

		const original = baseline.IsDeclaredBy?.[ 0 ]?.RelatingObject;
		return original?.isA( 'IfcWorkSchedule' ) ? original : null;

	}

	// The baseline's dates by the id of the planned task each copy came
	// from: { [taskId]: { start, finish } } as ISO strings, summary tasks
	// spanning their subtasks like taskRows.
	static baselineDates( baseline ) {

		const result = {};
		for ( const copy of SequenceUtil.getWorkScheduleTasks( baseline ) ) {

			const original = copy.IsDeclaredBy?.[ 0 ]?.RelatingObject;
			if ( ! original?.isA( 'IfcTask' ) ) continue;
			result[ original.id() ] = {
				start: iso( SequenceUtil.deriveDate( copy, 'ScheduleStart', { isEarliest: true } ) ),
				finish: iso( SequenceUtil.deriveDate( copy, 'ScheduleFinish', { isLatest: true } ) ),
			};

		}

		return result;

	}

	// SCHEMA COLUMNS — the attributes the sheet may show as columns, read
	// from the IFC schema declaration of IfcTask / IfcTaskTime in the
	// schedule's own schema version (IFC2x3, IFC4, IFC4x3 …), through
	// ifcopenshell.util.attribute for the primitive kind of each one.
	// Nothing is hardcoded: a schema that adds or drops an attribute
	// changes this list. Only scalar attributes can be sheet columns;
	// entity references (OwnerHistory, TaskTime itself) and aggregates
	// are not offered. [{ name, primitive, type, optional, enumItems }]
	// per class, in declaration order.
	static taskColumns( schedule ) {

		const result = { task: [], taskTime: [] };
		if ( ! schedule ) return result;
		let schema = null;
		try {

			schema = schedule.declaration().schema();

		} catch { /* fall back to sampling below */ }

		const fromSchema = ( className ) => {

			try {

				const entity = schema?.declarationByName( className )?.asEntity();
				if ( ! entity ) return null;
				return entity.allAttributes().map( ( attribute ) => {

					let primitive = '';
					let enumItems = [];
					try {

						primitive = AttributeUtil.getPrimitiveType( attribute ) || '';

					} catch { /* not a simple attribute */ }

					if ( primitive === 'enum' ) {

						try {

							enumItems = AttributeUtil.getEnumItems( attribute ) ?? [];

						} catch { /* keep empty */ }

					}

					return {
						name: attribute.name(),
						primitive,
						type: String( attribute.typeOfAttribute?.() ?? '' ),
						optional: Boolean( attribute.optional?.() ),
						enumItems: [ ...enumItems ],
					};

				} ).filter( ( column ) => [ 'string', 'integer', 'float', 'boolean', 'enum' ].includes( column.primitive ) );

			} catch {

				return null;

			}

		};

		// No schema handle (older build): sample the first task instead.
		const fromSample = ( entity ) => {

			if ( ! entity ) return [];
			const kinds = { STRING: 'string', INT: 'integer', INTEGER: 'integer', DOUBLE: 'float', REAL: 'float', BOOL: 'boolean', BOOLEAN: 'boolean', ENUMERATION: 'enum' };
			return entity.attributes().map( ( name ) => {

				let kind = '';
				try {

					kind = entity.attributeType( name );

				} catch { /* skip */ }

				return { name, primitive: kinds[ kind ] ?? '', type: kind, optional: true, enumItems: [] };

			} ).filter( ( column ) => column.primitive && typeof entity.get( column.name ) !== 'object' );

		};

		result.task = fromSchema( 'IfcTask' );
		result.taskTime = fromSchema( 'IfcTaskTime' );
		if ( ! result.task || ! result.taskTime ) {

			const first = SequenceUtil.getWorkScheduleTasks( schedule )[ 0 ];
			if ( ! result.task ) result.task = fromSample( first );
			if ( ! result.taskTime ) result.taskTime = fromSample( first?.TaskTime );

		}

		return result;

	}

	// The IfcRelSequence between a predecessor and a task, of one
	// sequence type when given (a pair may be linked twice, a ladder).
	static findSequence( task, predecessorId, sequenceType = null ) {

		return ( task.IsSuccessorFrom ?? [] ).find( ( rel ) =>
			rel.RelatingProcess.id() === predecessorId && ( ! sequenceType || rel.SequenceType === sequenceType ) ) ?? null;

	}

	// GlobalIds of the products a task builds (outputs) and uses (inputs).
	// With `recursive`, its subtasks count too, as in Bonsai's summary rows.
	static taskProducts( task, { recursive = false } = {} ) {

		const guids = ( products ) => [ ...products ].map( ( product ) => product.GlobalId ).filter( Boolean );
		return {
			outputs: guids( SequenceUtil.getTaskOutputs( task, { isRecursive: recursive } ) ),
			inputs: guids( SequenceUtil.getTaskInputs( task, { isRecursive: recursive } ) ),
		};

	}

	static taskRef( task ) {

		const schedule = SequenceUtil.getTaskWorkSchedule( task );
		return {
			id: task.id(),
			name: text( task.Name ) || 'Unnamed',
			identification: text( task.Identification ),
			scheduleId: schedule ? schedule.id() : null,
			schedule: text( schedule?.Name ),
		};

	}

	// Tasks that build (outputs) or use (inputs) one product.
	static productTasks( product ) {

		const [ inputs, outputs ] = SequenceUtil.getTasksForProduct( product );
		return { outputs: outputs.map( Sequence.taskRef ), inputs: inputs.map( Sequence.taskRef ) };

	}

	// What the task editor shows: attributes, schedule times, predecessors,
	// successors, and the elements the task builds and uses.
	static taskDetails( task ) {

		const time = task.TaskTime;
		const link = ( rel, process ) => ( {
			id: process.id(),
			name: text( process.Name ) || 'Unnamed',
			identification: text( process.Identification ),
			sequenceType: text( rel.SequenceType ),
			lag: text( rel.TimeLag?.LagValue && typeof rel.TimeLag.LagValue === 'object' ? rel.TimeLag.LagValue.wrappedValue : rel.TimeLag?.LagValue ),
			lagDays: lagDays( rel.TimeLag?.LagValue ),
		} );
		const products = ( set ) => [ ...set ].map( ( product ) => ( {
			guid: text( product.GlobalId ),
			name: text( product.Name ),
			type: product.isA(),
		} ) );
		return {
			id: task.id(),
			name: text( task.Name ),
			identification: text( task.Identification ),
			description: text( task.Description ),
			status: text( task.Status ),
			predefinedType: text( task.PredefinedType ),
			isMilestone: task.IsMilestone === true,
			time: time ? {
				scheduleStart: text( time.ScheduleStart ),
				scheduleFinish: text( time.ScheduleFinish ),
				scheduleDuration: text( time.ScheduleDuration ),
				actualStart: text( time.ActualStart ),
				actualFinish: text( time.ActualFinish ),
				completion: ratio( time.Completion ),
				statusTime: text( time.StatusTime ),
				isCritical: time.IsCritical === true,
			} : null,
			predecessors: ( task.IsSuccessorFrom ?? [] ).map( ( rel ) => link( rel, rel.RelatingProcess ) ),
			successors: ( task.IsPredecessorTo ?? [] ).map( ( rel ) => link( rel, rel.RelatedProcess ) ),
			outputs: products( SequenceUtil.getTaskOutputs( task ) ),
			inputs: products( SequenceUtil.getTaskInputs( task ) ),
			hasChildren: SequenceUtil.getNestedTasks( task ).length > 0,
		};

	}

	// WRITE — ifcopenshell.api.sequence on a live file. ifcopenshell-js has
	// no transactions, so none of this can be undone.

	static addWorkSchedule( file, { name, predefinedType } ) {

		return SequenceAPI.addWorkSchedule( file, { name, predefinedType } );

	}

	static editWorkSchedule( file, schedule, attributes ) {

		SequenceAPI.editWorkSchedule( file, schedule, attributes );

	}

	static removeWorkSchedule( file, schedule ) {

		SequenceAPI.removeWorkSchedule( file, schedule );

	}

	// A frozen BASELINE copy of a PLANNED schedule, its tasks and links.
	static createBaseline( file, schedule, name ) {

		const baseline = SequenceAPI.createBaseline( file, schedule, { name } );
		Sequence.separateBaseline( file, baseline );
		return baseline;

	}

	// api.sequence.create_baseline copies one root task at a time, so a
	// link to a task under another root is copied onto the original task:
	// plan and baseline end up linked, and moving the plan moves the
	// baseline. Point each such link at the copy, and remove the links
	// that are then doubled. Links to tasks outside the plan stay.
	static separateBaseline( file, baseline ) {

		const copies = SequenceUtil.getWorkScheduleTasks( baseline );
		const isCopy = new Set( copies.map( ( task ) => task.id() ) );
		const copyOf = new Map();
		for ( const copy of copies ) {

			const original = copy.IsDeclaredBy?.[ 0 ]?.RelatingObject;
			if ( original ) copyOf.set( original.id(), copy );

		}

		const rels = new Set();
		for ( const copy of copies ) {

			for ( const rel of [ ...( copy.IsSuccessorFrom ?? [] ), ...( copy.IsPredecessorTo ?? [] ) ] ) rels.add( rel );

		}

		const side = ( task ) => isCopy.has( task.id() ) ? task : ( copyOf.get( task.id() ) ?? task );
		const seen = new Set();
		for ( const rel of rels ) {

			const from = side( rel.RelatingProcess );
			const to = side( rel.RelatedProcess );
			const key = `${ from.id() }>${ to.id() }`;
			if ( seen.has( key ) ) {

				file.remove( rel );
				continue;

			}

			seen.add( key );
			if ( from !== rel.RelatingProcess ) rel.RelatingProcess = from;
			if ( to !== rel.RelatedProcess ) rel.RelatedProcess = to;

		}

	}

	// A root task of `workSchedule`, or a subtask of `parentTask`.
	static addTask( file, { workSchedule = null, parentTask = null, name, identification = null } ) {

		const options = { name };
		if ( parentTask ) options.parentTask = parentTask;
		else options.workSchedule = workSchedule;
		if ( identification ) options.identification = identification;
		return SequenceAPI.addTask( file, options );

	}

	static editTask( file, task, attributes ) {

		SequenceAPI.editTask( file, task, attributes );

	}

	static removeTask( file, task ) {

		SequenceAPI.removeTask( file, task );

	}

	static addTaskTime( file, task ) {

		return SequenceAPI.addTaskTime( file, task );

	}

	// The API derives the missing date or duration, and moves successors.
	static editTaskTime( file, taskTime, attributes ) {

		SequenceAPI.editTaskTime( file, taskTime, attributes );

	}

	// The task builds the product (IfcRelAssignsToProduct).
	static assignOutput( file, task, product ) {

		SequenceAPI.assignProduct( file, product, task );

	}

	static unassignOutput( file, task, product ) {

		SequenceAPI.unassignProduct( file, product, task );

	}

	// The task uses the product (IfcRelAssignsToProcess).
	static assignInput( file, task, product ) {

		SequenceAPI.assignProcess( file, task, product );

	}

	static unassignInput( file, task, product ) {

		SequenceAPI.unassignProcess( file, task, product );

	}

	// `predecessor` comes before `successor` (IfcRelSequence).
	static assignSequence( file, predecessor, successor, sequenceType = 'FINISH_START' ) {

		return SequenceAPI.assignSequence( file, predecessor, successor, { sequenceType } );

	}

	static unassignSequence( file, predecessor, successor ) {

		SequenceAPI.unassignSequence( file, predecessor, successor );

	}

	// Change the type of an existing link (api.sequence.edit_sequence,
	// which cascades the successor's dates).
	static editSequence( file, rel, attributes ) {

		SequenceAPI.editSequence( file, rel, attributes );

	}

	// Set a link's lag in whole days (negative allowed), or clear it.
	// api.sequence.assign_lag_time takes an ISO duration.
	static setLag( file, rel, days ) {

		if ( days === null || days === undefined || ! Number.isFinite( days ) ) {

			if ( rel.TimeLag ) SequenceAPI.unassignLagTime( file, rel );
			return;

		}

		const whole = Math.round( days );
		SequenceAPI.assignLagTime( file, rel, whole < 0 ? `-P${ - whole }D` : `P${ whole }D` );

	}

}

export default Sequence;
