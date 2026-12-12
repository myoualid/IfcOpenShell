// This file was generated with the assistance of an AI coding tool.
//
// The data of the review in the context (context.plugins.review). The review
// reads it and writes it with setPluginData: each change is one undo step, a
// save writes it, and the autosave copy brings it back on the next visit.

import { definePlugin, pluginData, setPluginData } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';

/** The currency of the amounts ("Show in") and the rates the user typed. */
export interface ReviewFx {
	/** the currency shown; null is the currency of the model */
	code: string | null;
	/** units of each currency for one unit of the currency of the model */
	rates: Record<string, number>;
}

/** What the review keeps. */
export interface ReviewData {
	/**
	 * the progress the user entered, by task id: 0 to 1. A task that is not
	 * here has the value of the IFC file. "Save to IFC" writes these values
	 * into the file and empties the list.
	 */
	progress: Record<string, number>;
	/** the look and the layout: day or night, the widths, the columns, the grouping */
	prefs: Record<string, unknown>;
	fx: ReviewFx;
	/** the inputs of the business tabs (Business plan, Sales, Cash flow, Spending) */
	business: Record<string, unknown>;
}

export const review = /* @__PURE__ */ definePlugin<ReviewData>( {
	id: 'review',
	name: 'Review',
	data: { version: 1, initial: { progress: {}, prefs: {}, fx: { code: null, rates: {} }, business: {} } },
} );

/** The data of the review in a context. */
export const reviewData = ( context: Context ): ReviewData => pluginData( context, review );

/** Changes some keys of the data of the review: one undo step. */
export function editReview( context: Context, change: Partial<ReviewData> ): void {

	setPluginData( context, review, { ...reviewData( context ), ...change } );

}
