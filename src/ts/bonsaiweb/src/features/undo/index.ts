// This file was generated with the assistance of an AI coding tool.

import type { Feature } from '../../core/feature.js';

export const undo: Feature = {
	actions: [
		{ id: 'undo', label: 'Undo', icon: 'undo', split: true, key: 'Ctrl+z', run: ( { session } ) => session.undo(), isEnabled: ( { session } ) => session.steps.length > 0 },
		{ id: 'redo', label: 'Redo', icon: 'redo', key: 'Ctrl+y', run: ( { session } ) => session.redo(), isEnabled: ( { session } ) => session.undone.length > 0 },
	],
};
