// This file was generated with the assistance of an AI coding tool.
//
// Bonsai Web Construction: the viewer and the shell of the apps, with the
// schedule, the costs and the resources of the live file in panels. Load a
// model with a work schedule, or a model and then Sample plan.
//
//   ?src=<address of an .ifc>   open this model at the start
//   ?plan                       then write the sample plan into it

import { defaultRibbon, runOperation, subscribe } from '@aeco-dev/bonsaiweb';
import { bootApp, sampleGroup } from '../../shared/src/boot.js';
import { construction } from './plugin.js';
import { addSamplePlan } from './sample.js';

const { context } = await bootApp( document.body, {
	title: 'Bonsai Web Construction',
	keepLive: true,
	plugins: [ construction ],
	ribbon: { ...defaultRibbon, buttons: [ ...defaultRibbon.buttons, sampleGroup ] },
} );

// the live file opens after the model is drawn: the plan goes in once it is open, as one undo step that the panels see
const isLive = (): boolean => context.models.some( ( model ) => model.live );
if ( new URLSearchParams( location.search ).has( 'plan' ) ) {

	if ( isLive() ) void runOperation( context, addSamplePlan );
	else {

		const stop = subscribe( context, isLive, ( live ) => {

			if ( ! live ) return;
			stop();
			void runOperation( context, addSamplePlan );

		} );

	}

}
