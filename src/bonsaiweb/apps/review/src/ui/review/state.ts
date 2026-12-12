// This file was generated with the assistance of an AI coding tool.
//
// The state of the review window. What the user sets and keeps (the look,
// the widths, the columns, the grouping, the unit and the currency of the
// amounts) is in the context: reviewData( context ).prefs and .fx, one undo
// step for each change. What only the open window needs (the tab, the
// selection and its history, the search, the rows open) is the ViewState of
// one mount. The View joins them for the parts of the window.

import type { Context } from '@aeco-dev/bonsaiweb';
import { moneyOf } from '../../finance/money.js';
import type { Money } from '../../finance/money.js';
import type { CashFlowData } from '../../finance/cash-flow.js';
import { editReview, reviewData } from '../../plugin.js';
import type { ReviewFx } from '../../plugin.js';
import type { ProgressControl } from '../../progress.js';
import type { ReviewProject } from '../../project.js';
import type { Links, Programme, Review } from '../../programme/types.js';
import type { ExtraTab, TabContext } from '../tabs.js';
import type { Zoom } from './format.js';

/** The look and the layout the user keeps (reviewData( context ).prefs). */
export interface Prefs {
	/** day or night; when not set, the colour scheme of the system */
	theme?: 'day' | 'night';
	/** the grouping of the schedule list: 'programme', 'ifc', 'package' or 'code:<parts>' */
	groupBy?: string;
	/** the width of the details panel, px */
	side?: number;
	/** the width of the label columns of the schedule, px */
	label?: number;
	/** the ids of the columns of the schedule list that are hidden */
	hiddenCols?: string[];
	sideHidden?: boolean;
	navClosed?: boolean;
	/** the unit of the amounts: '1', 'k' or 'M' */
	unit?: string;
}

const isNumber = ( v: unknown ): v is number => typeof v === 'number' && Number.isFinite( v );

/** The prefs of the review in a context (a value of a wrong type is not set). */
export function prefsOf( context: Context ): Prefs {

	const p = reviewData( context ).prefs;
	const out: Prefs = {};
	if ( p.theme === 'day' || p.theme === 'night' ) out.theme = p.theme;
	if ( typeof p.groupBy === 'string' ) out.groupBy = p.groupBy;
	if ( isNumber( p.side ) ) out.side = p.side;
	if ( isNumber( p.label ) ) out.label = p.label;
	if ( Array.isArray( p.hiddenCols ) ) out.hiddenCols = p.hiddenCols.filter( ( c ): c is string => typeof c === 'string' );
	if ( typeof p.sideHidden === 'boolean' ) out.sideHidden = p.sideHidden;
	if ( typeof p.navClosed === 'boolean' ) out.navClosed = p.navClosed;
	if ( typeof p.unit === 'string' ) out.unit = p.unit;
	return out;

}

/** Changes some prefs: one undo step. A key set to undefined goes back to its default. */
export function setPrefs( context: Context, change: Partial<Record<keyof Prefs, unknown>> ): void {

	const next: Record<string, unknown> = { ...reviewData( context ).prefs, ...change };
	for ( const key of Object.keys( next ) ) if ( next[ key ] === undefined ) delete next[ key ];
	editReview( context, { prefs: next } );

}

/** Day or night: the prefs, else the colour scheme of the system. */
export const themeOf = ( prefs: Prefs ): 'day' | 'night' => prefs.theme ?? ( globalThis.matchMedia?.( '(prefers-color-scheme: light)' ).matches ? 'day' : 'night' );

/** The currency shown and the rates: the starting rates of the page, then the ones the user typed. */
export function fxOf( context: Context, rates: Record<string, number> ): ReviewFx {

	const fx = reviewData( context ).fx;
	return { code: fx.code, rates: { ...rates, ...fx.rates } };

}

/** The money of the review now: the currency of the model, the currency shown and the unit. */
export function moneyNow( context: Context, programme: Programme, rates: Record<string, number> ): Money {

	const fx = fxOf( context, rates );
	return moneyOf( programme.currency, fx.code ? { code: fx.code, rate: fx.rates[ fx.code ] } : null, prefsOf( context ).unit ?? '1' );

}

/** The class of a row with a selection: selected, linked, in the logic of the task, or other. */
export function stateClass( key: string, selected: string | null, links: Links | null ): string {

	if ( ! links ) return '';
	if ( key === selected ) return ' is-selected';
	if ( links.keys.has( key ) ) return ' is-linked';
	if ( links.logic.has( key ) ) return ' is-logic';
	return ' is-other';

}

/** What one mount of the review window keeps while it is open. */
export interface ViewState {
	open: boolean;
	tab: string;
	/** main section -> the tab last open in it */
	lastTab: Record<string, string>;
	selected: string | null;
	history: string[];
	linkedOnly: boolean;
	/** draw the links between the tasks (schedule and Gantt PDF) */
	ganttLinks: boolean;
	search: string;
	block: string;
	zoom: Zoom;
	/** the cost lines open */
	expanded: Set<string>;
	collapsedGroups: Set<string>;
	/** the key to bring into view after a render */
	pendingScroll: string | null;
	firstSchedule: boolean;
	/** the result of the last save of the progress */
	note: string | null;
	/** a currency code that waits for its rate */
	pendingCode: string | null;
	/** the columns menu is open; the column switch to focus after a render */
	colsOpen: boolean;
	colsFocus: string | null;
	/** the colour key of the schedule (made with the head, shown at the foot of the list) */
	scheduleKey: HTMLElement | null;
}

export function viewState( extraTabs: ExtraTab[] ): ViewState {

	return {
		open: false,
		tab: extraTabs.find( ( x ) => x.start )?.id ?? extraTabs[ 0 ]?.id ?? 'schedule',
		lastTab: {},
		selected: null,
		history: [],
		linkedOnly: false,
		ganttLinks: false,
		search: '',
		block: '',
		zoom: 'month',
		expanded: new Set(),
		collapsedGroups: new Set(),
		pendingScroll: null,
		firstSchedule: true,
		note: null,
		pendingCode: null,
		colsOpen: false,
		colsFocus: null,
		scheduleKey: null,
	};

}

/** One mount of the review window: its options, its nodes, its state and its actions. */
export interface View {
	context: Context;
	programme: Programme;
	project: ReviewProject;
	extraTabs: ExtraTab[];
	progress: ProgressControl | null;
	/** opens another IFC file */
	openFile: ( () => void ) | null;
	review: () => Review | null;
	ui: ViewState;
	root: HTMLElement;
	nav: HTMLElement;
	head: HTMLElement;
	main: HTMLElement;
	inspector: HTMLElement;
	/** the title in the head */
	title: string;
	prefs: () => Prefs;
	/** changes some prefs (one undo step); the window draws again */
	setPrefs: ( change: Partial<Record<keyof Prefs, unknown>> ) => void;
	fx: () => ReviewFx;
	/** changes the currency shown and the rates (one undo step); the window draws again */
	setFx: ( fx: ReviewFx ) => void;
	money: () => Money;
	select: ( key: string | null, options?: { jump?: boolean, record?: boolean } ) => void;
	back: () => void;
	render: () => void;
	renderMain: ( m: Review | null ) => void;
	tabContext: () => TabContext;
	/** working days from the start to the end, the two days included */
	workingDays: ( start: string | null | undefined, finish: string | null | undefined ) => number | null;
	/** the cash flow of a review, in the currency shown */
	cash: ( m: Review ) => CashFlowData | null;
}
