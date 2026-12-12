// This file was generated with the assistance of an AI coding tool.
//
// The business tabs of the project review, in two main sections (the
// built-in tabs of the review make the third, Construction planning):
//   Project development   Dashboard · Business plan · Funding · Cash flow · Spending
//   Sales                 Sales pace · Payment plan · Residences
//   Dashboard      the project on one page: the main dates, the money and the sales.
//   Business plan  the Business Plan and Units sheets of the workbook, computed again in the page
//                  (finance/business-plan.ts). Fixed numbers are inputs: a change moves every cell
//                  that reads it. A badge says if the page gives the same table as the workbook.
//   Sales          the sales rhythm that the programme needs (finance/sales-plan.ts): the
//                  construction spend of the IFC programme, in the plan's currency at the plan's
//                  exchange rate, against the shareholder money and the buyers' payments.
// The tabs share one model (model.ts). The inputs are in inputs.ts: the defaults, the assumptions
// of the project over them, the changes of the user (reviewData( context ).business) over both.
//
//   const tabs = createBusinessTabs( { json, context, assumptions: project.business } );
//   // the review window: extraTabs = tabs

import type { Context } from '@aeco-dev/bonsaiweb';
import type { ProgrammeSpend } from '../../finance/sales-plan.js';
import type { Review } from '../../programme/types.js';
import type { Child } from '../dom.js';
import type { ExtraTab, TabContext } from '../tabs.js';
import { renderCash, renderSpend } from './cash.js';
import { toolsOf } from './controls.js';
import { renderFunding } from './funding.js';
import { BP, openBusiness } from './model.js';
import type { Business, BusinessJson, BusinessView } from './model.js';
import { renderOverall } from './overall.js';
import { planTools, renderPlan, renderUnits } from './plan-tab.js';
import { renderPace, renderPayPlan } from './sales.js';

export { DEFAULTS, inputsOf } from './inputs.js';
export type { BusinessData, BusinessInputs, Stage } from './inputs.js';
export type { BusinessJson } from './model.js';

/**
 * The business tabs of a workbook; none when it has no Business Plan sheet.
 * json: the JSON of the workbook. context: the context whose review data
 * keeps the inputs of the user. assumptions: the business assumptions of
 * the project (ReviewProject.business), over the defaults of inputs.ts.
 */
export function createBusinessTabs( { json, context, assumptions }: { json: BusinessJson | null | undefined, context: Context, assumptions?: Record<string, unknown> | null } ): ExtraTab[] {

	if ( ! json?.sheets?.[ BP ] ) return [];
	const workbook = json;
	// Kept while the page is open: the construction spend of each review, and the chart and drawer shown.
	const spendCache = new WeakMap<object, ProgrammeSpend>();
	const view: BusinessView = { chartTabs: {}, more: false, details: false };
	const open = ( ctx: TabContext ): Business => openBusiness( { json: workbook, context, assumptions, money: ctx.money, calendar: ctx.calendar, rerender: ctx.rerender, spendCache, view } );
	const tab = ( fn: ( b: Business, m: Review | null, ctx: TabContext ) => Child ) => ( m: Review | null, ctx: TabContext ): Child => fn( open( ctx ), m, ctx );
	const tools = ( fn: ( b: Business, m: Review | null ) => Child[] ) => ( m: Review | null, ctx: TabContext ): Child[] => fn( open( ctx ), m );

	const DEV = 'Project development';
	const SALES = 'Sales';
	return [
		{ id: 'overall', section: DEV, label: 'Dashboard', home: true, render: tab( ( b, m, ctx ) => renderOverall( b, m, ctx.showTab ) ) },
		{ id: 'business', section: DEV, label: 'Business plan', start: true, render: tab( renderPlan ), tools: tools( planTools ) },
		{ id: 'funding', section: DEV, label: 'Funding', render: tab( renderFunding ), tools: tools( toolsOf( { more: 'How the shareholder money comes in, limits, payback, minimum cash' } ) ) },
		{ id: 'cash', section: DEV, label: 'Cash flow', render: tab( renderCash ), tools: tools( toolsOf() ) },
		{ id: 'spend', section: DEV, label: 'Spending', render: tab( renderSpend ), tools: tools( toolsOf() ) },
		{ id: 'sales', section: SALES, label: 'Sales pace', render: tab( renderPace ), tools: tools( toolsOf( { rhythm: true, more: 'Sale order, and the check of the latest sale dates' } ) ) },
		{ id: 'payplan', section: SALES, label: 'Payment plan', render: tab( renderPayPlan ), tools: tools( toolsOf() ) },
		{ id: 'units', section: SALES, label: 'Residences', render: tab( renderUnits ), tools: tools( planTools ) },
	];

}
