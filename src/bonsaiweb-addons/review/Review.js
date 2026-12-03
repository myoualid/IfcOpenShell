// This file was generated with the assistance of an AI coding tool.
//
// Review — 4D/5D review data, as bonsai.tool.Review in Python. Joins one work schedule with one
// cost schedule of the same live IFC file into a timeline: each task with
// its dates, the elements it builds, demolishes or uses for a while, and
// the money it spends. The viewer plays that timeline (setSchedule), and
// the review panel reads the same data for its captions, curves and checks.
//
// Everything here is plain data and pure functions of time, so a page or a
// test can ask "what does the site look like on the 14th of May?" without a
// viewer. Reads go through ifcopenshell.util and the Sequence and Cost tools
// of the Planning and Costing plugins, which the caller passes in
// (bonsai.tool.Sequence and bonsai.tool.Cost).

import * as CostUtil from 'ifcopenshell/util/cost';
import * as SequenceUtil from 'ifcopenshell/util/sequence';

export const DAY = 86400000;

// Task types whose elements go away, and those whose inputs are only on site
// while the task runs (scaffolding, cranes, hoardings).
const DEMOLISH = new Set( [ 'DEMOLITION', 'DISMANTLE', 'REMOVAL', 'DISPOSAL' ] );
const TEMPORARY = new Set( [ 'LOGISTIC', 'ATTENDANCE', 'MOVE' ] );

// Elements that are not drawn, so never "unscheduled".
const NOT_BUILT = [ 'IfcOpeningElement', 'IfcVirtualElement', 'IfcFeatureElement', 'IfcSpatialElement', 'IfcGrid', 'IfcAnnotation', 'IfcPort' ];

// ISO date or date-time → epoch ms. A date-only string is local midnight.
export function toTime( value ) {

	if ( ! value ) return NaN;
	return Date.parse( /^\d{4}-\d{2}-\d{2}$/.test( value ) ? `${ value }T00:00:00` : value );

}

function text( value ) {

	return value == null ? '' : String( value );

}

// IfcCompoundPlaneAngleMeasure (degrees, minutes, seconds, millionths) → degrees.
function compoundAngle( value ) {

	if ( ! Array.isArray( value ) || ! value.length ) return null;
	const [ d = 0, m = 0, s = 0, us = 0 ] = value.map( Number );
	return d + m / 60 + s / 3600 + us / 3.6e9;

}

function site( file ) {

	const ifcSite = file.byType( 'IfcSite' ).find( ( s ) => s.RefLatitude && s.RefLongitude );
	if ( ! ifcSite ) return null;
	const latitude = compoundAngle( ifcSite.RefLatitude );
	const longitude = compoundAngle( ifcSite.RefLongitude );
	if ( latitude == null || longitude == null ) return null;
	let trueNorth = [ 0, 1 ];
	for ( const context of file.byType( 'IfcGeometricRepresentationContext' ) ) {

		const ratios = context.TrueNorth?.DirectionRatios;
		if ( ratios?.length >= 2 ) {

			trueNorth = [ Number( ratios[ 0 ] ), Number( ratios[ 1 ] ) ];
			break;

		}

	}

	return { name: text( ifcSite.Name ), latitude, longitude, trueNorth };

}

function productInfo( product ) {

	return { guid: text( product.GlobalId ), type: product.isA(), name: text( product.Name ) };

}

export class Review {

	// The timeline of `schedule` (an IfcWorkSchedule), priced by `costSchedule`
	// (an IfcCostSchedule of the same file, or null). `tools` is { Sequence, Cost }.
	static timeline( file, schedule, costSchedule, { Sequence, Cost } ) {

		const rows = Sequence.taskRows( schedule );
		const byId = new Map( rows.map( ( row ) => [ row.id, row ] ) );
		const products = new Map(); // guid → { guid, type, name }
		const tasksOfGuid = new Map(); // guid → [ task ids ]

		const tasks = rows.map( ( row ) => {

			const entity = file.byId( row.id );
			let phase = row;
			while ( phase.parentId && byId.has( phase.parentId ) ) phase = byId.get( phase.parentId );
			const type = row.predefinedType;
			const outputs = [ ...SequenceUtil.getTaskOutputs( entity ) ].filter( ( p ) => p.GlobalId );
			const inputs = [ ...SequenceUtil.getTaskInputs( entity ) ].filter( ( p ) => p.GlobalId );
			const parts = [];
			const add = ( kind, list ) => {

				if ( ! list.length ) return;
				for ( const product of list ) {

					const info = productInfo( product );
					products.set( info.guid, info );
					if ( ! tasksOfGuid.has( info.guid ) ) tasksOfGuid.set( info.guid, [] );
					tasksOfGuid.get( info.guid ).push( row.id );

				}

				parts.push( { kind, guids: list.map( ( p ) => p.GlobalId ) } );

			};

			add( DEMOLISH.has( type ) ? 'demolish' : 'construct', outputs );
			if ( DEMOLISH.has( type ) ) add( 'demolish', inputs );
			else if ( TEMPORARY.has( type ) ) add( 'temporary', inputs );

			let start = toTime( row.start );
			let finish = toTime( row.finish );
			if ( Number.isFinite( start ) && ! Number.isFinite( finish ) ) finish = start;
			if ( ! Number.isFinite( start ) && Number.isFinite( finish ) ) start = finish;
			const dated = Number.isFinite( start );

			// A baseline copy declares the task it was copied from
			// (IfcRelDefinesByObject): `key` is that task's id, so a
			// baseline timeline and the plan line up task for task.
			const declaredBy = entity.IsDeclaredBy?.[ 0 ]?.RelatingObject;
			return {
				id: row.id,
				key: declaredBy?.isA( 'IfcTask' ) ? declaredBy.id() : row.id,
				parentId: row.parentId,
				depth: row.depth,
				phaseId: phase.id,
				phase: phase.name,
				name: row.name,
				identification: row.identification,
				predefinedType: type,
				status: row.status,
				isMilestone: row.isMilestone,
				isCritical: row.isCritical,
				completion: row.completion,
				hasChildren: row.hasChildren,
				start: dated ? start : null,
				finish: dated ? finish : null,
				parts,
				predecessors: ( entity.IsSuccessorFrom ?? [] ).map( ( rel ) => ( {
					id: rel.RelatingProcess.id(),
					type: text( rel.SequenceType ) || 'FINISH_START',
				} ) ),
				cost: 0,
			};

		} );

		const taskById = new Map( tasks.map( ( task ) => [ task.id, task ] ) );
		const dated = tasks.filter( ( task ) => task.start != null );
		const start = dated.length ? Math.min( ...dated.map( ( task ) => task.start ) ) : null;
		const finish = dated.length ? Math.max( ...dated.map( ( task ) => task.finish ) ) : null;

		const cost = Review.allocateCost( file, costSchedule, taskById, tasksOfGuid, Cost );

		const timeline = {
			schedule: { id: schedule.id(), name: text( schedule.Name ) || `Schedule #${ schedule.id() }` },
			costSchedule: costSchedule ? { id: costSchedule.id(), name: text( costSchedule.Name ) || `Cost schedule #${ costSchedule.id() }` } : null,
			currency: Cost.currency( file ),
			project: text( file.byType( 'IfcProject' )[ 0 ]?.Name ),
			start,
			finish,
			tasks,
			products: Object.fromEntries( products ),
			cost,
			site: site( file ),
		};
		timeline.insights = Review.insights( file, timeline, tasksOfGuid );
		return timeline;

	}

	// Spread each cost item over the schedule. An item assigned to tasks
	// (IfcRelAssignsToControl → IfcTask) is split between those tasks; an
	// item assigned to elements is split evenly between them, and each
	// element's share goes to the tasks that build, remove or use it. What
	// reaches no task is unscheduled. Within a task the money is spent
	// evenly from start to finish.
	static allocateCost( file, costSchedule, taskById, tasksOfGuid, Cost ) {

		const result = { total: 0, scheduled: 0, unscheduled: 0, unlinked: [] };
		if ( ! costSchedule ) return result;

		for ( const item of CostUtil.getScheduleCostItems( costSchedule ) ) {

			const data = Cost.itemData( file, item );
			const total = Number( data.totalCost ) || 0;
			if ( ! total ) continue;
			result.total += total;

			const processes = CostUtil.getCostItemAssignments( item, { filterByType: 'PROCESS' } )
				.map( ( process ) => taskById.get( process.id() ) )
				.filter( Boolean );
			let placed = 0;
			if ( processes.length ) {

				for ( const task of processes ) task.cost += total / processes.length;
				placed = total;

			} else {

				const guids = Cost.itemProducts( item );
				for ( const guid of guids ) {

					const owners = tasksOfGuid.get( guid ) ?? [];
					if ( ! owners.length ) continue;
					const share = total / guids.length;
					for ( const id of owners ) taskById.get( id ).cost += share / owners.length;
					placed += share;

				}

			}

			result.scheduled += placed;
			if ( total - placed > 0.005 ) {

				result.unlinked.push( { id: data.id, name: data.name, identification: data.identification, amount: total - placed } );

			}

		}

		result.unscheduled = result.total - result.scheduled;
		return result;

	}

	// Money spent by `t` (ms): each task spends its cost evenly over its span.
	static spentAt( timeline, t ) {

		let spent = 0;
		for ( const task of timeline.tasks ) {

			if ( ! task.cost || task.start == null ) continue;
			spent += task.cost * Review.fraction( task, t );

		}

		return spent;

	}

	// How far `task` has run at `t`: 0 before, 1 after, linear between.
	static fraction( task, t ) {

		if ( task.start == null ) return 0;
		if ( t >= task.finish ) return 1;
		if ( t <= task.start ) return 0;
		return ( t - task.start ) / ( task.finish - task.start );

	}

	// The site at `t`: what is done, running and next, and the money.
	static stateAt( timeline, t ) {

		const work = timeline.tasks.filter( ( task ) => task.start != null && ! task.hasChildren );
		const active = work.filter( ( task ) => t >= task.start && t < task.finish && ! task.isMilestone );
		const done = work.filter( ( task ) => t >= task.finish );
		const next = work
			.filter( ( task ) => task.start > t )
			.sort( ( a, b ) => a.start - b.start )[ 0 ] ?? null;
		const milestone = work
			.filter( ( task ) => task.isMilestone && task.start > t )
			.sort( ( a, b ) => a.start - b.start )[ 0 ] ?? null;

		// Elements standing on site at t, by what last happened to each.
		let built = 0;
		let total = 0;
		for ( const task of work ) {

			for ( const part of task.parts ) {

				if ( part.kind !== 'construct' ) continue;
				total += part.guids.length;
				if ( t >= task.finish ) built += part.guids.length;
				else if ( t > task.start ) built += part.guids.length * Review.fraction( task, t );

			}

		}

		const spent = Review.spentAt( timeline, t );
		const span = timeline.finish - timeline.start;
		return {
			t,
			day: Math.floor( ( t - timeline.start ) / DAY ) + 1,
			days: Math.round( span / DAY ),
			elapsed: span > 0 ? Math.min( 1, Math.max( 0, ( t - timeline.start ) / span ) ) : 0,
			active,
			done,
			next,
			milestone,
			built: total ? built / total : 0,
			spent,
			budget: timeline.cost.total,
		};

	}

	// Two programmes at one date: what the first (usually a baseline)
	// said would have happened by `t`, against what the second (the
	// current plan, or the recorded actuals in its dates) says. Tasks are
	// matched by `key`, so a baseline's copies line up with the plan's
	// originals. Element sets fall back to the other timeline's parts for
	// a matched task, because a baseline copy may not carry the product
	// assignments itself. Pure data — no viewer needed.
	static compareAt( expected, actual, t ) {

		const work = ( timeline ) => timeline.tasks.filter( ( task ) => ! task.hasChildren && task.start != null );
		const byKey = ( timeline ) => new Map( work( timeline ).map( ( task ) => [ task.key ?? task.id, task ] ) );
		const expectedByKey = byKey( expected );
		const actualByKey = byKey( actual );
		const done = ( task ) => t >= task.finish;
		const started = ( task ) => t >= task.start;
		const pick = ( map, test ) => [ ...map.values() ].filter( test );
		const expectedDone = pick( expectedByKey, done );
		const actualDone = pick( actualByKey, done );
		const expectedKeys = new Set( expectedDone.map( ( task ) => task.key ?? task.id ) );
		const actualKeys = new Set( actualDone.map( ( task ) => task.key ?? task.id ) );
		const expectedStartedKeys = new Set( pick( expectedByKey, started ).map( ( task ) => task.key ?? task.id ) );
		const actualStartedKeys = new Set( pick( actualByKey, started ).map( ( task ) => task.key ?? task.id ) );
		const nameOf = ( task ) => actualByKey.get( task.key ?? task.id ) ?? task;
		const guids = ( tasks, kind, otherByKey ) => {

			const out = new Set();
			for ( const task of tasks ) {

				const parts = task.parts.length ? task.parts : ( otherByKey.get( task.key ?? task.id )?.parts ?? [] );
				for ( const part of parts ) if ( part.kind === kind ) for ( const guid of part.guids ) out.add( guid );

			}

			return out;

		};

		const expectedBuilt = guids( expectedDone, 'construct', actualByKey );
		const actualBuilt = guids( actualDone, 'construct', expectedByKey );
		return {
			t,
			expected: Review.stateAt( expected, t ),
			actual: Review.stateAt( actual, t ),
			spentExpected: Review.spentAt( expected, t ),
			spentActual: Review.spentAt( actual, t ),
			// Should be finished by now (in the baseline) but is not, and
			// the reverse: finished ahead of the baseline.
			behind: expectedDone.filter( ( task ) => ! actualKeys.has( task.key ?? task.id ) ).map( nameOf ),
			ahead: actualDone.filter( ( task ) => ! expectedKeys.has( task.key ?? task.id ) ).map( nameOf ),
			// Started in one programme by now, not yet in the other.
			startedOnlyExpected: pick( expectedByKey, started ).filter( ( task ) => ! actualStartedKeys.has( task.key ?? task.id ) ).map( nameOf ),
			startedOnlyActual: pick( actualByKey, started ).filter( ( task ) => ! expectedStartedKeys.has( task.key ?? task.id ) ).map( nameOf ),
			builtOnlyExpected: [ ...expectedBuilt ].filter( ( guid ) => ! actualBuilt.has( guid ) ).length,
			builtOnlyActual: [ ...actualBuilt ].filter( ( guid ) => ! expectedBuilt.has( guid ) ).length,
			newTasks: [ ...actualByKey.values() ].filter( ( task ) => ! expectedByKey.has( task.key ?? task.id ) ),
			droppedTasks: [ ...expectedByKey.values() ].filter( ( task ) => ! actualByKey.has( task.key ?? task.id ) ).map( nameOf ),
		};

	}

	// The cumulative spend curve: `steps` + 1 points [ t, spent ].
	static curve( timeline, steps = 120 ) {

		const points = [];
		if ( timeline.start == null ) return points;
		const span = Math.max( DAY, timeline.finish - timeline.start );
		for ( let i = 0; i <= steps; i ++ ) {

			const t = timeline.start + ( span * i ) / steps;
			points.push( [ t, Review.spentAt( timeline, t ) ] );

		}

		return points;

	}

	// The dates worth stopping at: every task start and finish, sorted.
	static events( timeline ) {

		const set = new Set();
		for ( const task of timeline.tasks ) {

			if ( task.start == null ) continue;
			set.add( task.start );
			set.add( task.finish );

		}

		return [ ...set ].sort( ( a, b ) => a - b );

	}

	// Review checks, worst first. Each one says what is wrong and carries
	// what the panel needs to show it: elements, tasks or a date.
	//   { id, level: 'risk' | 'warn' | 'info' | 'good', icon, title, detail,
	//     guids?, taskIds?, at? }
	static insights( file, timeline, tasksOfGuid ) {

		const out = [];
		const money = ( value ) => `${ Math.round( value ).toLocaleString() }${ timeline.currency ? ` ${ timeline.currency }` : '' }`;
		const work = timeline.tasks.filter( ( task ) => ! task.hasChildren );
		const byId = new Map( timeline.tasks.map( ( task ) => [ task.id, task ] ) );

		// Logic: a successor that starts before its predecessor allows.
		const clashes = [];
		for ( const task of timeline.tasks ) {

			if ( task.start == null ) continue;
			for ( const link of task.predecessors ) {

				const before = byId.get( link.id );
				if ( ! before || before.start == null ) continue;
				const late = {
					FINISH_START: task.start < before.finish - DAY / 2,
					START_START: task.start < before.start - DAY / 2,
					FINISH_FINISH: task.finish < before.finish - DAY / 2,
					START_FINISH: task.finish < before.start - DAY / 2,
				}[ link.type ];
				if ( late ) clashes.push( { task, before } );

			}

		}

		if ( clashes.length ) {

			const first = clashes[ 0 ];
			out.push( {
				id: 'logic',
				level: 'risk',
				icon: 'link_off',
				title: `${ clashes.length } logic ${ clashes.length === 1 ? 'clash' : 'clashes' }`,
				detail: `“${ first.task.name }” starts before “${ first.before.name }” allows it to.`,
				taskIds: clashes.flatMap( ( c ) => [ c.task.id, c.before.id ] ),
				at: first.task.start,
			} );

		}

		// Elements built by two tasks.
		const doubled = [ ...tasksOfGuid ].filter( ( [ , ids ] ) => {

			const kinds = ids.map( ( id ) => byId.get( id ) ).filter( ( task ) => task.parts.some( ( part ) => part.kind === 'construct' ) );
			return kinds.length > 1;

		} ).map( ( [ guid ] ) => guid );
		if ( doubled.length ) {

			out.push( {
				id: 'doubled',
				level: 'risk',
				icon: 'content_copy',
				title: `${ doubled.length } ${ doubled.length === 1 ? 'element is' : 'elements are' } built twice`,
				detail: 'More than one task lists them as outputs, so they appear at the first and are counted in both.',
				guids: doubled,
			} );

		}

		// Elements that no task builds.
		const scheduled = new Set( tasksOfGuid.keys() );
		const missing = file.byType( 'IfcElement' )
			.filter( ( element ) => element.Representation && element.GlobalId && ! scheduled.has( element.GlobalId ) && ! NOT_BUILT.some( ( type ) => element.isA( type ) ) )
			.map( ( element ) => element.GlobalId );
		if ( missing.length ) {

			out.push( {
				id: 'unscheduled-elements',
				level: 'warn',
				icon: 'help_center',
				title: `${ missing.length } ${ missing.length === 1 ? 'element has' : 'elements have' } no task`,
				detail: 'They stand on site from day one in the animation. Link them to the task that builds them.',
				guids: missing,
			} );

		} else if ( scheduled.size ) {

			out.push( { id: 'all-scheduled', level: 'good', icon: 'task_alt', title: 'Every element is scheduled', detail: `${ scheduled.size } elements appear, go or come and go with a task.` } );

		}

		// Work tasks with nothing to show.
		const empty = work.filter( ( task ) => ! task.isMilestone && ! task.parts.length );
		if ( empty.length ) {

			out.push( {
				id: 'empty-tasks',
				level: 'info',
				icon: 'link',
				title: `${ empty.length } ${ empty.length === 1 ? 'task builds' : 'tasks build' } nothing visible`,
				detail: empty.slice( 0, 3 ).map( ( task ) => task.name ).join( ', ' ) + ( empty.length > 3 ? '…' : '' ),
				taskIds: empty.map( ( task ) => task.id ),
				at: empty.find( ( task ) => task.start != null )?.start,
			} );

		}

		const undated = work.filter( ( task ) => task.start == null );
		if ( undated.length ) {

			out.push( {
				id: 'undated',
				level: 'warn',
				icon: 'event_busy',
				title: `${ undated.length } ${ undated.length === 1 ? 'task has' : 'tasks have' } no dates`,
				detail: 'They are left out of the timeline.',
				taskIds: undated.map( ( task ) => task.id ),
			} );

		}

		// Money that no task spends.
		const { cost } = timeline;
		if ( cost.unscheduled > 0.5 ) {

			out.push( {
				id: 'unscheduled-cost',
				level: 'warn',
				icon: 'money_off',
				title: `${ money( cost.unscheduled ) } is not on the programme`,
				detail: cost.unlinked.slice( 0, 3 ).map( ( item ) => item.identification ? `${ item.identification } ${ item.name }` : item.name ).join( ', ' ) + ( cost.unlinked.length > 3 ? '…' : '' ),
			} );

		} else if ( cost.total > 0 ) {

			out.push( { id: 'all-priced', level: 'good', icon: 'savings', title: 'The whole budget is on the programme', detail: `${ money( cost.total ) } spread over the tasks that build what it prices.` } );

		}

		if ( timeline.start != null ) {

			// Peak week of spending, and the busiest moment on site.
			let peak = { t: null, amount: 0 };
			for ( let t = timeline.start; t < timeline.finish; t += 7 * DAY ) {

				const amount = Review.spentAt( timeline, t + 7 * DAY ) - Review.spentAt( timeline, t );
				if ( amount > peak.amount ) peak = { t, amount };

			}

			if ( peak.t != null ) {

				out.push( {
					id: 'peak-spend',
					level: 'info',
					icon: 'local_fire_department',
					title: `Peak spend: ${ money( peak.amount ) } in one week`,
					detail: `From ${ new Date( peak.t ).toDateString() }. Check cash flow and site resources around then.`,
					at: peak.t + 3.5 * DAY,
				} );

			}

			let busiest = { t: null, count: 0, ids: [] };
			for ( const t of Review.events( timeline ) ) {

				const probe = t + DAY / 2;
				const running = work.filter( ( task ) => ! task.isMilestone && probe >= task.start && probe < task.finish );
				if ( running.length > busiest.count ) busiest = { t: probe, count: running.length, ids: running.map( ( task ) => task.id ) };

			}

			if ( busiest.count > 1 ) {

				out.push( {
					id: 'busiest',
					level: 'info',
					icon: 'groups',
					title: `${ busiest.count } trades on site at once`,
					detail: `On ${ new Date( busiest.t ).toDateString() }. Look for clashes between work areas.`,
					taskIds: busiest.ids,
					at: busiest.t,
				} );

			}

			const critical = work.filter( ( task ) => task.isCritical );
			if ( critical.length ) {

				out.push( {
					id: 'critical',
					level: 'info',
					icon: 'bolt',
					title: `${ critical.length } of ${ work.length } tasks are critical`,
					detail: 'A day lost on any of them moves completion. Colour by "Critical path" to see them.',
					taskIds: critical.map( ( task ) => task.id ),
				} );

			}

		}

		const order = { risk: 0, warn: 1, info: 2, good: 3 };
		return out.sort( ( a, b ) => order[ a.level ] - order[ b.level ] );

	}

}

export default Review;
