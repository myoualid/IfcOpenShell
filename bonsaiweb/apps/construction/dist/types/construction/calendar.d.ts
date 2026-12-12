import type { EntityInstance, File } from '@aeco-dev/ifcopenshell';
import type { Day } from './ifc.js';
/** The days that are worked. Week days are ISO: 1 is Monday, 7 is Sunday. */
export interface Calendar {
    weekdays: number[];
    holidays: Day[];
}
/** Monday to Friday, no holidays. */
export declare const WEEKDAYS: Calendar;
/** Days since 1970-01-01, in UTC. */
export declare const dayNumber: (day: Day) => number;
/** The day of a day number. */
export declare const dayOf: (number: number) => Day;
/** `day` plus `count` calendar days. */
export declare const addDays: (day: Day, count: number) => string;
/** Whether `day` is worked. */
export declare function isWorkday(calendar: Calendar, day: Day): boolean;
/** `day` when it is worked, else the next day that is. */
export declare function nextWorkday(calendar: Calendar, day: Day): Day;
/** The work days from `first` to `last`, both counted. */
export declare function workdaysBetween(calendar: Calendar, first: Day, last: Day): number;
/**
 * The work days from a start, by index: index 0 is the first work day on or
 * after `start`. Each day is worked out once.
 */
export declare function workdayIndex(calendar: Calendar, start: Day): {
    at: (index: number) => Day;
    indexOf: (day: Day) => number;
};
/** An IfcWorkCalendar: a weekly working time of the week days, and one exception time per holiday. */
export declare function addWorkCalendar(file: File, calendar: Calendar, name?: string): EntityInstance;
/** The calendar of an IfcWorkCalendar. With no weekly working time, Monday to Friday. */
export declare function readCalendar(workCalendar: EntityInstance): Calendar;
/** The calendar controls these tasks (and the tasks nested in them). */
export declare const assignCalendar: (file: File, workCalendar: EntityInstance, tasks: EntityInstance[]) => EntityInstance | null;
/** The calendar of a task, or of the nearest task it is nested in (util/sequence derive_calendar); else Monday to Friday. */
export declare function calendarOf(task: EntityInstance): Calendar;
