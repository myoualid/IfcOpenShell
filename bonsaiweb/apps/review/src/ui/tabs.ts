// This file was generated with the assistance of an AI coding tool.
//
// The tabs that a page adds to the review (mountReview option extraTabs):
// the business tabs are such tabs. The review draws a tab with render(), its
// tools in the head with tools(), and gives both a TabContext.

import type { Money } from '../finance/money.js';
import type { Calendar, Review } from '../programme/types.js';
import type { Child } from './dom.js';

/** What a tab gets from the review each time it draws. */
export interface TabContext {
	/** draws the review again */
	rerender: () => void;
	/** opens another tab by its id */
	showTab: ( id: string ) => void;
	/** the work calendar of the model, or null */
	calendar: Calendar | null;
	theme: 'day' | 'night';
	/** the currency and the unit of the amounts, from the head of the review */
	money: Money;
}

/** A tab that a page adds to the review. */
export interface ExtraTab {
	id: string;
	label: string;
	/** the main section of the tab in the section bar; with none, the section of the planning tabs */
	section?: string;
	/** the page of its section with no tab bar (the dashboard) */
	home?: boolean;
	/** the tab that opens first */
	start?: boolean;
	render: ( review: Review | null, context: TabContext ) => Child;
	/** the tools of the tab in the head of the review */
	tools?: ( review: Review | null, context: TabContext ) => Child[];
}
