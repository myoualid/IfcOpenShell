// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import { calculateAppliedValue, getCostItemAssignments, getCostItemsForProduct, getNestedCostItems, getRootCostItems, getScheduleCostItems, getTotalQuantity } from '../../util/cost.js';
import { deriveCalendar } from '../../util/sequence.js';
import { asText } from '../shared/values.js';
import { type Day, type TaskRow, plannedShare, taskRow, workedDays } from '../schedule/tasks.js';
import { type Quantity, getQuantity } from '../shared/quantity.js';

/** A value of an item: an amount, a share of its rate (Labour, Material…), or both. */
export interface CostValue {
	/** the STEP id of the IfcCostValue */
	id: number;
	value: number;
	category?: string;
}

/** A cost item as plain data. */
export interface CostRow {
	id: string;
	name: string;
	identification: string;
	parent: string | null;
	depth: number;
	quantity: Quantity | null;
	/** each value of the item, as util/cost applies it */
	values: CostValue[];
	/** the sum of the values: the cost of one unit */
	rate: number;
	total: number;
	/** the GlobalIds of the products and the tasks the item controls */
	products: string[];
	tasks: string[];
}

/** The cost of one month. */
export interface CashFlowRow {
	/** 'YYYY-MM' */
	month: string;
	planned: number;
	cumulative: number;
}

/** The earned value at a status date. */
export interface EarnedValue {
	/** planned value: the budget of the work the plan has done */
	planned: number;
	/** earned value: the budget of the work done */
	earned: number;
	/** schedule performance index, earned / planned (1 when nothing is planned yet) */
	spi: number;
	/** the budget of all the items that control tasks */
	budget: number;
}

/** The total quantity of an item (util/cost get_total_quantity) and its class, or null when it has none. */
function itemQuantity( item: EntityInstance ): Quantity | null {

	const first = getQuantity( item.CostQuantities?.[ 0 ] );
	return first ? { ifcClass: first.ifcClass, value: getTotalQuantity( item ) ?? 0 } : null;

}

/** The total of an item: its total quantity (1 when none) × the sum of its applied values; with no value, the sum of its children. */
function itemTotal( item: EntityInstance ): number {

	const values: EntityInstance[] = item.CostValues ?? [];
	if ( ! values.length ) return getNestedCostItems( item ).reduce( ( sum, child ) => sum + itemTotal( child ), 0 );
	return ( getTotalQuantity( item ) ?? 1 ) * values.reduce( ( sum, value ) => sum + calculateAppliedValue( item, value ), 0 );

}

/** One item as plain data. */
function costRow( item: EntityInstance ): CostRow {

	const values: CostValue[] = ( item.CostValues ?? [] ).map( ( value: EntityInstance ) => ( { id: value.id(), value: calculateAppliedValue( item, value ), ...( value.Category ? { category: asText( value.Category ) } : {} ) } ) );
	const parent = ( item.Nests ?? [] )[ 0 ]?.RelatingObject;
	let depth = 0;
	for ( let up = parent; up?.isA( 'IfcCostItem' ); up = up.Nests?.[ 0 ]?.RelatingObject ) depth ++;
	return {
		id: item.GlobalId,
		name: asText( item.Name ),
		identification: asText( item.Identification ),
		parent: parent?.isA( 'IfcCostItem' ) ? parent.GlobalId : null,
		depth,
		quantity: itemQuantity( item ),
		values,
		rate: values.reduce( ( sum, value ) => sum + value.value, 0 ),
		total: itemTotal( item ),
		products: getCostItemAssignments( item, { filterByType: 'PRODUCT' } ).map( ( object ) => object.GlobalId ),
		tasks: getCostItemAssignments( item, { filterByType: 'PROCESS' } ).map( ( object ) => object.GlobalId ),
	};

}

/**
 * The items of a cost schedule as plain data, depth first: quantity, values,
 * rate, total, and the products and tasks each one controls.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { listCostItems } from 'ifcopenshell/toolkit/cost';
 *
 * const ifc = open( await readFile( 'plan.ifc' ) );
 * const schedule = ifc.byType( 'IfcCostSchedule' )[ 0 ];
 * if ( schedule ) for ( const item of listCostItems( schedule ) ) console.log( '  '.repeat( item.depth ), item.name, item.total );
 * ```
 */
export const listCostItems = ( schedule: EntityInstance ): CostRow[] => getScheduleCostItems( schedule ).map( costRow );

/**
 * The total of a cost schedule: the sum of its root items.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { scheduleTotal } from 'ifcopenshell/toolkit/cost';
 *
 * const ifc = open( await readFile( 'plan.ifc' ) );
 * const schedule = ifc.byType( 'IfcCostSchedule' )[ 0 ];
 * if ( schedule ) console.log( scheduleTotal( schedule ) );
 * ```
 */
export const scheduleTotal = ( schedule: EntityInstance ): number => getRootCostItems( schedule ).reduce( ( sum, item ) => sum + itemTotal( item ), 0 );

/**
 * The cost items that price a product, as plain data.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { listProductCosts } from 'ifcopenshell/toolkit/cost';
 *
 * const ifc = open( await readFile( 'plan.ifc' ) );
 * const wall = ifc.byType( 'IfcWall' )[ 0 ];
 * if ( wall ) for ( const item of listProductCosts( wall ) ) console.log( item.name, item.total );
 * ```
 */
export const listProductCosts = ( product: EntityInstance ): CostRow[] => getCostItemsForProduct( product ).map( costRow );

/** A task as plain data, with its work calendar (util/sequence derive_calendar). */
type DatedTask = TaskRow & { calendar: EntityInstance | null };

/** Each item of a cost schedule that controls tasks: its total, and those tasks. */
const budgetLines = ( schedule: EntityInstance ): { total: number, tasks: DatedTask[] }[] => getScheduleCostItems( schedule )
	.map( ( item ) => ( { total: itemTotal( item ), tasks: getCostItemAssignments( item, { filterByType: 'PROCESS' } ).map( ( task ) => ( { ...taskRow( task ), calendar: deriveCalendar( task ) } ) ) } ) )
	.filter( ( line ) => line.tasks.length );

/**
 * The Currency code of the first IfcMonetaryUnit of a file ('GBP', 'EUR'…),
 * or '' when it has none.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { getCurrency } from 'ifcopenshell/toolkit/cost';
 *
 * const ifc = open( await readFile( 'plan.ifc' ) );
 * console.log( getCurrency( ifc ) );   // 'GBP'
 * ```
 */
export const getCurrency = ( file: File ): string => asText( file.byType( 'IfcMonetaryUnit' )[ 0 ]?.Currency );

/**
 * The planned cost by month: the total of each item that controls tasks,
 * shared among its tasks by the days they work, and spread evenly over
 * those days. Each task works by its work calendar; with none, every day.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { cashFlow } from 'ifcopenshell/toolkit/cost';
 *
 * const ifc = open( await readFile( 'plan.ifc' ) );
 * const schedule = ifc.byType( 'IfcCostSchedule' )[ 0 ];
 * if ( schedule ) for ( const row of cashFlow( schedule ) ) console.log( row.month, row.planned, row.cumulative );
 * ```
 */
export function cashFlow( schedule: EntityInstance ): CashFlowRow[] {

	const months = new Map<string, number>();
	const add = ( day: Day, value: number ) => months.set( day.slice( 0, 7 ), ( months.get( day.slice( 0, 7 ) ) ?? 0 ) + value );
	for ( const { total, tasks } of budgetLines( schedule ) ) {

		// a task with no work day pays on its start
		const days = tasks.filter( ( task ) => task.start && task.finish ).map( ( task ) => {

			const worked = workedDays( task.calendar, task.start!, task.finish! );
			return worked.length ? worked : [ task.start! ];

		} );
		const perDay = total / days.reduce( ( sum, list ) => sum + list.length, 0 );
		for ( const day of days.flat() ) add( day, perDay );

	}

	let cumulative = 0;
	return [ ...months.keys() ].sort().map( ( month ) => {

		const planned = months.get( month )!;
		cumulative += planned;
		return { month, planned, cumulative };

	} );

}

/**
 * The earned value at a status date: what the plan has done and what was
 * done, each in budget. A task with no recorded completion has done
 * nothing, unless it has finished.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { earnedValue } from 'ifcopenshell/toolkit/cost';
 *
 * const ifc = open( await readFile( 'plan.ifc' ) );
 * const schedule = ifc.byType( 'IfcCostSchedule' )[ 0 ];
 * if ( schedule ) console.log( earnedValue( schedule, '2027-02-01' ) );   // { planned, earned, spi, budget }
 * ```
 */
export function earnedValue( schedule: EntityInstance, on: Day ): EarnedValue {

	let planned = 0;
	let earned = 0;
	let budget = 0;
	for ( const { total, tasks } of budgetLines( schedule ) ) {

		budget += total;
		const share = total / tasks.length;
		for ( const task of tasks ) {

			planned += share * plannedShare( task, on, task.calendar );
			earned += share * ( task.actualFinish && task.actualFinish <= on ? 1 : task.completion ?? 0 );

		}

	}

	return { planned, earned, spi: planned ? earned / planned : 1, budget };

}
