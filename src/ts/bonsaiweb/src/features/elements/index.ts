// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance } from 'ifcopenshell/core';
import { getContained, getParts } from 'ifcopenshell/util/element';
import { getStoreyElevation } from 'ifcopenshell/util/placement';
import type { Item } from 'ui-kit';
import type { Feature } from '../../core/feature.js';

const heightOf = ( element: EntityInstance ): number => element.isA( 'IfcBuildingStorey' ) ? getStoreyElevation( element ) : 0;
const itemOf = ( element: EntityInstance ): Item => {

	const children = [ ...getParts( element ), ...getContained( element ) ].sort( ( a, b ) => heightOf( a ) - heightOf( b ) ).map( itemOf );
	return { id: element.GlobalId, label: element.Name || element.isA(), note: children.length ? children.length.toLocaleString() : element.isA().slice( 3 ), children };

};

export const elements: Feature = {
	actions: [ {
		id: 'read-model',
		about: 'Gives the project, its storeys and their elements as a tree, with the id and the name of each.',
		run: ( { session } ) => session.file.byType( 'IfcProject' ).map( itemOf ),
	} ],
	panel: {
		id: 'elements', title: 'Elements', icon: 'account_tree',
		show: ( { session } ) => [ { tag: 'ui-tree', set: { items: session.file.byType( 'IfcProject' ).map( itemOf ) } } ],
	},
};
