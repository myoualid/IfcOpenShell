// This file was generated with the assistance of an AI coding tool.

// The terminal.* operations.

import { BonsaiError, Operation } from '@aeco-dev/bonsaiweb';

/**
 * @typedef {object} TerminalNewArgs
 * @property {string} [name] the tab title
 */
class TerminalNew extends Operation {

	static id = 'terminal.new';
	static label = 'New Terminal';
	static description = 'Open a new terminal session and make it the active one. Returns the session.';

	/** @param {TerminalNewArgs} args */
	execute( { name }, { tool } ) {

		const session = tool.Terminal.create( name );
		tool.Terminal.setActive( session.guid );
		return { guid: session.guid, name: session.name };

	}

}

/**
 * @typedef {object} TerminalActivateArgs
 * @property {string} terminalGuid a terminal id
 */
class TerminalActivate extends Operation {

	static id = 'terminal.activate';
	static label = 'Activate Terminal';
	static description = 'Make a terminal session the active one, the one commands run in by default.';

	/** @param {TerminalActivateArgs} args */
	poll( { terminalGuid }, { tool } ) {

		return Boolean( tool.Terminal.get( terminalGuid ) ) || 'no such terminal';

	}

	/** @param {TerminalActivateArgs} args */
	execute( { terminalGuid }, { tool } ) {

		tool.Terminal.setActive( terminalGuid );

	}

}

/**
 * @typedef {object} TerminalExecuteArgs
 * @property {string} command JavaScript, or a command line such as "view.look TOP"
 * @property {string} [terminalGuid] a terminal id. Leave out for the active one.
 */
class TerminalExecute extends Operation {

	static id = 'terminal.execute';
	static label = 'Execute Terminal Command';
	static description = 'Run JavaScript, or a command line such as "view.look TOP", against the live session. With no terminal it opens one. Returns { success, output }.';

	/** @param {TerminalExecuteArgs} args */
	poll( { terminalGuid, command }, { tool } ) {

		if ( terminalGuid && ! tool.Terminal.get( terminalGuid ) ) return `no terminal ${ terminalGuid }`;
		return Boolean( String( command ?? '' ).trim() ) || 'a command is required';

	}

	/** @param {TerminalExecuteArgs} args */
	async execute( { command, terminalGuid }, { tool } ) {

		let session = tool.Terminal.get( terminalGuid || tool.Terminal.active() ) ?? tool.Terminal.list()[ 0 ] ?? null;
		if ( ! session ) {

			session = tool.Terminal.create();
			tool.Terminal.setActive( session.guid );

		}

		const code = String( command ).trim();
		const result = await tool.Terminal.runCode( code, session.vars ??= {} );
		const output = tool.Terminal.format( result );
		tool.Terminal.append( session.guid, code, output, result.success );
		if ( ! result.success ) throw new BonsaiError( 'FAILED', output );
		return { success: true, output };

	}

}

/**
 * @typedef {object} TerminalClearArgs
 * @property {string} [terminalGuid] a terminal id. Leave out for the active one.
 */
class TerminalClear extends Operation {

	static id = 'terminal.clear';
	static label = 'Clear Terminal';
	static description = 'Erase the history of a terminal session.';

	/** @param {TerminalClearArgs} args */
	poll( { terminalGuid }, { tool } ) {

		return Boolean( tool.Terminal.get( ( terminalGuid || tool.Terminal.active() ) ) ) || 'no such terminal';

	}

	/** @param {TerminalClearArgs} args */
	execute( { terminalGuid }, { tool } ) {

		tool.Terminal.clear( ( terminalGuid || tool.Terminal.active() ) );

	}

}

/**
 * @typedef {object} TerminalCloseArgs
 * @property {string} [terminalGuid] a terminal id. Leave out for the active one.
 */
class TerminalClose extends Operation {

	static id = 'terminal.close';
	static label = 'Close Terminal';
	static description = 'Close a terminal session.';

	/** @param {TerminalCloseArgs} args */
	execute( { terminalGuid }, { tool } ) {

		const guid = ( terminalGuid || tool.Terminal.active() );
		if ( ! tool.Terminal.remove( guid ) ) throw new BonsaiError( 'NOT_FOUND', 'no such terminal' );

	}

}

export default [ TerminalNew, TerminalActivate, TerminalExecute, TerminalClear, TerminalClose ];
