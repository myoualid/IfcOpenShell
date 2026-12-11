// This file was generated with the assistance of an AI coding tool.
//
// Costing (5D): cost schedules and their item tree. An item has a quantity
// (typed in, or taken off the products it controls) and rates; its total is
// quantity × rate, and an item with no rate sums its children. An item that
// controls tasks spreads its total over their dates: the cash flow and the
// earned value.

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { WEEKDAYS, workdaysBetween, addDays } from './calendar.js';
import type { Calendar } from './calendar.js';
import { addQuantity, addRoot, assignControl, children, controlled, controlsOf, money, nest, numberOf, parentOf, productQuantity, readQuantity, text } from './ifc.js';
import type { Day, Quantity } from './ifc.js';
import { plannedShare, taskRow } from './planning.js';
import type { TaskRow } from './planning.js';

/** A share of the rate of an item: Labour, Material, Plant… */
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
	values: CostValue[];
	/** the sum of the values: the cost of one unit */
	rate: number;
	total: number;
	/** the GlobalIds of the products and the tasks the item controls */
	products: string[];
	tasks: string[];
}

/** The cost of one period. */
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
export function addCostSchedule( file: File, { name, predefinedType = 'BUDGET', status = '' }: { name: string; predefinedType?: string; status?: string } ): EntityInstance {

	return addRoot( file, 'IfcCostSchedule', { Name: name, PredefinedType: predefinedType, Status: status || null, UpdateDate: new Date().toISOString().slice( 0, 19 ) } );

}

/** A cost item: a root item of `schedule`, or an item nested in `parent`. */
export function addCostItem( file: File, { schedule, parent, name, identification = '' }: { schedule?: EntityInstance; parent?: EntityInstance; name: string; identification?: string } ): EntityInstance {

	const item = addRoot( file, 'IfcCostItem', { Name: name, Identification: identification || null, PredefinedType: 'NOTDEFINED' } );
	if ( parent ) nest( file, parent, item );
	else if ( schedule ) assignControl( file, schedule, [ item ] );
	else throw new Error( 'A cost item needs a schedule or a parent item' );
	return item;

}

/** Sets the quantity of an item. */
export function setCostQuantity( file: File, item: EntityInstance, quantity: Quantity ): void {

	item.CostQuantities = [ addQuantity( file, quantity ) ];

}

/** Sets the values of an item: the shares of its rate. */
export function setCostValues( file: File, item: EntityInstance, values: CostValue[] ): void {

	item.CostValues = values.map( ( { value, category } ) => file.create( 'IfcCostValue', { AppliedValue: money( file, value ), Category: category ?? null } ) );

}

/** The item controls these objects: the products it prices, the tasks it pays for. */
export const assignCostItem = ( file: File, item: EntityInstance, objects: EntityInstance[] ) => assignControl( file, item, objects );

/**
 * Quantity take-off: the item controls the products, and its quantity is
 * the sum of their quantity `name` ('NetVolume' of Qto_WallBaseQuantities).
 * A product with no such quantity counts 1. Gives the quantity.
 */
export function takeOff( file: File, item: EntityInstance, products: EntityInstance[], name: string ): Quantity {

	assignControl( file, item, products );
	const all = controlled( item ).filter( ( object ) => object.isA( 'IfcProduct' ) );
	const found = all.map( ( product ) => productQuantity( product, name ) );
	const kind = found.find( Boolean )?.kind ?? 'count';
	const quantity = { kind, value: found.reduce( ( sum, value ) => sum + ( value?.kind === kind ? value.value : 1 ), 0 ) };
	item.CostQuantities = [ addQuantity( file, quantity, name ) ];
	return quantity;

}

/** The root items of a cost schedule. */
export const rootItems = ( schedule: EntityInstance ) => controlled( schedule ).filter( ( item ) => item.isA( 'IfcCostItem' ) );

const nestedItems = ( item: EntityInstance ) => children( item ).filter( ( child ) => child.isA( 'IfcCostItem' ) );

const valuesOf = ( item: EntityInstance ): CostValue[] => ( item.CostValues ?? [] ).map( ( value: EntityInstance ) => ( { value: numberOf( value.AppliedValue ), ...( value.Category ? { category: text( value.Category ) } : {} ) } ) );

/** The sum of the quantities of an item, or null when it has none. */
export function itemQuantity( item: EntityInstance ): Quantity | null {

	const list = ( item.CostQuantities ?? [] ).map( readQuantity ).filter( Boolean ) as Quantity[];
	return list.length ? { kind: list[ 0 ]!.kind, value: list.reduce( ( sum, quantity ) => sum + quantity.value, 0 ) } : null;

}

/** The total of an item: quantity (1 when none) × the sum of its values; with no value, the sum of its children. */
export function itemTotal( item: EntityInstance ): number {

	const values = valuesOf( item );
	if ( ! values.length ) return nestedItems( item ).reduce( ( sum, child ) => sum + itemTotal( child ), 0 );
	return ( itemQuantity( item )?.value ?? 1 ) * values.reduce( ( sum, value ) => sum + value.value, 0 );

}

/** One item as plain data. */
export function costRow( item: EntityInstance ): CostRow {

	const values = valuesOf( item );
	const objects = controlled( item );
	let depth = 0;
	for ( let parent = parentOf( item ); parent?.isA( 'IfcCostItem' ); parent = parentOf( parent ) ) depth ++;
	return {
		id: item.GlobalId,
		name: text( item.Name ),
		identification: text( item.Identification ),
		parent: parentOf( item )?.isA( 'IfcCostItem' ) ? parentOf( item )!.GlobalId : null,
		depth,
		quantity: itemQuantity( item ),
		values,
		rate: values.reduce( ( sum, value ) => sum + value.value, 0 ),
		total: itemTotal( item ),
		products: objects.filter( ( object ) => object.isA( 'IfcProduct' ) ).map( ( object ) => object.GlobalId ),
		tasks: objects.filter( ( object ) => object.isA( 'IfcTask' ) ).map( ( object ) => object.GlobalId ),
	};

}

/** Each item of a cost schedule, depth first. */
export function costItemsOf( schedule: EntityInstance ): EntityInstance[] {

	const found: EntityInstance[] = [];
	const walk = ( item: EntityInstance ) => {

		found.push( item );
		nestedItems( item ).forEach( walk );

	};

	rootItems( schedule ).forEach( walk );
	return found;

}

/** The items of a cost schedule as plain data, depth first. */
export const costRows = ( schedule: EntityInstance ) => costItemsOf( schedule ).map( costRow );

/** The total of a cost schedule: the sum of its root items. */
export const scheduleTotal = ( schedule: EntityInstance ) => rootItems( schedule ).reduce( ( sum, item ) => sum + itemTotal( item ), 0 );

/** The items that price a product, as plain data. */
export const productCosts = ( product: EntityInstance ) => controlsOf( product ).filter( ( control ) => control.isA( 'IfcCostItem' ) ).map( costRow );

// Each item of the schedule that controls tasks, with its total and those tasks.
function budgetLines( schedule: EntityInstance ): { total: number; tasks: TaskRow[] }[] {

	return costItemsOf( schedule )
		.map( ( item ) => ( { total: itemTotal( item ), tasks: controlled( item ).filter( ( object ) => object.isA( 'IfcTask' ) ).map( taskRow ) } ) )
		.filter( ( line ) => line.tasks.length );

}

/**
 * The planned cost by month: the total of each item that controls tasks,
 * shared among its tasks by work days, spread evenly on those days.
 */
export function cashFlow( schedule: EntityInstance, calendar: Calendar = WEEKDAYS ): CashFlowRow[] {

	const months = new Map<string, number>();
	for ( const { total, tasks } of budgetLines( schedule ) ) {

		const dated = tasks.filter( ( task ) => task.start && task.finish );
		const days = dated.map( ( task ) => Math.max( 1, workdaysBetween( calendar, task.start!, task.finish! ) ) );
		const all = days.reduce( ( sum, count ) => sum + count, 0 );
		const perDay = total / all;
		for ( const task of dated ) {

			let worked = 0;
			for ( let day = task.start!; day <= task.finish!; day = addDays( day, 1 ) ) {

				if ( ! workdaysBetween( calendar, day, day ) ) continue;
				months.set( day.slice( 0, 7 ), ( months.get( day.slice( 0, 7 ) ) ?? 0 ) + perDay );
				worked ++;

			}

			// a task with no work day in its dates pays on its start
			if ( ! worked ) months.set( task.start!.slice( 0, 7 ), ( months.get( task.start!.slice( 0, 7 ) ) ?? 0 ) + perDay );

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
			const done = task.actualFinish && task.actualFinish <= on ? 1 : task.completion ?? 0;
			earned += share * done;

		}

	}

	return { planned, earned, spi: planned ? earned / planned : 1, budget };

}
