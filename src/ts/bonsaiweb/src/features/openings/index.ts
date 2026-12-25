// This file was generated with the assistance of an AI coding tool.

import { addFilling, addType, getElement } from 'ifcopenshell/toolkit/model';
import type { Action, App, Feature, ToolEvent } from '../../core/feature.js';
import { maybe, number, text } from '../../core/input.js';
import { find, get } from '../../model/find.js';
import { spotTool } from '../../tools/spot.js';

/** The action of a click on a wall: the middle of the door or the window goes there. */
function putIn( app: App, action: string, width: number, { on }: ToolEvent ): void {

	const wall = on && find( app.session.file, on.id );
	if ( ! on || ! wall?.isA( 'IfcWall' ) ) throw new Error( 'Click a wall' );
	const { start, end } = getElement( app.session.file, wall );
	const [ x, y ] = [ end![ 0 ] - start![ 0 ], end![ 1 ] - start![ 1 ] ];
	const along = ( ( on.at[ 0 ] - start![ 0 ] ) * x + ( on.at[ 1 ] - start![ 1 ] ) * y ) / Math.hypot( x, y );
	app.run( action, { wall: on.id, offset: Math.max( along - width / 2, 0 ) } );

}

const opening = ( { kind, words, width, height, key, icon }: { kind: 'Door' | 'Window', words: string, width: number, height: number, key: string, icon: string } ): Action[] => {

	const id = kind.toLowerCase();
	const tool = spotTool( id, 'Click a wall', ( app, spot ) => putIn( app, `add-${ id }`, width, spot ) );
	return [ {
		id: `add-${ id }`,
		about: `Cuts an opening in a wall and puts ${ words } in it. Gives its id.`,
		input: { wall: text( 'The id of the wall' ), offset: number( `From the start of the wall to the ${ id }, in metres` ), width: maybe( number( `In metres. ${ width } when you leave it out` ) ), height: maybe( number( `In metres. ${ height } when you leave it out` ) ) },
		run: ( { session }, { wall, offset, width: w = width, height: h = height } ) => session.edit( `Add ${ words }`, ( file ) => {

			const [ ifcClass, name ] = [ `Ifc${ kind }Type`, `${ kind } ${ Math.round( w * 1000 ) } x ${ Math.round( h * 1000 ) }` ];
			const type = file.byType( ifcClass ).find( ( { Name } ) => Name === name ) ?? addType( file, { ifcClass, name, opening: { width: w, height: h } } );
			return addFilling( file, { type, wall: get( file, wall ), offset } ).GlobalId;

		} ),
	}, { id, label: kind, key, text: true, icon, run: ( app ) => { app.tool.value = { tool, state: tool.start }; }, isOn: ( app ) => app.tool.value?.tool === tool } ];

};

export const openings: Feature = {
	actions: [
		...opening( { kind: 'Door', words: 'a door', width: 0.9, height: 2.1, key: '3', icon: '<svg viewBox="0 0 24 24"><path d="M6 21V3H18V21"/><path d="M3 21H21M14.8 12V13"/></svg>' } ),
		...opening( { kind: 'Window', words: 'a window', width: 1.2, height: 1.2, key: '4', icon: '<svg viewBox="0 0 24 24"><path d="M4.5 4H19.5V19H4.5Z"/><path d="M12 4V19M3 19H21"/></svg>' } ),
	],
};
