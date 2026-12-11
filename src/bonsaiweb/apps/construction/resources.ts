// This file was generated with the assistance of an AI coding tool.
//
// Resources: crews, labour, equipment, materials and products as
// IfcConstructionResource trees, made with ifcopenshell/api/resource. A
// task uses resources (api/sequence assign_process); a resource has a base
// quantity, rates (BaseCosts, api/cost add_cost_value) and planned work
// (Usage).
//
// api/resource calculate_resource_work and calculate_resource_usage, and
// edit_resource_time, are not transpiled in the JS port (they need date
// maths), so the work is written as text and `resourceCost` is here.

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { addCostValue, editCostValue } from '@aeco-dev/ifcopenshell/api/cost';
import { addResource as apiAddResource, addResourceQuantity, addResourceTime, assignResource, editResource, editResourceQuantity } from '@aeco-dev/ifcopenshell/api/resource';
import { assignProcess } from '@aeco-dev/ifcopenshell/api/sequence';
import { addConversionBasedUnit } from '@aeco-dev/ifcopenshell/api/unit';
import { calculateAppliedValue } from '@aeco-dev/ifcopenshell/util/cost';
import { getNestedResources } from '@aeco-dev/ifcopenshell/util/resource';
import { getTaskResources } from '@aeco-dev/ifcopenshell/util/sequence';
import { QUANTITY, durationDays, readQuantity, text } from './ifc.js';
import type { Quantity } from './ifc.js';

/** The classes of IfcConstructionResource. */
export type ResourceClass = 'IfcCrewResource' | 'IfcLaborResource' | 'IfcConstructionEquipmentResource' | 'IfcConstructionMaterialResource' | 'IfcConstructionProductResource' | 'IfcSubContractResource';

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

/**
 * A resource: a root one, or one nested in `parent`. A root resource is
 * declared in the IfcProject, so the file needs one.
 */
export function addResource( file: File, { ifcClass = 'IfcLaborResource', name, identification, parent }: { ifcClass?: ResourceClass; name: string; identification?: string; parent?: EntityInstance } ): EntityInstance {

	const resource = apiAddResource( file, { ifcClass, name, parentResource: parent ?? null } );
	if ( identification ) editResource( file, resource, { Identification: identification } );
	return resource;

}

/**
 * Sets the base quantity of a resource. api/resource allows a time for
 * labour, crews, equipment and subcontracts, a volume, area, length or
 * weight for materials, and a count for products.
 */
export function setResourceQuantity( file: File, resource: EntityInstance, { kind, value }: Quantity ): void {

	const [ ifcClass, attribute ] = QUANTITY[ kind ];
	editResourceQuantity( file, addResourceQuantity( file, resource, { ifcClass } ), { [ attribute ]: value } );

}

// The IfcConversionBasedUnit of an hour or a day: one per file.
const timeUnit = ( file: File, per: 'hour' | 'day' ) => file.byType( 'IfcConversionBasedUnit' ).find( ( unit ) => unit.Name === per ) ?? addConversionBasedUnit( file, { name: per } );

/**
 * Sets the rates of a resource (its BaseCosts): per hour or day of work,
 * or per unit of its base quantity.
 */
export function setRates( file: File, resource: EntityInstance, rates: Rate[] ): void {

	resource.BaseCosts = null;
	for ( const { value, per, category } of rates ) {

		const cost = addCostValue( file, resource );
		editCostValue( file, cost, {
			AppliedValue: value,
			Category: category ?? null,
			UnitBasis: per === 'unit' ? null : { ValueComponent: 1, UnitComponent: timeUnit( file, per ) },
		} );

	}

}

/** The rates of a resource. */
export function ratesOf( resource: EntityInstance ): Rate[] {

	return ( resource.BaseCosts ?? [] ).map( ( value: EntityInstance ) => {

		const name = value.UnitBasis?.UnitComponent?.Name;
		const per: RateBasis = name in HOURS ? name : 'unit';
		return { value: calculateAppliedValue( resource, value ), per, ...( value.Category ? { category: text( value.Category ) } : {} ) };

	} );

}

/** Sets the planned work of a resource, in hours (its Usage): 4 workers for 2 days is 64. */
export function setWork( file: File, resource: EntityInstance, hours: number ): void {

	const usage = resource.Usage ?? addResourceTime( file, resource );
	usage.ScheduleWork = `PT${ hours }H`;

}

/** A task uses these resources. */
export function assignToTask( file: File, task: EntityInstance, resources: EntityInstance[] ): void {

	for ( const resource of resources ) assignProcess( file, task, resource );

}

/** The resource is these objects: a crane resource and the modelled crane. */
export function assignObjects( file: File, resource: EntityInstance, objects: EntityInstance[] ): void {

	for ( const object of objects ) assignResource( file, resource, object );

}

/** The resources a task uses. */
export const taskResources = ( task: EntityInstance ): EntityInstance[] => [ ...getTaskResources( task ) ];

// The tasks that use a resource. util/resource get_task_assignments gives only the first.
const tasksOf = ( resource: EntityInstance ): EntityInstance[] => ( resource.HasAssignments ?? [] )
	.filter( ( rel: EntityInstance ) => rel.isA( 'IfcRelAssignsToProcess' ) )
	.map( ( rel: EntityInstance ) => rel.RelatingProcess );

/**
 * The hours of work of a resource: its Usage when set, else the work days of
 * the tasks that use it, 8 hours a day.
 */
export function workHours( resource: EntityInstance ): number {

	const planned = resource.Usage?.ScheduleWork;
	if ( planned ) return durationDays( planned ) * 8;
	return tasksOf( resource ).reduce( ( sum, task ) => sum + durationDays( task.TaskTime?.ScheduleDuration ) * 8, 0 );

}

/**
 * The cost of a resource: each time rate times its hours of work, each unit
 * rate times its base quantity, plus the cost of its nested resources.
 */
export function resourceCost( resource: EntityInstance ): number {

	const quantity = readQuantity( resource.BaseQuantity )?.value ?? 0;
	let cost = 0;
	for ( const { value, per } of ratesOf( resource ) ) cost += per === 'unit' ? value * quantity : value * workHours( resource ) / HOURS[ per ];
	return cost + getNestedResources( resource ).reduce( ( sum, child ) => sum + resourceCost( child ), 0 );

}

/** The resources of a file as plain data, each tree depth first, the trees in the order they were made. */
export function resourceRows( file: File ): ResourceRow[] {

	const rows: ResourceRow[] = [];
	const walk = ( resource: EntityInstance, parent: EntityInstance | null, depth: number ) => {

		rows.push( {
			id: resource.GlobalId,
			ifcClass: resource.isA(),
			name: text( resource.Name ),
			identification: text( resource.Identification ),
			parent: parent?.GlobalId ?? null,
			depth,
			quantity: readQuantity( resource.BaseQuantity ),
			rates: ratesOf( resource ),
			hours: resource.Usage?.ScheduleWork ? durationDays( resource.Usage.ScheduleWork ) * 8 : null,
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
