// This file was generated with the assistance of an AI coding tool.
//
// The form pieces the built-in panels share: a row, a control with a
// tooltip, a labelled control, and the origin fields (x, y, z and the angle
// to north) of the Project panel and the survey point dialog.

import { InputNumber, StackPanel, Text, Tooltip } from '../gui.js';
import type { Control } from '../gui.js';

export function row( ...children: Control[] ): Control {

	return new StackPanel( { isVertical: false } )
		.gap( '0.5rem' )
		.setStyle( 'alignItems', [ 'center' ] )
		.setStyle( 'flexWrap', [ 'wrap' ] )
		.add( ...children );

}

export function hint<T extends Control>( control: T, text: string ): T {

	new Tooltip( text ).attachTo( control );
	return control;

}

/** A caption above a control. Label a control once: each tip adds a tooltip. */
export function labeled( label: string, control: Control, tip?: string ): Control {

	const caption = new Text( label ).setStyle( 'fontSize', [ '0.7rem' ] );
	if ( tip ) hint( control, tip );
	return new StackPanel( { isVertical: true } )
		.gap( '0.15rem' )
		.setStyle( 'flex', [ '1' ] )
		.setStyle( 'minWidth', [ '4.25rem' ] )
		.add( caption, control );

}

function numberField( precision: number, nudge: number, width: string ): InputNumber {

	const input = new InputNumber( 0 ).setPrecision( precision ).setStep( 1 ).setNudge( nudge );
	input.setValue( 0 );
	input.setStyle( 'width', [ width ] );
	return input;

}

/**
 * x, y, z and north. `hold` is true while the user types, so a redraw from
 * the project does not overwrite the field being edited; `seed` is what the
 * fields were last filled from.
 */
export interface OriginFields {
	x: InputNumber;
	y: InputNumber;
	z: InputNumber;
	north: InputNumber;
	hold: boolean;
	seed: string;
}

export function originFields( onEdit: ( fields: OriginFields ) => void ): OriginFields {

	const fields: OriginFields = {
		x: numberField( 4, 0.01, '100%' ),
		y: numberField( 4, 0.01, '100%' ),
		z: numberField( 4, 0.01, '100%' ),
		north: numberField( 2, 0.1, '6rem' ),
		hold: false,
		seed: '',
	};
	for ( const input of [ fields.x, fields.y, fields.z, fields.north ] ) {

		input.dom.addEventListener( 'input', () => {

			fields.hold = true;
			onEdit( fields );

		} );
		input.onChange( () => onEdit( fields ) );

	}

	return fields;

}

export function fillOrigin( fields: OriginFields, xyz: readonly number[], north: number ): void {

	fields.x.setValue( xyz[ 0 ] ?? 0 );
	fields.y.setValue( xyz[ 1 ] ?? 0 );
	fields.z.setValue( xyz[ 2 ] ?? 0 );
	fields.north.setValue( north );

}

/** What the fields hold as typed, or null while one is not yet a number. */
export function readOrigin( fields: OriginFields ): { xyz: [ number, number, number ], rzDeg: number } | null {

	const numbers = [ fields.x, fields.y, fields.z, fields.north ].map( ( input ) => {

		const raw = input.dom.value.trim();
		if ( raw === '' || raw === '-' || raw === '.' || raw === '-.' ) return null;
		const n = Number( raw );
		return Number.isFinite( n ) ? n : null;

	} );
	const [ x, y, z, north ] = numbers;
	if ( x == null || y == null || z == null || north == null ) return null;
	return { xyz: [ x, y, z ], rzDeg: north };

}

/** A button made of an icon, which does not pass its click to the row under it. */
export function iconButton<T extends { onClick( fn: ( event?: Event ) => void ): unknown, setTooltip( text: string ): unknown, setStyle( name: string, values: string[] ): unknown }>( button: T, tooltip: string, onClick: () => void ): T {

	button.setTooltip( tooltip );
	button.setStyle( 'cursor', [ 'pointer' ] );
	button.onClick( ( event ) => {

		event?.preventDefault();
		event?.stopPropagation();
		onClick();

	} );
	return button;

}
