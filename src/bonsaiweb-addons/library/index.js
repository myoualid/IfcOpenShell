// This file was generated with the assistance of an AI coding tool.
//
// Library: the IFC Library Editor. Type libraries, materials, profiles and
// parametric types, with site equipment import. The library is a working
// copy, tool.Library.library().
//
// Every library command (core/commands.js) also becomes one operation, named
// after it: `type.create` → library.typeCreate, `layer.edit` →
// library.layerEdit. Each takes one argument object and resolves with what
// the library command gives, or rejects with a BonsaiError:
//
//   await bonsai.ops.run( 'library.layerEdit', { args: { layer: 42, thickness: 0.25 } } );

import { Operation, definePlugin, typed } from '@aeco-dev/bonsaiweb';
import operations from './operations.js';
import params from './params.js';
import { COMMANDS, operatorId } from './core/commands.js';
import { LibraryTool } from './tool.js';

// The operation of one library command. Each one has the type
// LibraryCommandArgs; its description names the arguments of the command.
function commandOperator( name, command ) {

	/**
	 * @typedef {object} LibraryCommandArgs
	 * @property {object} [args={}] The arguments of the library command, as its description gives them.
	 */
	return class LibraryCommand extends Operation {

		static id = `library.${ operatorId( name ).replace( /^./, ( c ) => c.toLowerCase() ) }`;
		static label = command.label;
		static description = `${ command.label }. ${ command.mutates ? 'Changes the library.' : 'Reads the library.' } ${ command.args ? `Its arguments: ${ command.args }.` : 'No arguments.' }`;
		static kind = command.mutates ? 'action' : 'query';

		poll( args, { tool } ) {

			return Boolean( tool.Library.library().active() );

		}

		/** @param {LibraryCommandArgs} args @param {import('@aeco-dev/bonsaiweb').OperationContext} context */
		execute( { args }, { tool } ) {

			return tool.Library.library().run( name, args );

		}

	};

}

export default definePlugin( {
	id: 'library',
	name: 'Library',
	version: '0.1.0',
	description: 'The IFC Library Editor: type libraries, materials, profiles and parametric types, with site equipment import.',
	operations: typed( [ ...Object.entries( COMMANDS ).map( ( [ name, command ] ) => commandOperator( name, command ) ), ...operations ], params ),
	// One library per session: tool.Library makes it, and it is released
	// with the session.
	tools: { Library: LibraryTool },
	setup( bonsai ) {

		const library = bonsai.tool.Library.library();
		return () => library.dispose();

	},
	ui: () => import( './ui.js' ),
	ribbon: {
		tab: 'Library',
		groups: [
			{ name: 'Library', buttons: [
				{ panel: 'library-browser-panel', label: 'Panels', icon: 'category' },
				{ operation: 'library.new', label: 'New', icon: 'note_add' },
				{ operation: 'library.fromModel', label: 'From model', icon: 'input' },
				{ action: 'library.open', label: 'Open', icon: 'folder_open' },
				{ operation: 'library.save', label: 'Save', icon: 'download' },
			] },
			{ name: 'Edit', buttons: [
				{ operation: 'library.editType', label: 'Edit type', icon: 'design_services' },
				{ operation: 'library.finish', label: 'Load in', icon: 'publish' },
				{ operation: 'library.cancel', label: 'Discard', icon: 'close' },
				{ action: 'undo', label: 'Undo', icon: 'undo' },
				{ action: 'redo', label: 'Redo', icon: 'redo' },
			] },
			{ name: 'Exchange', buttons: [
				{ action: 'library.import', label: 'Import', icon: 'library_add' },
				{ action: 'library.compare', label: 'Compare', icon: 'compare' },
				{ action: 'library.importEquipment', label: 'Equipment', icon: 'construction' },
				{ operation: 'library.check', label: 'Check', icon: 'fact_check' },
			] },
			{ name: 'View', buttons: [
				{ operation: 'library.preview', label: 'Rebuild', icon: 'refresh' },
				{ operation: 'view.frame', label: 'Focus', icon: 'center_focus_strong' },
				{ operation: 'view.fit', label: 'View all', icon: 'zoom_out_map' },
			] },
		],
	},
} );
