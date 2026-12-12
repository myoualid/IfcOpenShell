// This file was generated with the assistance of an AI coding tool.
//
// The schedule panel: the tasks of the work schedule of the live file as a
// Gantt chart (gui schedule). A click on a task selects the products it
// makes in the viewer; a selection in the viewer lights up the tasks that
// make the selected products.

import { definePanel, select } from '@aeco-dev/bonsaiweb';
import { dropdown, schedule } from '@aeco-dev/bonsaiweb/gui';
import { liveRevision, planFile, scheduleOf } from './plan-rows.js';

export default definePanel( {
	id: 'construction-schedule',
	spec: { position: 'bottom', label: 'Schedule', icon: 'view_timeline', title: 'Schedule' },
	mount( { context, run, watch } ) {

		const outputs = new Map<string, string[]>();
		const sheet = schedule( [], {
			onSelect: ( key ) => {

				sheet.update( undefined, { selected: key } );
				const products = outputs.get( key ) ?? [];
				if ( products.length ) void run( select, products );

			},
		} );
		const pick = dropdown( {}, undefined, () => draw() );
		pick.ariaLabel = 'work schedule';
		const head = document.createElement( 'div' );
		head.className = 'Row';
		head.append( pick );
		const root = document.createElement( 'div' );
		root.className = 'Column';
		root.style.height = '100%';
		root.append( head, sheet );

		const draw = (): void => {

			const plan = planFile( context );
			const schedules = plan?.file.byType( 'IfcWorkSchedule' ) ?? [];
			const chosen = pick.value;
			pick.replaceChildren( ...schedules.map( ( item ) => new Option( String( item.Name ?? 'Work schedule' ), item.GlobalId ) ) );
			if ( schedules.some( ( item ) => item.GlobalId === chosen ) ) pick.value = chosen;
			head.hidden = schedules.length < 2;
			const workSchedule = schedules.find( ( item ) => item.GlobalId === pick.value ) ?? schedules[ 0 ];
			if ( ! plan || ! workSchedule ) {

				outputs.clear();
				sheet.update( [], { title: undefined } );
				return;

			}

			const { tasks, links, rows } = scheduleOf( plan.file, workSchedule );
			outputs.clear();
			for ( const row of rows ) outputs.set( row.id, row.outputs );
			const status = rows.map( ( row ) => row.actualFinish ?? row.actualStart ).filter( Boolean ).sort().at( - 1 ) ?? null;
			sheet.update( tasks, { title: String( workSchedule.Name ?? 'Work schedule' ), links, today: status } );

		};

		watch( liveRevision, draw, { immediate: true } );
		// the tasks that make the selected products light up
		watch( ( c ) => c.selection, ( selection ) => {

			const picked = new Set( selection );
			const linked = new Set( [ ...outputs ].filter( ( [ , products ] ) => products.some( ( id ) => picked.has( id ) ) ).map( ( [ key ] ) => key ) );
			sheet.update( undefined, { linked, selected: linked.size ? [ ...linked ][ 0 ] : null } );

		} );
		return { root };

	},
} );
