// This file was generated with the assistance of an AI coding tool.
//
// What a click in the viewport does.
// One export for each operation, named after its id (pointer.x is pointerX), so a
// bundler keeps only those a page uses.

import type { PointerMode } from '../view/pointer.js';
import * as pointers from '../view/pointer.js';
import { defineOperation, needsViewer } from './operation.js';

/**
 * Chooses what a click does: select, fly, measure a length, or the volume of the selection.
 *
 * @category pointer
 */
export const pointerSet = /* @__PURE__ */ defineOperation( {
	id: 'pointer.set',
	label: 'Set Pointer Mode',
	available: needsViewer,
	run: ( project, { mode }: { mode: PointerMode } ) => pointers.setPointer( project, mode ),
} );
