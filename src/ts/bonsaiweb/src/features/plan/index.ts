// This file was generated with the assistance of an AI coding tool.

import type { Feature } from '../../core/feature.js';
import { load } from '../../files/open.js';
import { kernel } from '../../model/shapes.js';

/** The same model as a plan, and back. The file does not change. */
export const plan: Feature = {
	actions: [ {
		id: 'plan', label: 'Plan', bar: 'view', key: 'p',
		run: ( { look, work } ) => work( 'Drawing the plan', async () => {

			await load( [ 'kernel', 'opencascade' ] ); // only this one makes lines
			kernel.name = 'opencascade';
			look.value = look.value === 'plan' ? '3D' : 'plan';

		} ),
		isOn: ( { look } ) => look.value === 'plan',
	} ],
};
