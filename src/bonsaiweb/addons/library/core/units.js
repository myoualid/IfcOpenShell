// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Project length unit. unitScale(file) is metres per project unit (0.001 for
// a millimetre project), as ifcopenshell.util.unit.calculate_unit_scale.

import * as UnitUtil from 'ifcopenshell/util/unit';

const cache = new WeakMap();

export function unitScale( file ) {

	if ( cache.has( file ) ) return cache.get( file );
	let scale;
	try {

		scale = UnitUtil.calculateUnitScale( file ) || 1;

	} catch {

		scale = 1;

	}

	cache.set( file, scale );
	return scale;

}

export const toProject = ( file, metres ) => metres / unitScale( file );
export const toMetres = ( file, value ) => value * unitScale( file );
