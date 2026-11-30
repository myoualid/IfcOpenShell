// This file was generated with the assistance of an AI coding tool.
//
// The floating plan review as a plugin window: panels whose spec has
// `window: 'plan'` (the Gantt, the cost sheet, the 4D review) are hosted in
// it. shell.panels.toggle( 'plan-review' ) shows or hides it, and
// shell.panels.request( 'plan-review', { tab } ) opens one tab. Each plugin
// that uses it exports `windows`; the shell builds it once.

import { createPlanReview } from './plan-review.js';

function planWindow( viewport, shell ) {

	const plan = createPlanReview( viewport, {
		onChange( state ) {

			document.getElementById( 'RB_PlanReview' )?.classList.toggle( 'is-on', state.open );

		},
	} );
	shell.panels.register( 'plan-review', {
		isVisible: () => plan.isOpen(),
		toggle: () => ( plan.isOpen() ? plan.close() : plan.open() ),
		onRequest: ( request ) => {

			if ( request.show === false ) plan.close();
			else plan.open( request.tab );

		},
	} );
	return plan;

}

export const windows = { plan: planWindow };
