import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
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
/**
 * A resource: a root one, or one nested in `parent`. A root resource is
 * declared in the IfcProject, so the file needs one.
 */
export declare function addResource(file: File, { ifcClass, name, identification, parent }: {
    ifcClass?: ResourceClass;
    name: string;
    identification?: string;
    parent?: EntityInstance;
}): EntityInstance;
/**
 * Sets the base quantity of a resource. api/resource allows a time for
 * labour, crews, equipment and subcontracts, a volume, area, length or
 * weight for materials, and a count for products.
 */
export declare function setResourceQuantity(file: File, resource: EntityInstance, { ifcClass, value }: Quantity): void;
/**
 * Sets the rates of a resource (its BaseCosts): per hour or day of work,
 * or per unit of its base quantity.
 */
export declare function setRates(file: File, resource: EntityInstance, rates: Rate[]): void;
/** The rates of a resource. */
export declare function ratesOf(resource: EntityInstance): Rate[];
/** Sets the planned work of a resource, in hours (its Usage): 4 workers for 2 days is 64. */
export declare function setWork(file: File, resource: EntityInstance, hours: number): void;
/** A task uses these resources. */
export declare function assignToTask(file: File, task: EntityInstance, resources: EntityInstance[]): void;
/** The resource is these objects: a crane resource and the modelled crane. */
export declare function assignObjects(file: File, resource: EntityInstance, objects: EntityInstance[]): void;
/** The resources a task uses. */
export declare const taskResources: (task: EntityInstance) => EntityInstance[];
/**
 * The hours of work of a resource: its Usage when set, else the work days of
 * the tasks that use it, 8 hours a day.
 */
export declare function workHours(resource: EntityInstance): number;
/**
 * The cost of a resource: each time rate times its hours of work, each unit
 * rate times its base quantity, plus the cost of its nested resources.
 */
export declare function resourceCost(resource: EntityInstance): number;
/** The resources of a file as plain data, each tree depth first, the trees in the order they were made. */
export declare function resourceRows(file: File): ResourceRow[];
