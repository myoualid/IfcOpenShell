// This file was generated with the assistance of an AI coding tool.
//
// The types of the programme of an IFC model and of its review: the
// calendar, the tasks, the cost lines, the orders and the resources, the
// review data of one day (plain JSON) and the linked review model that the
// review page shows.

import type { EntityInstance } from '@aeco-dev/ifcopenshell';

/** A day as 'YYYY-MM-DD'. */
export type Day = string;

/** The progress the user entered, by task id: 0 to 1. A task that is not here has the value of the file. */
export type Progress = Record<string, number>;

/** The value of a property: single, or a list for an enumerated or list value. */
export type PropertyValue = string | number | boolean | PropertyValue[];

/** The property sets and quantity sets of an entity: set name to property name to value. */
export type PropertySets = Record<string, Record<string, PropertyValue | null>>;

/** The working days of the model (its IfcWorkCalendar, else Monday to Friday). */
export interface Calendar {
	/** the name of the IfcWorkCalendar, or 'Monday to Friday' */
	name: string;
	/** true when the day is a working day */
	isWorkday: ( day: Day ) => boolean;
	/** the day, or the first working day after it */
	nextWorkday: ( day: Day ) => Day;
	/** the day, or the last working day before it */
	prevWorkday: ( day: Day ) => Day;
	/** `n` working days on from `day` (back when negative) */
	add: ( day: Day, n: number ) => Day;
	/** working days from `a` (exclusive) to `b` (inclusive); negative when b < a; 0 when one is missing */
	between: ( a: Day | null, b: Day | null ) => number;
	/** working days of the span a..b, both included */
	span: ( a: Day, b: Day ) => number;
	/** the days of the exception times, sorted */
	holidays: Day[];
}

/** A logic link between two tasks (IfcRelSequence). */
export interface Link {
	/** id of the predecessor task */
	from: string;
	/** id of the successor task */
	to: string;
	/** IfcSequenceEnum, 'FINISH_START' when not given */
	type: string;
	/** the time lag in days (0 when not given or not a duration) */
	lag: number;
}

/** The cost of a task: its share of the cost lines that price it. */
export interface TaskCost {
	budget: number;
	committed: number;
	actual: number;
	forecast: number;
	variance: number;
	headroom: number;
}

/** A leaf IfcTask of the live work schedule, as read from the file. */
export interface ProgrammeTask {
	/** Identification, else GlobalId, else 'T<step id>'; '#<step id>' is added when it is not unique */
	id: string;
	/** the IfcTask */
	entity: EntityInstance;
	name: string;
	/** the crew of the task, its ObjectType, the part of its name after ' - ', or its PredefinedType */
	trade: string;
	/** Identification (else name) of the top task it sits under */
	block: string;
	blockName: string;
	/** the summary task under the block it sits in, else the block name */
	phase: string | null;
	workPackage: PropertyValue | null;
	storey: PropertyValue | null;
	quantity: PropertyValue | null;
	unit: PropertyValue | null;
	/** the number of gangs (work package property set) */
	gangs: PropertyValue | null;
	/** the size of a gang (work package property set) */
	gang: PropertyValue | null;
	start: Day;
	finish: Day;
	/** the dates of the baseline copy (IfcRelDefinesByObject), else the live dates */
	baselineStart: Day;
	baselineFinish: Day;
	/** IfcTaskTime.ActualStart and ActualFinish */
	actualStart: Day | null;
	actualFinish: Day | null;
	/** IfcTaskTime.Completion as 0 to 1 */
	recordedCompletion: number | null;
	/** IfcTaskTime.StatusTime */
	statusDate: Day | null;
	critical: boolean;
	/** total float in days */
	float: number | null;
	/** working days (0 for a milestone) */
	duration: number;
	milestone: boolean;
	package: PropertyValue | null;
	packageName: PropertyValue | null;
	/** the leaf cost lines that price the task */
	budgetLines: string[] | null;
	activityName: PropertyValue | null;
	/** the WBS line of the task */
	wbs: string | null;
	/** keys of the equipment it uses */
	equipment: string[];
	/** keys of the materials it uses */
	materials: string[];
	/** GlobalIds of the products it makes */
	products: string[];
	/** BudgetCost of the work package property set, when no cost line prices the task */
	budgetHint: number | null;
	/** recorded complete in the file */
	done: boolean;
	/** the progress in the file was entered by a person (DataOrigin MEASURED) */
	measured: boolean;
	/** the progress entered by a person in the file, else null */
	progress: number | null;
	/** the cost with the progress of the file */
	cost: TaskCost | null;
	/** the budget of the task */
	budget: number;
	/** ids of the predecessor tasks */
	before: string[];
	/** ids of the successor tasks */
	after: string[];
}

/** One line of an order: the amount it commits on a cost line, for a task. */
export interface OrderLine {
	wbs: string | null;
	amount: number;
	task: string | null;
}

/** An IfcProjectOrder, as the programme reads it. */
export interface ProgrammeOrder {
	id: string;
	/** WORK_ORDER, PURCHASE_ORDER, SUBCONTRACT, HIRE_ORDER, VARIATION… */
	type: PropertyValue;
	/** the actor of the order, else the supplier of its property sets, else '—' */
	supplier: PropertyValue;
	title: string;
	value: number;
	status: string | null;
	date: PropertyValue | null;
	/** the id of the order it varies (a nesting IfcProjectOrder) */
	varies: string | null;
	trade: string | null;
	asset: null;
	costCode: PropertyValue | null;
	lines: OrderLine[];
	source: null;
}

/** An order in the review. */
export interface Order extends ProgrammeOrder {
	/** 'order:<id>' */
	key: string;
}

/** The cost status of a line of the cost plan. */
export interface CostStatus {
	code: string;
	name: string;
	/** the one task the line prices, else null */
	task: string | null;
	/** the equipment the line hires, else null */
	asset: string | null;
	original: number;
	changes: number;
	budget: number;
	committed: number;
	actual: number;
	forecast: number;
	variance: number;
	headroom: number;
	/** a leaf: true when the forecast is over the budget; a summary: the number of its lines that are over */
	over: boolean | number;
	parent: string | null;
	children: string[];
	/** LOG_CostControl.LineType, or 'CONTINGENCY' for the contingency line */
	lineType: PropertyValue | null;
}

/** A row of the cost plan in the review. */
export interface CostRow extends CostStatus {
	/** 'cost:<code>' */
	key: string;
	/** the number of dots in the code */
	level: number;
	leaf: boolean;
}

/** The contingency line: what it had and what is left. */
export interface Contingency {
	code: string;
	original: number;
	remaining: number;
	drawn: number;
}

/** A material of a task: its share of the material quantity, needed by the start. */
export interface TaskMaterial {
	material: string;
	quantity: number;
	by: Day;
}

/** A task in the review of a day. */
export interface ReviewTask {
	/** 'task:<id>' */
	key: string;
	id: string;
	name: string;
	block: string;
	blockName: string;
	phase: string | null;
	workPackage: PropertyValue | null;
	storey: PropertyValue | null;
	trade: string;
	gangs: PropertyValue | null;
	gangSize: PropertyValue | null;
	quantity: PropertyValue | null;
	unit: PropertyValue | null;
	duration: number;
	start: Day;
	finish: Day;
	baselineStart: Day;
	baselineFinish: Day;
	/** the completion at the start of the day (0 to 1, 2 decimals), with the progress entered */
	completion: number;
	actualStart: Day | null;
	actualFinish: Day | null;
	critical: boolean;
	float: number | null;
	/** working days from the baseline finish to the finish */
	slip: number;
	/** the task is on site on the day */
	running: boolean;
	milestone: boolean;
	package: PropertyValue | null;
	packageName: PropertyValue | null;
	budgetLines: string[] | null;
	activityName: PropertyValue | null;
	/** the user entered a progress that is not in the file */
	edited: boolean;
	/** the progress in the file was entered by a person */
	measured: boolean;
	/** the completion from the dates alone */
	planned: number;
	/** the progress in the file (else from the dates at the status date) */
	savedProgress: number;
	wbs: string | null;
	cost: TaskCost | null;
	equipment: string[];
	materials: TaskMaterial[];
	before: string[];
	after: string[];
}

/** Budget, committed and actual. */
export interface CostSum {
	budget: number;
	committed: number;
	actual: number;
}

/** A crew (one trade) in the review. */
export interface Crew {
	/** 'crew:<trade>' */
	key: string;
	id: string;
	name: string;
	supplier: PropertyValue | null;
	/** the id of its subcontract (or its only order) */
	order: string | null;
	tasks: string[];
	gangSize: PropertyValue | null;
	/** gangs on site on the day */
	today: number;
	cost: CostSum;
	/** gangs on site in each week, averaged over the week */
	load: number[];
	unit: 'gangs';
}

/** A piece of equipment in the review. */
export interface Equipment {
	/** 'equip:<id>' */
	key: string;
	id: string;
	name: string;
	/** ObjectType or PredefinedType, else 'Equipment' */
	cls: string;
	mobilise: Day | null;
	demobilise: Day | null;
	install: null;
	dismantle: null;
	plannedMobilise: Day | null;
	plannedDemobilise: Day | null;
	serves: string[];
	tasks: string[];
	/** the cost line that hires it */
	hire: string | null;
	orders: string[];
	/** tasks on site on the day */
	today: number;
	cost: CostSum | null;
	/** tasks it serves in each week, averaged over the week */
	load: number[];
	unit: 'tasks';
	/** on site in each week */
	onSite: boolean[];
}

/** A material in the review. */
export interface Material {
	/** 'mat:<id>' */
	key: string;
	id: string;
	name: string;
	unit: string;
	supplier: null;
	tasks: string[];
	total: number;
	/** the quantity used on the day */
	today: number;
	/** the quantity used in each week */
	load: number[];
}

/** The cost plan in the review data. */
export interface ReviewCostData {
	root: string;
	/** the rows in tree order */
	rows: CostRow[];
	total: CostStatus | null;
	contingency: Contingency | null;
	transactions: unknown[];
	changes: unknown[];
	/** codes of the leaf lines over budget */
	over: string[];
}

/** The review of a day as plain JSON (schema 'cpr.review/1'). */
export interface ReviewData {
	schema: 'cpr.review/1';
	today: Day | null;
	/** the date the progress and cost of the file were reported to */
	statusDate: Day | null;
	start: Day | null;
	finish: Day | null;
	/** the Monday of each week from the start to the finish */
	weeks: Day[];
	tasks: ReviewTask[];
	crews: Crew[];
	equipment: Equipment[];
	materials: Material[];
	orders: Order[];
	cost: ReviewCostData | null;
}

/** The programme, cost plan, orders and resources of an IFC model. */
export interface Programme {
	/** LongName, else Name of the IfcProject, else 'Project' */
	name: string;
	/** the currency of the IfcMonetaryUnit, else 'GBP' */
	currency: string;
	calendar: Calendar;
	/** the name of the live work schedule */
	schedule: string | null;
	/** the name of the budget cost schedule */
	costSchedule: string | null;
	start: Day | null;
	finish: Day | null;
	baselineFinish: Day | null;
	/** the date the progress and cost of the file were reported to */
	statusDate: Day | null;
	/** the leaf tasks, by start and finish */
	tasks: ProgrammeTask[];
	links: Link[];
	orders: ProgrammeOrder[];
	/** the task of an id */
	task: ( id: string ) => ProgrammeTask | null;
	/** the cost status of a line, with the progress entered */
	status: ( code: string, progress?: Progress ) => CostStatus | null;
	/** the review data of a day, with the progress entered; the file does not change */
	review: ( day: Day | null, progress?: Progress ) => ReviewData;
	/** writes the progress entered into the file; returns the number of tasks written */
	writeProgress: ( progress: Progress ) => number;
	counts: { tasks: number, costLines: number, orders: number, crews: number, equipment: number, materials: number };
}

/** The cost plan as the review model holds it. */
export interface ReviewLedger {
	/** the code of the root line */
	project: string;
	nodes: Map<string, { parent: string | null, children: string[], task: string | null, asset: string | null, name: string }>;
	status: ( code: string ) => CostStatus | null;
	total: () => CostStatus | null;
	contingency: () => Contingency | null;
	transactions: unknown[];
	changes: unknown[];
	checks: () => { rule: string, wbs: string }[];
}

/** What the review model is made from. */
export interface ReviewModelInput {
	today: Day | null;
	start: Day | null;
	finish: Day | null;
	weeks: Day[];
	tasks: ReviewTask[];
	crews: Crew[];
	equipment: Equipment[];
	materials: Material[];
	orders: Order[];
	ledger: ReviewLedger | null;
}

/** Everything linked to one item, by kind. */
export interface Links {
	tasks: string[];
	cost: string[];
	crews: string[];
	equipment: string[];
	materials: string[];
	orders: string[];
	/** the predecessors of a task */
	before: string[];
	/** the successors of a task */
	after: string[];
	/** the linked cost lines and the summary lines above them */
	costPath: string[];
	/** the keys to highlight */
	keys: Set<string>;
	/** the keys of the predecessors and successors */
	logic: Set<string>;
}

/** The kind of an item: the part of its key before ':'. */
export type ItemKind = 'task' | 'cost' | 'crew' | 'equip' | 'mat' | 'order';

/** An item of the review. */
export type ReviewItem = ReviewTask | CostRow | Crew | Equipment | Material | Order;

/** The cost plan in the review model. */
export interface ReviewCost {
	root: string;
	/** the row of a code */
	row: ( code: string ) => CostRow | null;
	total: CostStatus | null;
	contingency: Contingency | null;
	transactions: unknown[];
	changes: unknown[];
	/** codes of the leaf lines over budget */
	over: string[];
}

/** The linked review: pick anything and see what goes with it. */
export interface ReviewModel {
	today: Day | null;
	start: Day | null;
	finish: Day | null;
	weeks: Day[];
	/** the index of the week of a day in `weeks` */
	weekOf: ( day: Day ) => number;
	tasks: ReviewTask[];
	crews: Crew[];
	equipment: Equipment[];
	materials: Material[];
	orders: Order[];
	cost: ReviewCost | null;
	/** everything linked to the item of a key */
	links: ( key: string ) => Links;
	/** the item of a key, for the inspector */
	item: ( key: string ) => ReviewItem | null;
	/** the label of a key */
	label: ( key: string ) => string;
	/** the codes of the summary lines above a code, nearest first */
	ancestors: ( code: string | null ) => string[];
}

/** The review the page shows: the review model and the status date of the file. */
export interface Review extends ReviewModel {
	statusDate: Day | null;
}
