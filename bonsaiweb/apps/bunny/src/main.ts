// This file was generated with the assistance of an AI coding tool.
//
// Bonsai Web Bunny: each model is drawn with no live file, and the user
// opens the live file of the models to work on (the Edit switch of each row in the
// Federation panel), so that open models do not fill the memory. One model
// stays live: the first one with an .ifc opens its live file. A visit that
// starts with no model shows the bunny that the viewer has in it. The
// app edits IFC data with ifcopenshell/api in a step: the Review group of
// the ribbon writes the description of the selected elements.

import { bonsaiError, defaultRibbon, defineOperation, findEntity } from '@aeco-dev/bonsaiweb';
import type { Context } from '@aeco-dev/bonsaiweb';
import { editAttributes } from '@aeco-dev/ifcopenshell/api/attribute';
import { bootApp, sampleGroup } from '../../shared/src/boot.js';

/**
 * Writes the description "Reviewed" on each selected element of a live
 * file. Undoable: the ribbon runs it as one step.
 */
export const markReviewed = defineOperation( {
	id: 'markReviewed',
	label: 'Mark reviewed',
	undoable: true,
	available: ( context ) => context.selection.length ? true : 'Select an element first',
	run: ( context: Context ): number => {

		const found = context.selection.flatMap( ( guid ) => findEntity( context, guid ) ?? [] );
		if ( ! found.length ) throw bonsaiError( 'NOT_FOUND', 'Open the live file of the model first' );
		for ( const { file, entity } of found ) editAttributes( file, entity, { Description: 'Reviewed' } );
		return found.length;

	},
} );

await bootApp( document.body, {
	title: 'Bonsai Web Bunny',
	keepLive: true,
	startSample: 'bunny',
	ribbon: {
		...defaultRibbon,
		buttons: [
			...defaultRibbon.buttons,
			sampleGroup,
			{ id: 'RG_Review', type: 'RibbonGroup', name: 'Review', workMode: 'Federation', children: [
				{ id: 'RB_MarkReviewed', type: 'Button', name: 'Mark reviewed', icon: 'task_alt', operation: markReviewed },
			] },
		],
	},
} );
