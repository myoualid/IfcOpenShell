// This file was generated with the assistance of an AI coding tool.
// tag::example
import { createContext, createEngine, createShell, defaultRibbon, lookFrom, showContext } from '@aeco-dev/bonsaiweb';
import type { RibbonGroup } from '@aeco-dev/bonsaiweb';

const sides: RibbonGroup = {
	id: 'RG_Sides',
	type: 'RibbonGroup',
	name: 'Sides',
	workMode: 'Navigate',                     // the tab of the group: Federation, Navigate or View
	children: [
		{ id: 'RB_Front', type: 'Button', name: 'Front', icon: 'filter_center_focus', operation: lookFrom, args: [ 'FRONT' ] },
		{ id: 'RB_Top', type: 'Button', name: 'Top', icon: 'vertical_align_top', operation: lookFrom, args: [ 'TOP' ] },
	],
};

const shell = await createShell( document.body, { ribbon: { ...defaultRibbon, buttons: [ ...defaultRibbon.buttons, sides ] } } );
const context = createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) );
await showContext( shell, context );
// end::example

import { check } from '../check.js';

check( document.getElementById( 'RB_Front' ), 'the ribbon has the new button' );
