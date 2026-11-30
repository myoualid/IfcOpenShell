// This file was generated with the assistance of an AI coding tool.

// Session settings: how the next models are converted, and the snapshot
// defaults. Not saved in the project.

import { Command } from '../../core/commands.js';
import { SNAPSHOT_SIZES } from '../../services/viewer.js';

class SettingsSetGeometry extends Command {

	static id = 'settings.setGeometry';
	static label = 'Set Geometry';
	static description = 'Choose how the next models are converted. Models already loaded do not change. Returns the options now in force.';
	static params = [ {
		name: 'options',
		type: 'object',
		description: 'The conversion keys to change.',
		properties: {
			kernel: { type: 'string', description: 'geometry library' },
			thread: { type: 'string', description: 'auto, worker or main' },
			delivery: { type: 'string', description: 'stream or end' },
		},
	} ];

	execute() {

		const applied = this.bonsai.converter.configure( this.options ?? {} );
		this.bonsai.state.setSession( { geometry: applied } );
		return applied;

	}

}

class SettingsSetSnapshot extends Command {

	static id = 'settings.setSnapshot';
	static label = 'Snapshot Settings';
	static description = 'Choose the size and background that viewer.snapshot uses when it is called without options.';
	static params = [
		{ name: 'size', type: 'enum', options: Object.keys( SNAPSHOT_SIZES ), description: 'viewport is the size on screen; the others are in pixels' },
		{ name: 'transparent', type: 'boolean', default: false, description: 'true leaves the background clear' },
	];

	poll() {

		return Object.hasOwn( SNAPSHOT_SIZES, this.size ) || `unknown size "${ this.size }"`;

	}

	execute() {

		this.bonsai.state.setSession( { snapshot: { size: this.size, transparent: Boolean( this.transparent ) } } );

	}

}

export default [ SettingsSetGeometry, SettingsSetSnapshot ];
