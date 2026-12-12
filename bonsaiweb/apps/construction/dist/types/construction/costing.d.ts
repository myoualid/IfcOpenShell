import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import type { Calendar } from './calendar.js';
import type { Day, Quantity } from './ifc.js';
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
export declare function addCostSchedule(file: File, { name, predefinedType, status }: {
    name: string;
    predefinedType?: string;
    status?: string;
}): EntityInstance;
/** A cost item: a root item of `schedule`, or an item nested in `parent`. */
export declare function addCostItem(file: File, { schedule, parent, name, identification }: {
    schedule?: EntityInstance;
    parent?: EntityInstance;
    name: string;
    identification?: string;
}): EntityInstance;
/** Adds a quantity to an item. */
export declare function addQuantity(file: File, item: EntityInstance, { ifcClass, value }: Quantity, name?: string): void;
/** Adds values to an item. */
export declare function addValues(file: File, item: EntityInstance, values: CostValue[]): void;
/**
 * Adds a value written as a formula, as in Bonsai: '120 + 45', or
 * 'SUM()' for the sum of the children (api/cost edit_cost_value_formula).
 */
export declare function addFormula(file: File, item: EntityInstance, formula: string): void;
/** The item controls these objects: the tasks it pays for, or other products. */
export declare const assignCostItem: (file: File, item: EntityInstance, objects: EntityInstance[]) => EntityInstance | null;
/**
 * Quantity take-off (api/cost assign_cost_item_quantity): the item controls
 * the products and takes the quantity `name` of each one ('NetVolume' of
 * Qto_WallBaseQuantities) as its own. Gives the total quantity.
 */
export declare function takeOff(file: File, item: EntityInstance, products: EntityInstance[], name: string): Quantity | null;
/** The root items of a cost schedule. */
export declare const rootItems: (schedule: EntityInstance) => EntityInstance[];
/** Each item of a cost schedule, depth first. */
export declare const costItemsOf: (schedule: EntityInstance) => EntityInstance[];
/** The total quantity of an item (util/cost get_total_quantity) and its class, or null when it has none. */
export declare function itemQuantity(item: EntityInstance): Quantity | null;
/** The total of an item: its total quantity (1 when none) × the sum of its applied values; with no value, the sum of its children. */
export declare function itemTotal(item: EntityInstance): number;
/** One item as plain data. */
export declare function costRow(item: EntityInstance): CostRow;
/** The items of a cost schedule as plain data, depth first. */
export declare const costRows: (schedule: EntityInstance) => CostRow[];
/** The total of a cost schedule: the sum of its root items. */
export declare const scheduleTotal: (schedule: EntityInstance) => number;
/** The items that price a product, as plain data. */
export declare const productCosts: (product: EntityInstance) => CostRow[];
/** The formula of a value, as Bonsai writes it (util/cost serialise_cost_value). */
export declare const formulaOf: (value: EntityInstance) => string;
/**
 * The planned cost by month: the total of each item that controls tasks,
 * shared among its tasks by work days, and spread evenly over those days.
 */
export declare function cashFlow(schedule: EntityInstance, calendar?: Calendar): CashFlowRow[];
/**
 * The earned value at a status date: what the plan has done and what was
 * done, each in budget. A task with no recorded completion has done
 * nothing, unless it has finished.
 */
export declare function earnedValue(schedule: EntityInstance, on: Day, calendar?: Calendar): EarnedValue;
