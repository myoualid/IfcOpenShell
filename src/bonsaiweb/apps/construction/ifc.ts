// This file was generated with the assistance of an AI coding tool.
//
// What resources, planning and costing share: new rooted entities, the
// assignment and nest relations, quantities, values and durations.

import * as ifcopenshell from '@aeco-dev/ifcopenshell';
import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';

/** A day as 'YYYY-MM-DD'. */
export type Day = string;

/** The kind of a quantity, and the IfcPhysicalSimpleQuantity class that holds it. */
export type QuantityKind = 'count' | 'length' | 'area' | 'volume' | 'weight' | 'time';

const QUANTITY: Record<QuantityKind, [ string, string ]> = {
	count: [ 'IfcQuantityCount', 'CountValue' ],
	length: [ 'IfcQuantityLength', 'LengthValue' ],
	area: [ 'IfcQuantityArea', 'AreaValue' ],
	volume: [ 'IfcQuantityVolume', 'VolumeValue' ],
	weight: [ 'IfcQuantityWeight', 'WeightValue' ],
	time: [ 'IfcQuantityTime', 'TimeValue' ],
};

/** A value and its kind. */
export interface Quantity {
	kind: QuantityKind;
	value: number;
}

/** A new entity with a new GlobalId. */
export function addRoot( file: File, ifcClass: string, attributes: Record<string, unknown> = {} ): EntityInstance {

	return file.create( ifcClass, { GlobalId: ifcopenshell.guid.new(), ...attributes } as never );

}

/** The text of an attribute value, or ''. */
export const text = ( value: unknown ): string => ( value == null ? '' : String( value ) );

/** A number, or the wrapped number of a typed value such as IfcMonetaryMeasure; else 0. */
export function numberOf( value: unknown ): number {

	if ( typeof value === 'number' ) return value;
	const entity = value as EntityInstance | null;
	if ( entity && typeof entity.isA === 'function' ) {

		if ( entity.isA( 'IfcMeasureWithUnit' ) ) return numberOf( entity.ValueComponent );
		if ( entity.attributes().includes( 'wrappedValue' ) ) return numberOf( entity.wrappedValue );

	}

	return 0;

}

/**
 * Adds `objects` to the assignment of `relating`: an IfcRelAssignsTo<x>
 * whose relating attribute is `relating`. `inverse` is the inverse
 * attribute of `relating` that lists those relations.
 */
function assign( file: File, relClass: string, relatingName: string, inverse: string, relating: EntityInstance, objects: EntityInstance[] ): void {

	const rel = relating.inverse( inverse ).find( ( item: EntityInstance ) => item.isA( relClass ) );
	if ( rel ) {

		const present = new Set( rel.RelatedObjects.map( ( item: EntityInstance ) => item.id() ) );
		rel.RelatedObjects = [ ...rel.RelatedObjects, ...objects.filter( ( item ) => ! present.has( item.id() ) ) ];
		return;

	}

	addRoot( file, relClass, { [ relatingName ]: relating, RelatedObjects: objects } );

}

/** The objects assigned to `relating` by its relations of `inverse`. */
function assigned( relating: EntityInstance, inverse: string, relClass: string ): EntityInstance[] {

	return relating.inverse( inverse ).filter( ( rel: EntityInstance ) => rel.isA( relClass ) ).flatMap( ( rel: EntityInstance ) => rel.RelatedObjects );

}

/** The relating entities of the assignments of `object`, of one class. */
function assignedTo( object: EntityInstance, relClass: string, relatingName: string ): EntityInstance[] {

	return ( object.HasAssignments ?? [] ).filter( ( rel: EntityInstance ) => rel.isA( relClass ) ).map( ( rel: EntityInstance ) => rel.get( relatingName ) as EntityInstance );

}

/** A control (work schedule, cost schedule, cost item, calendar) controls the objects. */
export const assignControl = ( file: File, control: EntityInstance, objects: EntityInstance[] ) => assign( file, 'IfcRelAssignsToControl', 'RelatingControl', 'Controls', control, objects );

/** What a control controls. */
export const controlled = ( control: EntityInstance ) => assigned( control, 'Controls', 'IfcRelAssignsToControl' );

/** The controls of an object. */
export const controlsOf = ( object: EntityInstance ) => assignedTo( object, 'IfcRelAssignsToControl', 'RelatingControl' );

/** A task uses the resources (or other inputs). */
export const assignProcess = ( file: File, task: EntityInstance, objects: EntityInstance[] ) => assign( file, 'IfcRelAssignsToProcess', 'RelatingProcess', 'OperatesOn', task, objects );

/** The inputs of a task. */
export const processInputs = ( task: EntityInstance ) => assigned( task, 'OperatesOn', 'IfcRelAssignsToProcess' );

/** The tasks that use an object. */
export const processesOf = ( object: EntityInstance ) => assignedTo( object, 'IfcRelAssignsToProcess', 'RelatingProcess' );

/** A product is the output of the tasks. */
export const assignProduct = ( file: File, product: EntityInstance, tasks: EntityInstance[] ) => assign( file, 'IfcRelAssignsToProduct', 'RelatingProduct', 'ReferencedBy', product, tasks );

/** The products a task makes. */
export const productsOf = ( task: EntityInstance ) => assignedTo( task, 'IfcRelAssignsToProduct', 'RelatingProduct' );

/** The tasks that make a product. */
export const tasksOfProduct = ( product: EntityInstance ) => assigned( product, 'ReferencedBy', 'IfcRelAssignsToProduct' ).filter( ( item ) => item.isA( 'IfcTask' ) );

/** A resource is used by the objects (a crane resource and the crane). */
export const assignResource = ( file: File, resource: EntityInstance, objects: EntityInstance[] ) => assign( file, 'IfcRelAssignsToResource', 'RelatingResource', 'ResourceOf', resource, objects );

/** The objects a resource is used by. */
export const resourceObjects = ( resource: EntityInstance ) => assigned( resource, 'ResourceOf', 'IfcRelAssignsToResource' );

/** Nests `child` in `parent` (a task in a task, an item in an item). */
export function nest( file: File, parent: EntityInstance, child: EntityInstance ): void {

	const rel = parent.IsNestedBy?.[ 0 ];
	if ( rel ) rel.RelatedObjects = [ ...rel.RelatedObjects, child ];
	else addRoot( file, 'IfcRelNests', { RelatingObject: parent, RelatedObjects: [ child ] } );

}

/** The nested children of an entity, in order. */
export const children = ( parent: EntityInstance ): EntityInstance[] => ( parent.IsNestedBy ?? [] ).flatMap( ( rel: EntityInstance ) => rel.RelatedObjects );

/** The parent an entity is nested in, or null. */
export const parentOf = ( child: EntityInstance ): EntityInstance | null => child.Nests?.[ 0 ]?.RelatingObject ?? null;

/** An IfcPhysicalSimpleQuantity of this kind and value. */
export function addQuantity( file: File, { kind, value }: Quantity, name: string = kind ): EntityInstance {

	const [ ifcClass, attribute ] = QUANTITY[ kind ];
	return file.create( ifcClass, { Name: name, [ attribute ]: value } );

}

/** The kind and value of an IfcPhysicalSimpleQuantity, or null. */
export function readQuantity( quantity: EntityInstance | null | undefined ): Quantity | null {

	if ( ! quantity ) return null;
	for ( const [ kind, [ ifcClass, attribute ]] of Object.entries( QUANTITY ) ) {

		if ( quantity.isA( ifcClass ) ) return { kind: kind as QuantityKind, value: numberOf( quantity.get( attribute ) ) };

	}

	return null;

}

/**
 * The quantity named `name` of a product, from its element quantity sets
 * (Qto_WallBaseQuantities.NetVolume is 'NetVolume'), or null.
 */
export function productQuantity( product: EntityInstance, name: string ): Quantity | null {

	for ( const rel of product.IsDefinedBy ?? [] ) {

		const set = rel.isA( 'IfcRelDefinesByProperties' ) ? rel.RelatingPropertyDefinition : null;
		if ( ! set?.isA( 'IfcElementQuantity' ) ) continue;
		const found = readQuantity( set.Quantities.find( ( quantity: EntityInstance ) => quantity.Name === name ) );
		if ( found ) return found;

	}

	return null;

}

/** An IfcMonetaryMeasure. */
export const money = ( file: File, value: number ) => file.create( 'IfcMonetaryMeasure', [ value ] );

/** Work days of an IfcDuration: 'P5D' is 5, 'PT4H' is 0.5 (8 hours a day), 'P1W' is 5. */
export function durationDays( value: unknown ): number {

	const match = /^P(?:([\d.]+)W)?(?:([\d.]+)D)?(?:T(?:([\d.]+)H)?(?:([\d.]+)M)?)?$/.exec( text( value ) );
	if ( ! match ) return 0;
	const [ , weeks = 0, days = 0, hours = 0, minutes = 0 ] = match.map( ( part ) => Number( part ?? 0 ) );
	return weeks * 5 + days + hours / 8 + minutes / 480;

}

/** An IfcDuration of whole work days: 5 is 'P5D'. */
export const dayDuration = ( days: number ) => `P${ days }D`;

/** Hours of an IfcDuration: 'PT6H' is 6, 'P2D' is 16. */
export const durationHours = ( value: unknown ) => durationDays( value ) * 8;
