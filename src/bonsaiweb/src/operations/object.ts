// This file was generated with the assistance of an AI coding tool.
//
// The operations of the object domain: hide, show, isolate, colour and
// select the elements of the models.

import type { Ids } from '../engine/access.js';
import type { Pick } from '../project/types.js';
import { reveal, select, selectAll, selectByClass, setActive } from '../object/selection.js';
import type { SelectMode } from '../object/selection.js';
import { clearStyle, hideAll, isolate, setColor, setHidden, showAll } from '../object/visibility.js';
import { defineOperation, needsViewer } from './operation.js';

/**
 * The operations on the elements of the models. Without ids, one acts on the selection.
 *
 * @namespace
 */
export const object = Object.freeze( {
	/** Hides or shows objects, and remembers it in the project. */
	setHidden: defineOperation( {
		id: 'object.setHidden',
		label: 'Hide Objects',
		undoable: true,
		available: needsViewer,
		run: ( project, { ids, hidden = true }: { ids?: Ids, hidden?: boolean } ) => setHidden( project, ids, hidden ),
	} ),
	/** Makes every object visible again. Models hidden in the project stay hidden. */
	showAll: defineOperation( {
		id: 'object.showAll',
		label: 'Show All',
		undoable: true,
		available: needsViewer,
		run: ( project ) => showAll( project ),
	} ),
	/** Hides every object. */
	hideAll: defineOperation( {
		id: 'object.hideAll',
		label: 'Hide All',
		undoable: true,
		available: needsViewer,
		run: ( project ) => hideAll( project ),
	} ),
	/** Hides everything except these objects. */
	isolate: defineOperation( {
		id: 'object.isolate',
		label: 'Isolate',
		undoable: true,
		available: needsViewer,
		run: ( project, { ids }: { ids?: Ids } = {} ) => isolate( project, ids ),
	} ),
	/** Paints objects with one colour, and remembers it in the project. */
	setColor: defineOperation( {
		id: 'object.setColor',
		label: 'Set Color',
		undoable: true,
		available: needsViewer,
		run: ( project, { ids, color }: { ids?: Ids, color: string } ) => setColor( project, ids, color ),
	} ),
	/** Removes every colour set with `setColor`. */
	clearStyle: defineOperation( {
		id: 'object.clearStyle',
		label: 'Clear Colors',
		undoable: true,
		run: ( project ) => clearStyle( project ),
	} ),
	/** Changes the selection: set replaces it (an empty list clears it), add adds, remove takes out. */
	select: defineOperation( {
		id: 'object.select',
		label: 'Select',
		available: needsViewer,
		run: ( project, { ids, mode = 'set' }: { ids: Ids, mode?: SelectMode } ) => select( project, ids, mode ),
	} ),
	/** Selects every object, or with `on: false` clears the selection. */
	selectAll: defineOperation( {
		id: 'object.selectAll',
		label: 'Select All',
		available: needsViewer,
		run: ( project, { on = true }: { on?: boolean } = {} ) => selectAll( project, on ),
	} ),
	/** Selects every element of one IFC class, such as IfcWindow, in the live files. */
	selectByClass: defineOperation( {
		id: 'object.selectByClass',
		label: 'Select By Class',
		available: needsViewer,
		run: ( project, { ifcClass }: { ifcClass: string } ) => selectByClass( project, ifcClass ),
	} ),
	/** Shows, selects and frames the element with this GlobalId. */
	reveal: defineOperation( {
		id: 'object.reveal',
		label: 'Reveal GlobalId',
		available: needsViewer,
		run: ( project, { guid }: { guid: string } ) => reveal( project, guid ),
	} ),
	/** Makes an object the active one, as a click does: panels such as Properties follow it. The selection does not change. */
	setActive: defineOperation( {
		id: 'object.setActive',
		label: 'Set Active Object',
		available: needsViewer,
		run: ( project, { pick }: { pick: Pick } ) => setActive( project, pick ),
	} ),
} );
