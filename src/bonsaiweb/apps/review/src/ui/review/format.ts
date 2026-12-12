// This file was generated with the assistance of an AI coding tool.
//
// The fixed values and the small text helpers of the review window: dates,
// keys, labels, the columns of the schedule list and the icons of the
// section bar.

import { amountText, shown } from '../../finance/money.js';
import type { Money } from '../../finance/money.js';

export const DAY = 86400000;
export const parse = ( day: string ): number => Date.parse( `${ day }T00:00:00Z` );

/** A date as '3 Feb', or '—'. */
export const short = ( day: string | null | undefined ): string => ( day ? new Date( parse( day ) ).toLocaleDateString( 'en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' } ) : '—' );

/** A date as DD-MM-YY, or '—'. */
export const dmy = ( day: string | null | undefined ): string => ( day ? `${ day.slice( 8, 10 ) }-${ day.slice( 5, 7 ) }-${ day.slice( 2, 4 ) }` : '—' );

/** An amount of the model, in the currency and the unit of the money. */
export const amount = ( money: Money, v: number | null | undefined ): string => amountText( money, shown( money, v ) );

export const kindOf = ( key: string ): string => key.slice( 0, key.indexOf( ':' ) );
export const idOf = ( key: string ): string => key.slice( key.indexOf( ':' ) + 1 );

/** The words of some values, in lower case, for the search. */
export const text = ( ...parts: unknown[] ): string => parts.filter( Boolean ).join( ' ' ).toLowerCase();

/** The tab that shows each kind of item. */
export const TAB_OF: Readonly<Record<string, string>> = { task: 'schedule', cost: 'cost', crew: 'resources', equip: 'resources', mat: 'resources', order: 'orders' };

/** The main section of the built-in tabs, when the extra tabs name main sections. */
export const WORKS_SECTION = 'Construction planning';

/** Each main section: who it is for, and its icon in the section bar. */
export const SECTION_INFO: Readonly<Record<string, { who: string, icon: string }>> = {
	'Project development': { who: 'Directors and investors', icon: 'chart' },
	Sales: { who: 'Sales team', icon: 'tag' },
	'Construction planning': { who: 'Technical team', icon: 'crane' },
};

export const KIND_LABEL: Readonly<Record<string, string>> = { task: 'Task', cost: 'Cost line', crew: 'Crew', equip: 'Equipment', mat: 'Material', order: 'Work order' };
export const PHASE: Readonly<Record<string, string>> = { FRAME: 'Frame', ENVELOPE: 'Envelope', FIT_OUT: 'Fit-out', SETUP: 'Set-up', CLEARANCE: 'Clearance' };
export const ORDER: Readonly<Record<string, string>> = { SUBCONTRACT: 'Subcontract', HIRE_ORDER: 'Hire order', PURCHASE_ORDER: 'Purchase order', WORK_ORDER: 'Work order', VARIATION: 'Variation' };

/** The time scales: the width of a week in px. */
export type Zoom = 'week' | 'month' | 'fit';
export const ZOOM: Readonly<Record<'week' | 'month', number>> = { week: 84, month: 26 };

/** A column of the schedule list that the user can show or hide (width in px, as in review.css). */
export interface Column {
	id: string;
	label: string;
	icon: string;
	width: number;
}

export const COLUMNS: readonly Column[] = [
	{ id: 'wbs', label: 'WBS code', icon: '🔢', width: 118 },
	{ id: 'start', label: 'Start', icon: '▶️', width: 64 },
	{ id: 'end', label: 'End', icon: '🏁', width: 64 },
	{ id: 'duration', label: 'Duration', icon: '⏱️', width: 66 },
	{ id: 'float', label: 'Float', icon: '🛟', width: 40 },
	{ id: 'progress', label: 'Progress', icon: '📊', width: 74 },
];

const svgIcon = ( body: string ): string => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ body }</svg>`;

/** The icons of the section bar, as SVG text. */
export const ICONS: Readonly<Record<string, string>> = {
	chart: svgIcon( '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/><path d="M3 13h18"/>' ),
	tag: svgIcon( '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.6"/>' ),
	crane: svgIcon( '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/><path d="M10 21v-3h4v3"/>' ),
	close: svgIcon( '<path d="M11 6l-6 6 6 6"/><path d="M19 6l-6 6 6 6"/>' ),
	sun: svgIcon( '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>' ),
	moon: svgIcon( '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>' ),
	panel: svgIcon( '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>' ),
	open: svgIcon( '<path d="M13 6l6 6-6 6"/><path d="M5 6l6 6-6 6"/>' ),
	dot: svgIcon( '<circle cx="12" cy="12" r="4"/>' ),
};

/** The title of the review: the one of the project, else 'Project review'. */
export const titleOf = ( title: string | null | undefined ): string => title?.trim() || 'Project review';

/**
 * The short name of the title, in the closed section bar: its first word
 * when that is an abbreviation in capitals (up to 3 letters), else the
 * initials of its first two words.
 */
export function shortTitle( title: string ): string {

	const words = title.split( /\s+/ ).filter( Boolean );
	const first = words[ 0 ] ?? '';
	if ( /^[A-Z0-9]{1,3}$/.test( first ) ) return first;
	return words.slice( 0, 2 ).map( ( w ) => w[ 0 ]?.toUpperCase() ?? '' ).join( '' );

}
