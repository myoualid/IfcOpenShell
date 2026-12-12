import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import type { Calendar } from './calendar.js';
import type { Day } from './ifc.js';
/** How a task follows another one. */
export type SequenceType = 'FINISH_START' | 'START_START' | 'FINISH_FINISH' | 'START_FINISH';
/** A predecessor of a task: its GlobalId, the link type, and the lag in work days. */
export interface Link {
    task: string;
    type: SequenceType;
    lag: number;
}
/** A task as plain data. Dates are days; durations and float are work days. */
export interface TaskRow {
    id: string;
    name: string;
    identification: string;
    parent: string | null;
    depth: number;
    /** the GlobalIds of the nested tasks */
    children: string[];
    milestone: boolean;
    duration: number;
    start: Day | null;
    finish: Day | null;
    float: number | null;
    critical: boolean;
    actualStart: Day | null;
    actualFinish: Day | null;
    /** 0 to 1, as recorded */
    completion: number | null;
    predecessors: Link[];
    /** the GlobalIds of the products the task makes */
    outputs: string[];
}
/** What the critical path method gives for one task. */
export interface Timing {
    start: Day;
    finish: Day;
    lateStart: Day;
    lateFinish: Day;
    float: number;
    critical: boolean;
}
/** Where a product or a task is on a day. */
export type BuildState = 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE';
/** A work schedule that starts on `start`. */
export declare function addWorkSchedule(file: File, { name, start, predefinedType }: {
    name: string;
    start: Day;
    predefinedType?: string;
}): EntityInstance;
/**
 * A task: a root task of `schedule`, or a task nested in `parent`
 * (api/sequence add_task, which numbers a nested task after its parent).
 * It has an IfcTaskTime with its duration in work days.
 */
export declare function addTask(file: File, { schedule, parent, name, identification, duration, milestone }: {
    schedule?: EntityInstance;
    parent?: EntityInstance;
    name: string;
    identification?: string;
    duration?: number;
    milestone?: boolean;
}): EntityInstance;
/** Sets the duration of a task, in work days. */
export declare function setDuration(file: File, task: EntityInstance, days: number): void;
/** `successor` follows `predecessor`, with a lag in work days. */
export declare function linkTasks(file: File, predecessor: EntityInstance, successor: EntityInstance, { type, lag }?: {
    type?: SequenceType;
    lag?: number;
}): EntityInstance;
/** The task makes these products. */
export declare function assignOutputs(file: File, task: EntityInstance, products: EntityInstance[]): void;
/** The root tasks of a work schedule. */
export declare const rootTasks: (schedule: EntityInstance) => EntityInstance[];
/** Each task of a work schedule, depth first. */
export declare const tasksOf: (schedule: EntityInstance) => EntityInstance[];
/** A task as plain data. */
export declare function taskRow(task: EntityInstance): TaskRow;
/** The tasks of a work schedule as plain data, depth first. */
export declare const taskRows: (schedule: EntityInstance) => TaskRow[];
/**
 * The critical path method on plain tasks: the earliest dates from the links
 * and the actual dates, then the latest dates back from the end, the float,
 * and the critical tasks. Durations and lags are work days of `calendar`;
 * tasks start at `start` at the earliest. A task with both actual dates lasts
 * from one to the other. A loop of links throws.
 */
export declare function schedule(tasks: Pick<TaskRow, 'id' | 'duration' | 'predecessors' | 'actualStart' | 'actualFinish'>[], calendar: Calendar, start: Day): Map<string, Timing>;
/**
 * Calculates the dates of a work schedule and writes them to each
 * IfcTaskTime: the leaf tasks by the critical path method, each parent from
 * the first start to the last finish of its children. Links to a parent task
 * have no effect. The calendar is the one of the first task. Gives the tasks
 * as plain data.
 */
export declare function cascade(file: File, workSchedule: EntityInstance): TaskRow[];
/**
 * Records progress on a task: its actual dates, its completion (0 to 1) and
 * the day it was measured. Sets the Status of the task.
 */
export declare function recordProgress(file: File, task: EntityInstance, { actualStart, actualFinish, completion, statusDate }: {
    actualStart?: Day;
    actualFinish?: Day;
    completion?: number;
    statusDate?: Day;
}): void;
/**
 * Where a task is on a day: by its actual dates once it has one, else by its
 * planned dates.
 */
export declare function taskState(row: Pick<TaskRow, 'start' | 'finish' | 'actualStart' | 'actualFinish'>, on: Day): BuildState;
/**
 * The state on a day of each product a task of the schedule makes, by
 * GlobalId: done when all its tasks are done, not started when none started.
 */
export declare function productStates(workSchedule: EntityInstance, on: Day): Record<string, BuildState>;
/** The tasks that make a product, as plain data. */
export declare const productTasks: (product: EntityInstance) => TaskRow[];
/**
 * The share of a task that the plan has done by the end of `on`: work days
 * passed over its duration, 0 to 1.
 */
export declare function plannedShare(row: Pick<TaskRow, 'start' | 'finish'>, on: Day, calendar?: Calendar): number;
