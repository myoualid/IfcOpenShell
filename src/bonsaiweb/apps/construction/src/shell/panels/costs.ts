// This file was generated with the assistance of an AI coding tool.
//
// The cost panel: the cost plan of the live file (gui costs) and its cash
// flow month by month (gui cashFlowChart).

import { definePanel } from '@aeco-dev/bonsaiweb';
import { cashFlowChart, costs, dropdown } from '@aeco-dev/bonsaiweb/gui';
import { cashFlowOf, costLinesOf, liveRevision, money, planFile } from './plan-rows.js';

export default definePanel( {
	id: 'construction-costs',
	spec: { position: 'bottom', label: 'Costs', icon: 'payments', title: 'Costs', autoShow: false },
	mount( { context, watch } ) {

		const sheet = costs( [], {
			columns: [ { id: 'quantity', title: 'Quantity' }, { id: 'rate', title: 'Rate' }, { id: 'budget', title: 'Budget' } ],
			money,
			onSelect: ( key ) => sheet.update( undefined, { selected: key } ),
		} );
		const chart = cashFlowChart( null, { height: 240, part: 'both' } );
		const pick = dropdown( {}, undefined, () => draw() );
		pick.ariaLabel = 'cost schedule';
		const head = document.createElement( 'div' );
		head.className = 'Row';
		head.append( pick );
		const body = document.createElement( 'div' );
		body.style.cssText = 'display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 8px; flex: 1; min-height: 0;';
		body.append( sheet, chart );
		const root = document.createElement( 'div' );
		root.className = 'Column';
		root.style.height = '100%';
		root.append( head, body );

		const draw = (): void => {

			const plan = planFile( context );
			const schedules = plan?.file.byType( 'IfcCostSchedule' ) ?? [];
			const chosen = pick.value;
			pick.replaceChildren( ...schedules.map( ( item ) => new Option( String( item.Name ?? 'Cost schedule' ), item.GlobalId ) ) );
			if ( schedules.some( ( item ) => item.GlobalId === chosen ) ) pick.value = chosen;
			head.hidden = schedules.length < 2;
			const costSchedule = schedules.find( ( item ) => item.GlobalId === pick.value ) ?? schedules[ 0 ];
			if ( ! plan || ! costSchedule ) {

				sheet.update( [], { total: undefined } );
				chart.update( null );
				return;

			}

			const { lines, total } = costLinesOf( costSchedule );
			sheet.update( lines, { total: { name: 'Total', amounts: { budget: total } } } );
			chart.update( cashFlowOf( plan.file, costSchedule ) );

		};

		watch( liveRevision, draw, { immediate: true } );
		return { root };

	},
} );
