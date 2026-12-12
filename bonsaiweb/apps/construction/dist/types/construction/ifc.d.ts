import type { EntityInstance } from '@aeco-dev/ifcopenshell';
/** A day as 'YYYY-MM-DD'. */
export type Day = string;
/**
 * A quantity: an IfcPhysicalSimpleQuantity class (IfcQuantityVolume,
 * IfcQuantityCount…) and its value.
 */
export interface Quantity {
    ifcClass: string;
    value: number;
}
/** The text of an attribute value, or ''. */
export declare const text: (value: unknown) => string;
/** The class and value of an IfcPhysicalSimpleQuantity, or null. */
export declare function readQuantity(quantity: EntityInstance | null | undefined): Quantity | null;
/** Sets the value of an IfcPhysicalSimpleQuantity: the attributes to give to an api edit function. */
export declare const quantityValue: (quantity: EntityInstance, value: number) => {
    [x: string]: number;
};
/** Work days of an IfcDuration: 'P5D' is 5, 'PT4H' is 0.5 (8 hours a day), 'P1W' is 5. */
export declare function durationDays(value: unknown): number;
/** An IfcDuration of whole work days: 5 is 'P5D'. */
export declare const dayDuration: (days: number) => string;
