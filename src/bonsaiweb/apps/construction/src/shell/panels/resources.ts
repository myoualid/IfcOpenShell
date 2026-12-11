// This file was generated with the assistance of an AI coding tool.
//
// The resources panel: the load of each resource of the live file, week by
// week, on the time axis of the work schedule (gui loads).

import { definePanel } from '@aeco-dev/bonsaiweb';
import { loads } from '@aeco-dev/bonsaiweb/gui';
import { taskRows } from '../../construction/planning.js';
import { liveRevision, loadsOf, planFile, weeksOf } from './plan-rows.js';

export default definePanel( {
	id: 'construction-resources',
	spec: { position: 'bottom', label: 'Resources', icon: 'engineering', title: 'Resources', autoShow: false },
	mount( { context, watch } ) {

		const sheet = loads( [], { weeks: [], onSelect: ( key ) => sheet.update( undefined, { selected: key } ) } );

		const draw = (): void => {

			const plan = planFile( context );
			const tasks = plan ? plan.file.byType( 'IfcWorkSchedule' ).flatMap( taskRows ) : [];
			const dated = tasks.filter( ( task ) => task.start && task.finish );
			if ( ! plan || ! dated.length ) {

				sheet.update( [], { weeks: [] } );
				return;

			}

			const weeks = weeksOf( dated.map( ( task ) => task.start! ).sort()[ 0 ]!, dated.map( ( task ) => task.finish! ).sort().at( - 1 )! );
			sheet.update( loadsOf( plan.file, tasks, weeks ), { weeks } );

		};

		watch( liveRevision, draw, { immediate: true } );
		return { root: sheet };

	},
} );
