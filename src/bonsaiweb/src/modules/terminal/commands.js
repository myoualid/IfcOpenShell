// This file was generated with the assistance of an AI coding tool.

// Terminal sessions live in bonsai.terminal. These commands change them and
// emit terminalChanged, { action, guid }; a panel redraws on it, if there
// is one. They run headless.

import { Command, cancelled } from '../../core/commands.js';
import { formatRunOutput, runUserCode } from '../../script/core.js';

const GUID = { name: 'terminalGuid', type: 'string', optional: true, description: 'a terminal id. Leave out for the active one.' };

class TerminalCommand extends Command {

	get terminal() {

		return this.bonsai.terminal;

	}

	get guid() {

		return this.terminalGuid || this.terminal.active();

	}

	changed( action, guid, extra ) {

		this.bonsai.emit( 'terminalChanged', { action, guid, ...extra } );

	}

}

class TerminalNew extends TerminalCommand {

	static id = 'terminal.new';
	static label = 'New Terminal';
	static description = 'Open a new terminal session and make it the active one. Returns the session.';
	static params = [ { name: 'name', type: 'string', optional: true, description: 'the tab title' } ];

	execute() {

		const session = this.terminal.create( this.name );
		this.terminal.setActive( session.guid );
		this.changed( 'created', session.guid );
		return { guid: session.guid, name: session.name };

	}

}

class TerminalActivate extends TerminalCommand {

	static id = 'terminal.activate';
	static label = 'Activate Terminal';
	static description = 'Make a terminal session the active one, the one commands run in by default.';
	static params = [ { name: 'terminalGuid', type: 'string', description: 'a terminal id' } ];

	poll() {

		return Boolean( this.terminal.get( this.terminalGuid ) ) || 'no such terminal';

	}

	execute() {

		this.terminal.setActive( this.terminalGuid );
		this.changed( 'activated', this.terminalGuid );

	}

}

class TerminalExecute extends TerminalCommand {

	static id = 'terminal.execute';
	static label = 'Execute Terminal Command';
	static description = 'Run JavaScript, or a command line such as "viewer.toggleGrid on", against the live session. With no terminal it opens one. Returns { success, output }.';
	static params = [ { name: 'command', type: 'string', description: 'JavaScript, or a command line such as "viewer.toggleGrid on"' }, GUID ];

	poll() {

		if ( this.terminalGuid && ! this.terminal.get( this.terminalGuid ) ) return `no terminal ${ this.terminalGuid }`;
		return Boolean( String( this.command ?? '' ).trim() ) || 'a command is required';

	}

	async execute() {

		let session = this.terminal.get( this.guid ) ?? this.terminal.list()[ 0 ] ?? null;
		if ( ! session ) {

			session = this.terminal.create();
			this.terminal.setActive( session.guid );
			this.changed( 'created', session.guid );

		}

		const command = String( this.command ).trim();
		const result = await runUserCode( this.bonsai, command, { asExpression: true, vars: session.vars ??= {} } );
		const output = formatRunOutput( result );
		this.terminal.append( session.guid, command, output, result.success );
		this.changed( 'output', session.guid, { command, output, success: result.success } );
		return result.success ? { success: true, output } : { status: 'ERROR', message: output };

	}

}

class TerminalClear extends TerminalCommand {

	static id = 'terminal.clear';
	static label = 'Clear Terminal';
	static description = 'Erase the history of a terminal session.';
	static params = [ GUID ];

	poll() {

		return Boolean( this.terminal.get( this.guid ) ) || 'no such terminal';

	}

	execute() {

		this.terminal.clear( this.guid );
		this.changed( 'cleared', this.guid );

	}

}

class TerminalClose extends TerminalCommand {

	static id = 'terminal.close';
	static label = 'Close Terminal';
	static description = 'Close a terminal session.';
	static params = [ GUID ];

	execute() {

		const guid = this.guid;
		if ( ! this.terminal.remove( guid ) ) return cancelled( 'no such terminal' );
		this.changed( 'closed', guid );

	}

}

export default [ TerminalNew, TerminalActivate, TerminalExecute, TerminalClear, TerminalClose ];
