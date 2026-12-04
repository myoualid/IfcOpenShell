// This file was generated with the assistance of an AI coding tool.
//
// The operations on the elements of the models. Without ids, one acts on the selection.
// One export for each operation, named after its id (object.x is objectX), so a
// bundler keeps only those a page uses.

import type { Ids } from '../engine/access.js';
import type { Pick } from '../project/types.js';
import type { SelectMode } from '../object/selection.js';
import * as visibility from '../object/visibility.js';
import * as selection from '../object/selection.js';
import { defineOperation, needsViewer } from './operation.js';

/**
 * Hides or shows objects, and remembers it in the project.
 *
 * @category object
 */
export const objectSetHidden = /* @__PURE__ */ defineOperation( {
	id: 'object.setHidden',
	label: 'Hide Objects',
	undoable: true,
	available: needsViewer,
	run: ( project, { ids, hidden = true }: { ids?: Ids, hidden?: boolean } ) => visibility.setHidden( project, ids, hidden ),
} );

/**
 * Makes every object visible again. Models hidden in the project stay hidden.
 *
 * @category object
 */
export const objectShowAll = /* @__PURE__ */ defineOperation( {
	id: 'object.showAll',
	label: 'Show All',
	undoable: true,
	available: needsViewer,
	run: ( project ) => visibility.showAll( project ),
} );

/**
 * Hides every object.
 *
 * @category object
 */
export const objectHideAll = /* @__PURE__ */ defineOperation( {
	id: 'object.hideAll',
	label: 'Hide All',
	undoable: true,
	available: needsViewer,
	run: ( project ) => visibility.hideAll( project ),
} );

/**
 * Hides everything except these objects.
 *
 * @category object
 */
export const objectIsolate = /* @__PURE__ */ defineOperation( {
	id: 'object.isolate',
	label: 'Isolate',
	undoable: true,
	available: needsViewer,
	run: ( project, { ids }: { ids?: Ids } = {} ) => visibility.isolate( project, ids ),
} );

/**
 * Paints objects with one colour, and remembers it in the project.
 *
 * @category object
 */
export const objectSetColor = /* @__PURE__ */ defineOperation( {
	id: 'object.setColor',
	label: 'Set Color',
	undoable: true,
	available: needsViewer,
	run: ( project, { ids, color }: { ids?: Ids, color: string } ) => visibility.setColor( project, ids, color ),
} );

/**
 * Removes every colour set with `setColor`.
 *
 * @category object
 */
export const objectClearStyle = /* @__PURE__ */ defineOperation( {
	id: 'object.clearStyle',
	label: 'Clear Colors',
	undoable: true,
	run: ( project ) => visibility.clearStyle( project ),
} );

/**
 * Changes the selection: set replaces it (an empty list clears it), add adds, remove takes out.
 *
 * @category object
 */
export const objectSelect = /* @__PURE__ */ defineOperation( {
	id: 'object.select',
	label: 'Select',
	available: needsViewer,
	run: ( project, { ids, mode = 'set' }: { ids: Ids, mode?: SelectMode } ) => selection.select( project, ids, mode ),
} );

/**
 * Selects every object, or with `on: false` clears the selection.
 *
 * @category object
 */
export const objectSelectAll = /* @__PURE__ */ defineOperation( {
	id: 'object.selectAll',
	label: 'Select All',
	available: needsViewer,
	run: ( project, { on = true }: { on?: boolean } = {} ) => selection.selectAll( project, on ),
} );

/**
 * Selects every element of one IFC class, such as IfcWindow, in the live files.
 *
 * @category object
 */
export const objectSelectByClass = /* @__PURE__ */ defineOperation( {
	id: 'object.selectByClass',
	label: 'Select By Class',
	available: needsViewer,
	run: ( project, { ifcClass }: { ifcClass: string } ) => selection.selectByClass( project, ifcClass ),
} );

/**
 * Shows, selects and frames the element with this GlobalId.
 *
 * @category object
 */
export const objectReveal = /* @__PURE__ */ defineOperation( {
	id: 'object.reveal',
	label: 'Reveal GlobalId',
	available: needsViewer,
	run: ( project, { guid }: { guid: string } ) => selection.reveal( project, guid ),
} );

/**
 * Makes an object the active one, as a click does: panels such as Properties follow it. The selection does not change.
 *
 * @category object
 */
export const objectSetActive = /* @__PURE__ */ defineOperation( {
	id: 'object.setActive',
	label: 'Set Active Object',
	available: needsViewer,
	run: ( project, { pick }: { pick: Pick } ) => selection.setActive( project, pick ),
} );
