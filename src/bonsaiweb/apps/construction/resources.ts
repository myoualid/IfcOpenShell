// This file was generated with the assistance of an AI coding tool.
//
// Resources: crews, labour, equipment, materials and products as
// IfcConstructionResource, nested in a tree. A task uses resources; a
// resource has a base quantity, rates (BaseCosts) and planned work (Usage).
// `resourceCost` prices a resource from them.

import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import { addQuantity, addRoot, assignProcess, assignResource, children, durationDays, durationHours, money, nest, numberOf, parentOf, processesOf, processInputs, readQuantity, resourceObjects, text } from './ifc.js';
import type { Quantity } from './ifc.js';

/** The classes of IfcConstructionResource. */
export type ResourceClass = 'IfcCrewResource' | 'IfcLaborResource' | 'IfcConstructionEquipmentResource' | 'IfcConstructionMaterialResource' | 'IfcConstructionProductResource' | 'IfcSubContractResource';

/** What a rate is per: a time, or a unit of the base quantity. */
export type RateBasis = 'hour' | 'day' | 'week' | 'unit';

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

const HOURS: Record<Exclude<RateBasis, 'unit'>, number> = { hour: 1, day: 8, week: 40 };
const SECONDS: Record<Exclude<RateBasis, 'unit'>, number> = { hour: 3600, day: 28_800, week: 144_000 };

/** A resource: a root one, or one nested in `parent`. */
export function addResource( file: File, { ifcClass = 'IfcLaborResource', name, identification = '', parent }: { ifcClass?: ResourceClass; name: string; identification?: string; parent?: EntityInstance } ): EntityInstance {

	const resource = addRoot( file, ifcClass, { Name: name, Identification: identification || null, PredefinedType: 'NOTDEFINED' } );
	if ( parent ) nest( file, parent, resource );
	return resource;

}

/** Sets the base quantity of a resource: a count of workers, a volume of concrete… */
export function setResourceQuantity( file: File, resource: EntityInstance, quantity: Quantity ): void {

	resource.BaseQuantity = addQuantity( file, quantity );

}

// The IfcConversionBasedUnit of an hour, a day or a week of work: one per file.
function timeUnit( file: File, per: Exclude<RateBasis, 'unit'> ): EntityInstance {

	const found = file.byType( 'IfcConversionBasedUnit' ).find( ( unit ) => unit.UnitType === 'TIMEUNIT' && unit.Name === per );
	if ( found ) return found;
	const second = file.byType( 'IfcSIUnit' ).find( ( unit ) => unit.UnitType === 'TIMEUNIT' ) ?? file.create( 'IfcSIUnit', { UnitType: 'TIMEUNIT', Name: 'SECOND' } );
	return file.create( 'IfcConversionBasedUnit', {
		Dimensions: file.create( 'IfcDimensionalExponents', [ 0, 0, 1, 0, 0, 0, 0 ] ),
		UnitType: 'TIMEUNIT',
		Name: per,
		ConversionFactor: file.create( 'IfcMeasureWithUnit', { ValueComponent: file.create( 'IfcTimeMeasure', [ SECONDS[ per ] ] ), UnitComponent: second } ),
	} );

}

/**
 * Sets the rates of a resource (its BaseCosts): per hour, day or week of
 * work, or per unit of its base quantity.
 */
export function setRates( file: File, resource: EntityInstance, rates: Rate[] ): void {

	resource.BaseCosts = rates.map( ( { value, per, category } ) => file.create( 'IfcCostValue', {
		AppliedValue: money( file, value ),
		Category: category ?? null,
		UnitBasis: per === 'unit' ? null : file.create( 'IfcMeasureWithUnit', { ValueComponent: file.create( 'IfcCountMeasure', [ 1 ] ), UnitComponent: timeUnit( file, per ) } ),
	} ) );

}

/** The rates of a resource. */
export function ratesOf( resource: EntityInstance ): Rate[] {

	return ( resource.BaseCosts ?? [] ).map( ( value: EntityInstance ) => {

		const unit = value.UnitBasis?.UnitComponent;
		const per = ( unit?.isA( 'IfcConversionBasedUnit' ) && unit.Name in HOURS ? unit.Name : 'unit' ) as RateBasis;
		return { value: numberOf( value.AppliedValue ), per, ...( value.Category ? { category: text( value.Category ) } : {} ) };

	} );

}

/** Sets the planned work of a resource, in hours (its Usage). */
export function setWork( file: File, resource: EntityInstance, hours: number ): void {

	if ( ! resource.Usage ) resource.Usage = file.create( 'IfcResourceTime', {} );
	resource.Usage.ScheduleWork = `PT${ hours }H`;

}

/** A task uses these resources. */
export const assignToTask = ( file: File, task: EntityInstance, resources: EntityInstance[] ) => assignProcess( file, task, resources );

/** The resource is these objects: a crane resource and the modelled crane. */
export const assignObjects = ( file: File, resource: EntityInstance, objects: EntityInstance[] ) => assignResource( file, resource, objects );

/** The resources a task uses. */
export const taskResources = ( task: EntityInstance ) => processInputs( task ).filter( ( item ) => item.isA( 'IfcResource' ) );

/**
 * The hours of work of a resource: its Usage when set, else the work days of
 * the tasks that use it, 8 hours a day, times its count when it has one.
 */
export function workHours( resource: EntityInstance ): number {

	const planned = resource.Usage?.ScheduleWork;
	if ( planned ) return durationHours( planned );
	const quantity = readQuantity( resource.BaseQuantity );
	const count = quantity?.kind === 'count' ? quantity.value : 1;
	return processesOf( resource ).reduce( ( sum, task ) => sum + durationDays( task.TaskTime?.ScheduleDuration ) * 8, 0 ) * count;

}

/**
 * The cost of a resource: each time rate times its hours of work, each unit
 * rate times its base quantity, plus the cost of its nested resources.
 */
export function resourceCost( resource: EntityInstance ): number {

	const quantity = readQuantity( resource.BaseQuantity )?.value ?? 0;
	let cost = 0;
	for ( const { value, per } of ratesOf( resource ) ) cost += per === 'unit' ? value * quantity : value * workHours( resource ) / HOURS[ per ];
	return cost + children( resource ).filter( ( item ) => item.isA( 'IfcResource' ) ).reduce( ( sum, child ) => sum + resourceCost( child ), 0 );

}

/** The resources of a file as plain data, each tree depth first, the trees in the order they were made. */
export function resourceRows( file: File ): ResourceRow[] {

	const rows: ResourceRow[] = [];
	const walk = ( resource: EntityInstance, depth: number ) => {

		rows.push( {
			id: resource.GlobalId,
			ifcClass: resource.isA(),
			name: text( resource.Name ),
			identification: text( resource.Identification ),
			parent: parentOf( resource )?.GlobalId ?? null,
			depth,
			quantity: readQuantity( resource.BaseQuantity ),
			rates: ratesOf( resource ),
			hours: resource.Usage?.ScheduleWork ? durationHours( resource.Usage.ScheduleWork ) : null,
			tasks: processesOf( resource ).map( ( task ) => task.GlobalId ),
			objects: resourceObjects( resource ).map( ( object ) => object.GlobalId ),
			cost: resourceCost( resource ),
		} );
		children( resource ).filter( ( item ) => item.isA( 'IfcResource' ) ).forEach( ( child ) => walk( child, depth + 1 ) );

	};

	file.byType( 'IfcConstructionResource' )
		.filter( ( resource ) => ! parentOf( resource )?.isA( 'IfcResource' ) )
		.sort( ( a, b ) => a.id() - b.id() )
		.forEach( ( root ) => walk( root, 0 ) );
	return rows;

}
