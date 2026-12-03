// This file was generated with the assistance of an AI coding tool.
//
// The panel of Hello World. Only a shell loads this file; a headless page
// never does. A panel runs operations to change things (this.run) and watches
// the state it shows: it redraws when that part changes. watch() is undone
// by destroy().

import { gui, Panel } from '@aeco-dev/bonsaiweb/full';

const { Button, StackPanel, Text } = gui;

class HelloPanel extends Panel {

	static id = 'hello-world';
	static spec = { group: 'hello', position: 'right', id: 'hello-panel', label: 'Hello', icon: 'waving_hand', title: 'Hello World' };

	constructor( options ) {

		super( options );
		this.count = new Text();
		this.message = new Text( 'Press Greet.' );
		const greet = new Button( 'Greet' );
		greet.dom.addEventListener( 'click', () => this.run( 'helloWorld.greet' ) );
		this.root = new StackPanel( { isVertical: true } ).gap( '0.5rem' ).add( this.count, this.message, greet );

		this.watch( ( state ) => state.session.plugins[ 'hello-world' ]?.message, ( message ) => message && this.message.setValue( message ) );
		this.watch( ( state ) => state.session.models.length, ( count ) => this.count.setValue( `Models: ${ count }` ), { immediate: true } );

	}

}

export default [ HelloPanel ];
