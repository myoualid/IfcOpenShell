// This file was generated with the assistance of an AI coding tool.
//
// The inputs of the business tabs: the defaults in this file, the
// assumptions of the project over them (ReviewProject.business), and the
// changes of the user over both (reviewData( context ).business). A change
// is one undo step; the tabs read the inputs again at each draw.
//
//   const inputs = inputsOf( assumptions, reviewData( context ).business );
//   editBusiness( context, { count: 2 } );

import type { Context } from '@aeco-dev/bonsaiweb';
import type { CellValue } from '../../finance/business-plan.js';
import { editReview, reviewData } from '../../plugin.js';

/** A payment of the buyers on a date of the programme. */
export interface Stage {
	/** superstructure, finishing, handover, keys: the charts give these ids their colours and short names */
	id: string;
	name: string;
	/** the share of the list price */
	share: number;
	/** the date: 'finishesEnd', 'finishes' or the id of a milestone task; null: at the signature (SPA) */
	at: string | null;
	/** months before the date (0: on the date) */
	lead?: number;
}

/**
 * The inputs of the business tabs. Each key has a default in this file; the
 * project file can give its own value (ReviewProject.business) and the user
 * changes it in the page. Amounts are in the currency of the business plan.
 */
export interface BusinessInputs {
	/** 'pace': the sales rhythm that the user sets; 'solve': the latest sale dates that keep the cash above the minimum */
	mode: string;
	/** the sale order: 'floor', 'top', 'cheap', 'dear' or 'list' */
	order: string;
	/** residences sold each period (mode 'pace') */
	count: number;
	/** the period of the rhythm: 'month' or 'week' */
	every: string;
	/** the first sale ('YYYY-MM-DD'); null: the status date */
	from: string | null;
	/** the scale of the charts and tables: 'month' or 'week' */
	zoom: string;
	/** mode 'solve': the most sales in 30 days; 0: no limit */
	maxPerMonth: number;
	/** the fee a buyer pays on the day of the sale */
	reservation: number;
	/** days from the sale to the signature of the sale and purchase agreement (SPA) */
	spaDays: number;
	/** the share of the price paid at the SPA, the reservation fee included */
	deposit: number;
	/** the stage payments after the deposit */
	stages: Stage[];
	/** not used: the cash at the start is cashAtStart */
	opening: number;
	/** the lowest cash the plan accepts */
	buffer: number;
	/** the cash in the bank on the status date; null: the equity funded before today less the costs paid to date */
	cashAtStart: number | null;
	/** 'needed': shareholder money comes in only when the cash would go below the minimum */
	equityMode: string;
	/** mode 'solve': 'fit' (less money, so that the first sale falls on fitTo), 'amount' (equityCap) or 'all' */
	equityUse: string;
	/** mode 'solve', equityUse 'fit': the day of the first sale */
	fitTo: string | null;
	/** mode 'solve', equityUse 'amount': the most shareholder money to use */
	equityCap: number | null;
	/** each shareholder payment pays the works and costs of this many months, less the buyer payments; 0: only the shortfall */
	coverMonths: number;
	/** when the shareholders get their money back: 'month', 'quarter', 'end' or 'none' */
	repay: string;
	/** the most each shareholder puts in from today, by name (null: no limit); a name not here: the value from the business plan */
	limits: Record<string, number | null>;
	/** 'auto': the money comes in when the cash needs it; 'manual': the amounts of tranches */
	fundMode: string;
	/** fundMode 'manual': the money of each shareholder by month, { name: { 'YYYY-MM': amount } } */
	tranches: Record<string, Record<string, number>>;
	/** the residences kept for each shareholder, { name: [ unit ids ] }: handed over at the keys in place of cash */
	reserve: Record<string, string[]>;
	/** the day of the show residence cost; null: the status date */
	showFlatDay: string | null;
	/** the amount paid to date of each cost line, by its label; a line not here: paidBefore */
	paid: Record<string, number>;
	/** the currency of the business plan: an ISO 4217 code */
	planCurrency: string;
	/** a regular expression of the second currency of the workbook (its symbol or code): its columns are not shown; null: none */
	otherCurrency: string | null;
	/** a regular expression of the ids of the milestone tasks; its first group, if any, is the short name in the lists; null: the milestones of the IFC */
	milestones: string | null;
	/** a regular expression of the ids of the fit-out tasks (the dates 'finishes' and 'finishesEnd'); null: none */
	fitOut: string | null;
	/** the id of the milestone task of the handover (Dashboard); null: the finish of the programme */
	handover: string | null;
	/** the id of the milestone task of the keys to the buyers (Dashboard); null: none */
	keys: string | null;
	/** regular expressions (case ignored) of the cost lines paid before today in full, unless the user types an amount */
	paidBefore: string[];
}

/** The defaults: neutral values for any project. */
export const DEFAULTS: Readonly<BusinessInputs> = Object.freeze( {
	mode: 'pace', order: 'floor', count: 1, every: 'month', from: null, zoom: 'month', maxPerMonth: 0,
	reservation: 0, spaDays: 30, deposit: 0.2,
	stages: [
		{ id: 'superstructure', name: 'Superstructure', share: 0.2, at: 'finishes' },
		{ id: 'finishing', name: 'Finishing', share: 0.2, at: 'finishesEnd' },
		{ id: 'handover', name: 'Handover', share: 0.2, at: 'finishesEnd' },
		{ id: 'keys', name: 'Keys', share: 0.2, at: 'finishesEnd' },
	],
	opening: 0, buffer: 0, cashAtStart: null,
	equityMode: 'needed', equityUse: 'fit', fitTo: null, equityCap: null,
	coverMonths: 0, repay: 'month',
	limits: {}, fundMode: 'auto', tranches: {}, reserve: {}, showFlatDay: null, paid: {},
	planCurrency: 'USD', otherCurrency: null, milestones: null, fitOut: null, handover: null, keys: null, paidBefore: [],
} );

/** What the review keeps of the business tabs: the inputs the user changed, and the cells of the plan the user typed. */
export type BusinessData = Partial<BusinessInputs> & { cells?: Record<string, CellValue> };

const known = ( source: Record<string, unknown> | null | undefined ): Partial<BusinessInputs> => Object.fromEntries(
	Object.entries( source ?? {} ).filter( ( [ key, value ] ) => Object.hasOwn( DEFAULTS, key ) && value !== undefined ),
) as Partial<BusinessInputs>;

/** The inputs: the defaults, the assumptions of the project over them, the changes of the user over both. */
export function inputsOf( assumptions: Record<string, unknown> | null | undefined, saved: Record<string, unknown> | null | undefined ): BusinessInputs {

	return { ...DEFAULTS, ...known( assumptions ), ...known( saved ) };

}

/** What the review keeps of the business tabs. */
export const businessData = ( context: Context ): BusinessData => reviewData( context ).business as BusinessData;

/** Changes some inputs: one undo step. */
export function editBusiness( context: Context, change: BusinessData ): void {

	editReview( context, { business: { ...businessData( context ), ...change } } );

}

/** Puts back the defaults and the assumptions of every input (the typed cells of the plan stay): one undo step. */
export function resetBusiness( context: Context ): void {

	const { cells } = businessData( context );
	editReview( context, { business: cells ? { cells } : {} } );

}
