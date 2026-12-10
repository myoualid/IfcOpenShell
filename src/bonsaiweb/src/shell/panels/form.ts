// This file was generated with the assistance of an AI coding tool.
//
// The origin fields (x, y, z and the angle to north) of the Federation
// panel and the survey point dialog.

import { numberInput } from '@aeco-dev/gui';

function numberField( step: number, width: string ): HTMLInputElement {

	const input = numberInput( 0, step );
	input.style.width = width;
	return input;

}

/**
 * x, y, z and north. `hold` is true while the user types, so a redraw from
 * the context does not overwrite the field being edited; `seed` is what the
 * fields were last filled from.
 */
export interface OriginFields {
	x: HTMLInputElement;
	y: HTMLInputElement;
	z: HTMLInputElement;
	north: HTMLInputElement;
	hold: boolean;
	seed: string;
}

export function originFields( onEdit: ( fields: OriginFields ) => void ): OriginFields {

	const fields: OriginFields = {
		x: numberField( 0.01, '100%' ),
		y: numberField( 0.01, '100%' ),
		z: numberField( 0.01, '100%' ),
		north: numberField( 0.1, '6rem' ),
		hold: false,
		seed: '',
	};
	for ( const input of [ fields.x, fields.y, fields.z, fields.north ] ) {

		input.addEventListener( 'input', () => {

			fields.hold = true;
			onEdit( fields );

		} );

	}

	return fields;

}

export function fillOrigin( fields: OriginFields, xyz: readonly number[], north: number ): void {

	fields.x.value = ( xyz[ 0 ] ?? 0 ).toFixed( 4 );
	fields.y.value = ( xyz[ 1 ] ?? 0 ).toFixed( 4 );
	fields.z.value = ( xyz[ 2 ] ?? 0 ).toFixed( 4 );
	fields.north.value = north.toFixed( 2 );

}

/** What the fields hold as typed, or null while one is not yet a number. */
export function readOrigin( fields: OriginFields ): { xyz: [ number, number, number ], rzDeg: number } | null {

	const [ x, y, z, north ] = [ fields.x, fields.y, fields.z, fields.north ].map( ( input ) => input.valueAsNumber ) as [ number, number, number, number ];
	if ( [ x, y, z, north ].some( Number.isNaN ) ) return null;
	return { xyz: [ x, y, z ], rzDeg: north };

}
