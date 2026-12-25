// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import * as unitApi from '../../api/unit/index.js';
import { calculateAppliedValue } from '../../util/cost.js';
import { parseDuration } from '../../util/date.js';
import { getNestedResources } from '../../util/resource.js';
import { getWorkDayDuration } from '../../util/sequence.js';
import { asText } from '../shared/values.js';
import { workDays } from '../schedule/tasks.js';
import { type Quantity, getQuantity } from '../shared/quantity.js';

/** What a rate is per: an hour or a day of work, or a unit of the base quantity. */
export type RateBasis = 'hour' | 'day' | 'unit';

/** A rate of a resource. */
export interface Rate {
	value: number;
	per: RateBasis;
	/** Labour, Material, Plant… */
	category?: string;
}

/** A resource as plain data. */
export interface ResourceRow {
	id: string;
	ifcClass: string;
	name: string;
	identification: string;
	parent: string | null;
	depth: number;
	quantity: Quantity | null;
	rates: Rate[];
	/** planned work in hours, from Usage */
	hours: number | null;
	/** the GlobalIds of the tasks that use it */
	tasks: string[];
	/** the GlobalIds of the objects it is (a crane resource and the crane) */
	objects: string[];
	cost: number;
}

const HOURS = { hour: 1, day: 8 };

// an hour in microseconds, as util/date counts time
const HOUR = 3_600_000_000;

/**
 * The IfcConversionBasedUnit of an hour or a day: the one of the file, else
 * a new one. Use it as the UnitBasis of a rate per hour or per day.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { timeUnit } from 'ifcopenshell/toolkit/resource';
 * import * as costApi from 'ifcopenshell/api/cost';
 * import * as resourceApi from 'ifcopenshell/api/resource';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const crane = resourceApi.addResource( ifc, { ifcClass: 'IfcConstructionEquipmentResource', name: 'Tower crane' } );
 * const rate = costApi.addCostValue( ifc, crane );
 * costApi.editCostValue( ifc, rate, { AppliedValue: 650, Category: 'Plant', UnitBasis: { ValueComponent: 1, UnitComponent: timeUnit( ifc, 'day' ) } } );
 * ```
 */
export const timeUnit = ( file: File, per: 'hour' | 'day' ): EntityInstance => file.byType( 'IfcConversionBasedUnit' ).find( ( unit ) => unit.Name === per ) ?? unitApi.addConversionBasedUnit( file, { name: per } );

// The rates of a resource.
function ratesOf( resource: EntityInstance ): Rate[] {

	return ( resource.BaseCosts ?? [] ).map( ( value: EntityInstance ) => {

		const name = value.UnitBasis?.UnitComponent?.Name;
		const per: RateBasis = name in HOURS ? name : 'unit';
		return { value: calculateAppliedValue( resource, value ), per, ...( value.Category ? { category: asText( value.Category ) } : {} ) };

	} );

}

// The tasks that use a resource. util/resource get_task_assignments gives only the first.
const tasksOf = ( resource: EntityInstance ): EntityInstance[] => ( resource.HasAssignments ?? [] )
	.filter( ( rel: EntityInstance ) => rel.isA( 'IfcRelAssignsToProcess' ) )
	.map( ( rel: EntityInstance ) => rel.RelatingProcess );

// The planned work of a resource in hours, from its Usage, or null.
const plannedHours = ( resource: EntityInstance ): number | null => ( resource.Usage?.ScheduleWork ? ( parseDuration( resource.Usage.ScheduleWork ) ?? 0 ) / HOUR : null );

// The hours of work of a resource: its Usage when set, else the work days of
// the tasks that use it, by the length of their work day.
function workHours( resource: EntityInstance ): number {

	return plannedHours( resource ) ?? tasksOf( resource ).reduce( ( sum, task ) => {

		const workDay = getWorkDayDuration( task );
		return sum + workDays( task.TaskTime?.ScheduleDuration, workDay ) * workDay / HOUR;

	}, 0 );

}

/**
 * The cost of a resource: each time rate times its hours of work (its Usage,
 * else the work days of its tasks), each unit rate times its base
 * quantity, plus the cost of its nested resources.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { resourceCost } from 'ifcopenshell/toolkit/resource';
 *
 * const ifc = open( await readFile( 'plan.ifc' ) );
 * const crew = ifc.byType( 'IfcCrewResource' )[ 0 ];
 * if ( crew ) console.log( resourceCost( crew ) );
 * ```
 */
export function resourceCost( resource: EntityInstance ): number {

	const quantity = getQuantity( resource.BaseQuantity )?.value ?? 0;
	let cost = 0;
	for ( const { value, per } of ratesOf( resource ) ) cost += per === 'unit' ? value * quantity : value * workHours( resource ) / HOURS[ per ];
	return cost + getNestedResources( resource ).reduce( ( sum, child ) => sum + resourceCost( child ), 0 );

}

/**
 * The resources of a file as plain data, each tree depth first, the trees in
 * the order they were made: quantity, rates, hours, tasks, objects and cost.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { listResources } from 'ifcopenshell/toolkit/resource';
 *
 * const ifc = open( await readFile( 'plan.ifc' ) );
 * for ( const row of listResources( ifc ) ) console.log( '  '.repeat( row.depth ), row.name, row.hours, row.cost );
 * ```
 */
export function listResources( file: File ): ResourceRow[] {

	const rows: ResourceRow[] = [];
	const walk = ( resource: EntityInstance, parent: EntityInstance | null, depth: number ) => {

		rows.push( {
			id: resource.GlobalId,
			ifcClass: resource.isA(),
			name: asText( resource.Name ),
			identification: asText( resource.Identification ),
			parent: parent?.GlobalId ?? null,
			depth,
			quantity: getQuantity( resource.BaseQuantity ),
			rates: ratesOf( resource ),
			hours: plannedHours( resource ),
			tasks: tasksOf( resource ).map( ( task ) => task.GlobalId ),
			objects: ( resource.ResourceOf ?? [] ).flatMap( ( rel: EntityInstance ) => rel.RelatedObjects ).map( ( object: EntityInstance ) => object.GlobalId ),
			cost: resourceCost( resource ),
		} );
		getNestedResources( resource ).forEach( ( child ) => walk( child, resource, depth + 1 ) );

	};

	file.byType( 'IfcConstructionResource' )
		.filter( ( resource ) => ! ( resource.Nests ?? [] ).some( ( rel: EntityInstance ) => rel.RelatingObject.isA( 'IfcResource' ) ) )
		.sort( ( a, b ) => a.id() - b.id() )
		.forEach( ( root ) => walk( root, null, 0 ) );
	return rows;

}
