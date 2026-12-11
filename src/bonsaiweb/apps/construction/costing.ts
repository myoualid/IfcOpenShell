// This file was generated with the assistance of an AI coding tool.
//
// Costing (5D): cost schedules and their item tree, with ifcopenshell
// api/cost and util/cost. An item has quantities (typed in, or taken off
// the products it controls, as Bonsai does) and values; its total is the
// total quantity × the sum of its applied values (util/cost
// calculate_applied_value: a SUM value adds the children). An item with no
// value adds the totals of its children. An item that controls tasks spreads
// its total over their dates: the cash flow and the earned value.
//
// api/cost add_cost_schedule writes UpdateDate with datetime2ifc, which is
// not transpiled in the JS port: the schedule is made with api/root.

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { assignControl } from '@aeco-dev/ifcopenshell/api/control';
import { addCostItem as apiAddCostItem, addCostItemQuantity, addCostValue, assignCostItemQuantity, editCostItem, editCostItemQuantity, editCostValue, editCostValueFormula } from '@aeco-dev/ifcopenshell/api/cost';
import { createEntity } from '@aeco-dev/ifcopenshell/api/root';
import { calculateAppliedValue, getCostItemAssignments, getCostItemsForProduct, getNestedCostItems, getRootCostItems, getScheduleCostItems, getTotalQuantity, serialiseCostValue } from '@aeco-dev/ifcopenshell/util/cost';
import { WEEKDAYS, addDays, isWorkday, workdaysBetween } from './calendar.js';
import type { Calendar } from './calendar.js';
import { quantityValue, readQuantity, text } from './ifc.js';
import type { Day, Quantity } from './ifc.js';
import { plannedShare, taskRow } from './planning.js';
import type { TaskRow } from './planning.js';

/** A value of an item: an amount, a share of its rate (Labour, Material…), or both. */
export interface CostValue {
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

/** A cost schedule. */
export function addCostSchedule( file: File, { name, predefinedType = 'BUDGET', status }: { name: string; predefinedType?: string; status?: string } ): EntityInstance {

	const schedule = createEntity( file, { ifcClass: 'IfcCostSchedule', name, predefinedType } );
	schedule.UpdateDate = new Date().toISOString().slice( 0, 19 );
	if ( status ) schedule.Status = status;
	return schedule;

}

/** A cost item: a root item of `schedule`, or an item nested in `parent`. */
export function addCostItem( file: File, { schedule, parent, name, identification }: { schedule?: EntityInstance; parent?: EntityInstance; name: string; identification?: string } ): EntityInstance {

	if ( ! schedule && ! parent ) throw new Error( 'A cost item needs a schedule or a parent item' );
	const item = apiAddCostItem( file, parent ? { costItem: parent } : { costSchedule: schedule } );
	editCostItem( file, item, { Name: name, ...( identification ? { Identification: identification } : {} ) } );
	return item;

}

/** Adds a quantity to an item. */
export function addQuantity( file: File, item: EntityInstance, { ifcClass, value }: Quantity, name?: string ): void {

	const quantity = addCostItemQuantity( file, item, { ifcClass } );
	editCostItemQuantity( file, quantity, { ...( name ? { Name: name } : {} ), ...quantityValue( quantity, value ) } );

}

/** Adds values to an item. */
export function addValues( file: File, item: EntityInstance, values: CostValue[] ): void {

	for ( const { value, category } of values ) editCostValue( file, addCostValue( file, item ), { AppliedValue: value, Category: category ?? null } );

}

/**
 * Adds a value written as a formula, as in Bonsai: '120 + 45', or
 * 'SUM()' for the sum of the children (api/cost edit_cost_value_formula).
 */
export function addFormula( file: File, item: EntityInstance, formula: string ): void {

	editCostValueFormula( file, addCostValue( file, item ), formula );

}

/** The item controls these objects: the tasks it pays for, or other products. */
export const assignCostItem = ( file: File, item: EntityInstance, objects: EntityInstance[] ) => assignControl( file, item, objects );

/**
 * Quantity take-off (api/cost assign_cost_item_quantity): the item controls
 * the products and takes the quantity `name` of each one ('NetVolume' of
 * Qto_WallBaseQuantities) as its own. Gives the total quantity.
 */
export function takeOff( file: File, item: EntityInstance, products: EntityInstance[], name: string ): Quantity | null {

	assignCostItemQuantity( file, item, products, { propName: name } );
	return itemQuantity( item );

}

/** The root items of a cost schedule. */
export const rootItems = ( schedule: EntityInstance ): EntityInstance[] => getRootCostItems( schedule );

/** Each item of a cost schedule, depth first. */
export const costItemsOf = ( schedule: EntityInstance ): EntityInstance[] => getScheduleCostItems( schedule );

/** The total quantity of an item (util/cost get_total_quantity) and its class, or null when it has none. */
export function itemQuantity( item: EntityInstance ): Quantity | null {

	const first = readQuantity( item.CostQuantities?.[ 0 ] );
	return first ? { ifcClass: first.ifcClass, value: getTotalQuantity( item ) ?? 0 } : null;

}

/** The total of an item: its total quantity (1 when none) × the sum of its applied values; with no value, the sum of its children. */
export function itemTotal( item: EntityInstance ): number {

	const values: EntityInstance[] = item.CostValues ?? [];
	if ( ! values.length ) return getNestedCostItems( item ).reduce( ( sum, child ) => sum + itemTotal( child ), 0 );
	return ( getTotalQuantity( item ) ?? 1 ) * values.reduce( ( sum, value ) => sum + calculateAppliedValue( item, value ), 0 );

}

/** One item as plain data. */
export function costRow( item: EntityInstance ): CostRow {

	const values: CostValue[] = ( item.CostValues ?? [] ).map( ( value: EntityInstance ) => ( { value: calculateAppliedValue( item, value ), ...( value.Category ? { category: text( value.Category ) } : {} ) } ) );
	const parent = ( item.Nests ?? [] )[ 0 ]?.RelatingObject;
	let depth = 0;
	for ( let up = parent; up?.isA( 'IfcCostItem' ); up = up.Nests?.[ 0 ]?.RelatingObject ) depth ++;
	return {
		id: item.GlobalId,
		name: text( item.Name ),
		identification: text( item.Identification ),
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

/** The items of a cost schedule as plain data, depth first. */
export const costRows = ( schedule: EntityInstance ) => costItemsOf( schedule ).map( costRow );

/** The total of a cost schedule: the sum of its root items. */
export const scheduleTotal = ( schedule: EntityInstance ) => rootItems( schedule ).reduce( ( sum, item ) => sum + itemTotal( item ), 0 );

/** The items that price a product, as plain data. */
export const productCosts = ( product: EntityInstance ) => getCostItemsForProduct( product ).map( costRow );

/** The formula of a value, as Bonsai writes it (util/cost serialise_cost_value). */
export const formulaOf = ( value: EntityInstance ) => serialiseCostValue( value );

// Each item of the schedule that controls tasks, with its total and those tasks.
const budgetLines = ( schedule: EntityInstance ) => costItemsOf( schedule )
	.map( ( item ) => ( { total: itemTotal( item ), tasks: getCostItemAssignments( item, { filterByType: 'PROCESS' } ).map( taskRow ) as TaskRow[] } ) )
	.filter( ( line ) => line.tasks.length );

/**
 * The planned cost by month: the total of each item that controls tasks,
 * shared among its tasks by work days, and spread evenly over those days.
 */
export function cashFlow( schedule: EntityInstance, calendar: Calendar = WEEKDAYS ): CashFlowRow[] {

	const months = new Map<string, number>();
	const add = ( day: Day, value: number ) => months.set( day.slice( 0, 7 ), ( months.get( day.slice( 0, 7 ) ) ?? 0 ) + value );
	for ( const { total, tasks } of budgetLines( schedule ) ) {

		const dated = tasks.filter( ( task ) => task.start && task.finish );
		const perDay = total / dated.reduce( ( sum, task ) => sum + Math.max( 1, workdaysBetween( calendar, task.start!, task.finish! ) ), 0 );
		for ( const task of dated ) {

			let worked = 0;
			for ( let day = task.start!; day <= task.finish!; day = addDays( day, 1 ) ) if ( isWorkday( calendar, day ) && ++ worked ) add( day, perDay );
			if ( ! worked ) add( task.start!, perDay ); // a task with no work day pays on its start

		}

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
 */
export function earnedValue( schedule: EntityInstance, on: Day, calendar: Calendar = WEEKDAYS ): EarnedValue {

	let planned = 0;
	let earned = 0;
	let budget = 0;
	for ( const { total, tasks } of budgetLines( schedule ) ) {

		budget += total;
		const share = total / tasks.length;
		for ( const task of tasks ) {

			planned += share * plannedShare( task, on, calendar );
			earned += share * ( task.actualFinish && task.actualFinish <= on ? 1 : task.completion ?? 0 );

		}

	}

	return { planned, earned, spi: planned ? earned / planned : 1, budget };

}
