// This file was generated with the assistance of an AI coding tool.
//
// The project review: the programme, the cost plan and the resources as one
// linked model, so that a reviewer can pick anything and see what goes with
// it. The review data of a day (plain JSON) becomes the linked model again.
//
// Keys: task:<id>, cost:<WBS code>, crew:<trade>, equip:<tag>, mat:<material>, order:<id>.
// A task is priced by its cost lines and uses crews, equipment and materials;
// orders commit lines and are for tasks; a hire order hires equipment; a
// variation varies an order.

import { parse, DAY } from './ifc.js';
import type {
	CostRow, Day, Links, Programme, Progress, Review, ReviewData, ReviewItem, ReviewLedger, ReviewModel, ReviewModelInput, ReviewTask,
} from './types.js';

/** The key of an item: '<kind>:<id>'. */
export const keyOf = ( kind: string, id: string ): string => `${ kind }:${ id }`;

/** The kind and the id of a key. */
export function splitKey( key: string ): { kind: string, id: string } {

	const at = key.indexOf( ':' );
	return { kind: key.slice( 0, at ), id: key.slice( at + 1 ) };

}

/** The code of the line above a WBS code, or null. */
export const parentOf = ( code: string ): string | null => ( code.includes( '.' ) ? code.slice( 0, code.lastIndexOf( '.' ) ) : null );

/** A frozen review (plain JSON) with `links`, `item` and `label` working again. */
export function hydrateReview( data: ReviewData ): ReviewModel {

	const cost = data.cost;
	const rows = cost?.rows ?? [];
	const byCode = new Map( rows.map( ( row ) => [ row.code, row ] ) );
	const ledger: ReviewLedger | null = cost ? {
		project: cost.root,
		nodes: new Map( rows.map( ( row ) => [ row.code, { parent: row.parent, children: row.children, task: row.task ?? null, asset: row.asset ?? null, name: row.name } ] ) ),
		status: ( code ) => byCode.get( code ) ?? null,
		total: () => cost.total,
		contingency: () => cost.contingency,
		transactions: cost.transactions ?? [],
		changes: cost.changes ?? [],
		checks: () => ( cost.over ?? [] ).map( ( wbs ) => ( { rule: 'R_BUDGET_COVERED', wbs } ) ),
	} : null;
	return reviewModel( {
		today: data.today ?? null, start: data.start, finish: data.finish, weeks: data.weeks,
		tasks: data.tasks, crews: data.crews, equipment: data.equipment, materials: data.materials, orders: data.orders, ledger,
	} );

}

/** The linked review model of tasks, resources, orders and a cost plan. */
export function reviewModel( { today, start, finish, weeks, tasks, crews, equipment, materials, orders, ledger }: ReviewModelInput ): ReviewModel {

	const weekOf = ( day: Day ) => Math.floor( ( parse( day ) - parse( weeks[ 0 ]! ) ) / ( 7 * DAY ) );
	const taskById = new Map( tasks.map( ( t ) => [ t.id, t ] ) );
	const orderById = new Map( orders.map( ( o ) => [ o.id, o ] ) );
	const variationsOf = ( id: string ) => orders.filter( ( o ) => o.varies === id );

	// --- Cost lines -----------------------------------------------------------------------

	const ancestors = ( code: string | null ): string[] => {

		const out: string[] = [];
		for ( let c = code && parentOf( code ); c; c = parentOf( c ) ) out.push( c );
		return out;

	};

	const leavesUnder = ( code: string ): string[] => {

		const out: string[] = [];
		const walk = ( c: string ): void => {

			const node = ledger?.nodes.get( c );
			if ( ! node ) return;
			if ( node.children.length ) node.children.forEach( walk );
			else out.push( c );

		};

		walk( code );
		return out;

	};

	const costRow = ( code: string ): CostRow | null => {

		const node = ledger?.nodes.get( code );
		if ( ! ledger || ! node ) return null;
		const status = ledger.status( code );
		return status && { ...status, key: keyOf( 'cost', code ), parent: node.parent, children: node.children, level: code.split( '.' ).length - 1, leaf: ! node.children.length };

	};

	// --- Links ----------------------------------------------------------------------------

	const uniq = <T>( items: ( T | null | undefined | '' )[] ): T[] => [ ...new Set( items.filter( ( x ): x is T => Boolean( x ) ) ) ];

	function fromTasks( ids: string[] ) {

		const found = ids.map( ( id ) => taskById.get( id ) ).filter( ( t ): t is ReviewTask => Boolean( t ) );
		return {
			crews: uniq<string>( found.map( ( t ) => t.trade ) ),
			equipment: uniq<string>( found.flatMap( ( t ) => t.equipment ) ),
			materials: uniq<string>( found.flatMap( ( t ) => t.materials.map( ( m ) => m.material ) ) ),
			// The lines that price the tasks (a task priced by many lines has no single line of its own).
			cost: uniq<string>( found.flatMap( ( t ) => ( t.budgetLines?.length ? t.budgetLines : [ t.wbs ] ) ) ),
		};

	}

	const ordersOnLines = ( codes: string[] ): string[] => {

		const set = new Set<string | null>( codes );
		return orders.filter( ( o ) => o.lines.some( ( l ) => set.has( l.wbs ) ) ).map( ( o ) => o.id );

	};

	/** Everything linked to one item, by kind, and the set of keys to highlight. */
	function links( key: string ): Links {

		const { kind, id } = splitKey( key );
		let out: Omit<Links, 'costPath' | 'keys' | 'logic'> = { tasks: [], cost: [], crews: [], equipment: [], materials: [], orders: [], before: [], after: [] };
		if ( kind === 'task' ) {

			const t = taskById.get( id );
			if ( t ) {

				out = { ...out, tasks: [ id ], ...fromTasks( [ id ] ), before: t.before, after: t.after };
				// Orders on its line, and those placed for it on other lines (a mobile crane for its pour).
				out.orders = uniq<string>( [ ...ordersOnLines( out.cost ), ...orders.filter( ( o ) => o.lines.some( ( l ) => l.task === id ) ).map( ( o ) => o.id ) ] );
				out.cost = uniq<string>( [ ...out.cost, ...out.orders.flatMap( ( o ) => orderById.get( o )!.lines.filter( ( l ) => l.task === id ).map( ( l ) => l.wbs ) ) ] );
				// Not the line above the lines that price it (the common parent of a task priced by many lines).
				const cost = out.cost;
				out.cost = cost.filter( ( c ) => ! cost.some( ( o ) => o !== c && o.startsWith( `${ c }.` ) ) );

			}

		} else if ( kind === 'cost' && ledger?.nodes.has( id ) ) {

			const leaves = leavesUnder( id );
			const ids = uniq<string>( leaves.map( ( c ) => ledger.nodes.get( c )!.task ) );
			const res = fromTasks( ids );
			const assetsOfLines = uniq<string>( leaves.map( ( c ) => ledger.nodes.get( c )!.asset ) );
			out = { ...out, tasks: ids, ...res, equipment: uniq<string>( [ ...res.equipment, ...assetsOfLines ] ), cost: uniq<string>( [ id, ...leaves ] ), orders: ordersOnLines( leaves ) };

		} else if ( kind === 'crew' ) {

			const crew = crews.find( ( c ) => c.id === id );
			if ( crew ) {

				const res = fromTasks( crew.tasks );
				out = { ...out, tasks: crew.tasks, crews: [ id ], materials: res.materials, equipment: res.equipment, cost: res.cost, orders: uniq<string>( [ crew.order, ...( crew.order ? variationsOf( crew.order ).map( ( o ) => o.id ) : [] ) ] ) };

			}

		} else if ( kind === 'equip' ) {

			const e = equipment.find( ( x ) => x.id === id );
			if ( e ) {

				const res = fromTasks( e.tasks );
				const charged = orders.filter( ( o ) => e.orders.includes( o.id ) ).flatMap( ( o ) => o.lines.map( ( l ) => l.wbs ) );
				out = { ...out, tasks: e.tasks, equipment: [ id ], crews: res.crews, cost: uniq<string>( [ e.hire, ...charged, ...res.cost ] ), orders: e.orders };

			}

		} else if ( kind === 'mat' ) {

			const m = materials.find( ( x ) => x.id === id );
			if ( m ) {

				const res = fromTasks( m.tasks );
				out = { ...out, tasks: m.tasks, materials: [ id ], crews: res.crews, equipment: res.equipment, cost: res.cost };

			}

		} else if ( kind === 'order' ) {

			const o = orderById.get( id );
			if ( o ) {

				const ids = uniq<string>( o.lines.map( ( l ) => l.task ) );
				const res = fromTasks( ids );
				out = {
					...out, tasks: ids, crews: uniq<string>( [ o.type === 'SUBCONTRACT' ? o.trade : null ] ), equipment: uniq<string>( [ o.asset ] ),
					materials: [], cost: uniq<string>( o.lines.map( ( l ) => l.wbs ) ), orders: uniq<string>( [ id, o.varies, ...variationsOf( id ).map( ( v ) => v.id ) ] ),
				};
				if ( o.type === 'SUBCONTRACT' ) out.equipment = uniq<string>( [ ...out.equipment, ...res.equipment ] );

			}

		}

		// Summary lines above every linked line, so the WBS tree shows the path.
		const costWithParents = uniq<string>( [ ...out.cost, ...out.cost.flatMap( ancestors ) ] );
		const keys = new Set( [
			...out.tasks.map( ( x ) => keyOf( 'task', x ) ), ...costWithParents.map( ( x ) => keyOf( 'cost', x ) ), ...out.crews.map( ( x ) => keyOf( 'crew', x ) ),
			...out.equipment.map( ( x ) => keyOf( 'equip', x ) ), ...out.materials.map( ( x ) => keyOf( 'mat', x ) ), ...out.orders.map( ( x ) => keyOf( 'order', x ) ),
		] );
		const logic = new Set( [ ...out.before, ...out.after ].map( ( x ) => keyOf( 'task', x ) ) );
		return { ...out, costPath: costWithParents, keys, logic };

	}

	/** The item behind a key, for the inspector. */
	function item( key: string ): ReviewItem | null {

		const { kind, id } = splitKey( key );
		if ( kind === 'task' ) return taskById.get( id ) ?? null;
		if ( kind === 'cost' ) return ledger ? costRow( id ) : null;
		if ( kind === 'crew' ) return crews.find( ( x ) => x.id === id ) ?? null;
		if ( kind === 'equip' ) return equipment.find( ( x ) => x.id === id ) ?? null;
		if ( kind === 'mat' ) return materials.find( ( x ) => x.id === id ) ?? null;
		if ( kind === 'order' ) return orderById.get( id ) ?? null;
		return null;

	}

	/** The label of a key: the name, '<code> <name>' for a cost line, '<id> <supplier>' for an order. */
	function label( key: string ): string {

		const { kind, id } = splitKey( key );
		if ( kind === 'task' ) return taskById.get( id )?.name ?? id;
		if ( kind === 'cost' ) {

			const row = ledger ? costRow( id ) : null;
			return row ? `${ id } ${ row.name }` : id;

		}

		if ( kind === 'order' ) {

			const order = orderById.get( id );
			return order ? `${ id } ${ order.supplier }` : id;

		}

		const it = item( key );
		return it && 'name' in it ? it.name : id;

	}

	return {
		today, start, finish, weeks, weekOf,
		tasks, crews, equipment, materials, orders,
		cost: ledger ? {
			root: ledger.project, row: costRow, total: ledger.total(), contingency: ledger.contingency(), transactions: ledger.transactions, changes: ledger.changes,
			over: ledger.checks().filter( ( f ) => f.rule === 'R_BUDGET_COVERED' ).map( ( f ) => f.wbs ),
		} : null,
		links, item, label, ancestors,
	};

}

/** The review of a day with the progress entered, as the review page shows it, with the status date of the file. */
export function reviewOf( programme: Programme, day: Day | null, progress: Progress ): Review {

	return { ...hydrateReview( programme.review( day, progress ) ), statusDate: programme.statusDate };

}

/**
 * The day of the review: the status date of the file (moved into the working
 * days of the programme), else the first working day. Null without tasks.
 */
export function reviewDay( programme: Programme ): Day | null {

	const { calendar, start, finish, statusDate } = programme;
	if ( ! start || ! finish ) return null;
	const firstDay = calendar.nextWorkday( start );
	const lastDay = calendar.prevWorkday( finish );
	if ( ! statusDate ) return firstDay;
	const day = calendar.nextWorkday( statusDate < firstDay ? firstDay : statusDate > lastDay ? lastDay : statusDate );
	return day > lastDay ? lastDay : day;

}
