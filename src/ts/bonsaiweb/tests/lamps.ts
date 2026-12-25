// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from 'ifcopenshell/core';
import { getCurve, updateFallbackPosition } from 'ifcopenshell/api/alignment';
import { addWallRepresentation, assignRepresentation } from 'ifcopenshell/api/geometry';
import { createEntity } from 'ifcopenshell/api/root';
import { assignContainer } from 'ifcopenshell/api/spatial';
import { getContext } from 'ifcopenshell/util/representation';
import { calculateUnitScale } from 'ifcopenshell/util/unit';

export interface Lamps { from: number; to: number; every: number; beside: number }

/** Puts lamps along a road, in metres. They stand on its line, so they move when the road does. */
export function addLamps( file: File, road: EntityInstance, site: EntityInstance, { from, to, every, beside }: Lamps ): EntityInstance[] {

	const body = getContext( file, 'Model', { subcontext: 'Body', targetView: 'MODEL_VIEW' } )!;
	const unit = calculateUnitScale( file );
	const lamps: EntityInstance[] = [];
	for ( let along = from; along <= to; along += every ) {

		const lamp = createEntity( file, { ifcClass: 'IfcLightFixture', name: `Lamp ${ along }` } );
		const point = file.create( 'IfcPointByDistanceExpression', {
			DistanceAlong: file.create( 'IfcLengthMeasure', [ along / unit ] ), OffsetLateral: beside / unit, BasisCurve: getCurve( road ),
		} );
		const place = file.create( 'IfcLinearPlacement', { RelativePlacement: file.create( 'IfcAxis2PlacementLinear', { Location: point } ) } );
		updateFallbackPosition( file, place );
		lamp.set( 'ObjectPlacement', place );
		assignRepresentation( file, lamp, addWallRepresentation( file, body, { length: 0.2, height: 6, thickness: 0.2 } ) );
		lamps.push( lamp );

	}

	assignContainer( file, lamps, site );
	return lamps;

}
