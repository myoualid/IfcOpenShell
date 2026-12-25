// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance, File } from '../../core.js';
import * as api from '../../api/material/index.js';
import * as styleApi from '../../api/style/index.js';
import { getMaterial } from '../../util/element.js';
import { calculateUnitScale } from '../../util/unit.js';
import { asEntities, asEntity, asNumber, asString } from '../shared/values.js';
import { contexts } from './bodies.js';

/** One layer of a layer set. */
export interface LayerInfo {
	name: string;
	material: string;
	thickness: number;
}

/** One constituent of a constituent set. */
export interface ConstituentInfo {
	name: string;
	material: string;
	/** the fraction of the element, from 0 to 1, or null */
	fraction: number | null;
}

// MATERIALS

const materialByName = ( file: File, name: string ): EntityInstance | null => file.byType( 'IfcMaterial' ).find( ( item ) => item.get( 'Name' ) === name ) ?? null;

/**
 * The material of a name: the one of the file, else a new one.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType, materialNamed, setOf } from 'ifcopenshell/toolkit/model';
 * import * as materialApi from 'ifcopenshell/api/material';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200' } );
 * materialApi.addLayer( ifc, setOf( type )!, materialNamed( ifc, 'Plaster' ) );
 * ```
 */
export function materialNamed( file: File, name: string ): EntityInstance {

	return materialByName( file, name ) ?? api.addMaterial( file, { name, category: '' } );

}

/** The surface colour of a material, from its style. @internal */
export function colorOf( material: EntityInstance ): [ number, number, number ] | null {

	for ( const definition of asEntities( material.get( 'HasRepresentation' ) ) ) {

		for ( const representation of asEntities( definition.get( 'Representations' ) ) ) {

			for ( const item of asEntities( representation.get( 'Items' ) ) ) {

				for ( const style of asEntities( item.get( 'Styles' ) ) ) {

					for ( const part of asEntities( style.get( 'Styles' ) ) ) {

						const colour = asEntity( part.get( 'SurfaceColour' ) );
						if ( colour ) return [ asNumber( colour.get( 'Red' ), 0 ), asNumber( colour.get( 'Green' ), 0 ), asNumber( colour.get( 'Blue' ), 0 ) ];

					}

				}

			}

		}

	}

	return null;

}

/**
 * Sets the colour of a material: a surface style that a viewer shows on the
 * elements of the material.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { setMaterialColor } from 'ifcopenshell/toolkit/model';
 * import * as materialApi from 'ifcopenshell/api/material';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const oak = materialApi.addMaterial( ifc, { name: 'Oak', category: 'wood' } );
 * setMaterialColor( ifc, oak, [ 0.7, 0.55, 0.35 ] );
 * ```
 */
export function setMaterialColor( file: File, material: EntityInstance, [ red, green, blue ]: [ number, number, number ] ): void {

	for ( const definition of asEntities( material.get( 'HasRepresentation' ) ) ) file.remove( definition );
	const style = styleApi.addStyle( file, { name: asString( material.get( 'Name' ) ) } );
	styleApi.addSurfaceStyle( file, style, { ifcClass: 'IfcSurfaceStyleShading', attributes: { SurfaceColour: { Name: null, Red: red, Green: green, Blue: blue }, Transparency: 0 } } );
	styleApi.assignMaterialStyle( file, material, style, contexts( file ).body );

}

/**
 * The material set of a type (layers, profiles or constituents), or null.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType, setOf } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200' } );
 * console.log( setOf( type )?.isA() );   // 'IfcMaterialLayerSet'
 * ```
 */
export const setOf = ( type: EntityInstance ): EntityInstance | null => asEntity( getMaterial( type, { shouldSkipUsage: true } ) );

/**
 * The layers of a material set, outside first; none for another set.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addType, layersOf, setOf } from 'ifcopenshell/toolkit/model';
 * import * as materialApi from 'ifcopenshell/api/material';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const type = addType( ifc, { ifcClass: 'IfcWallType', name: 'Wall 200' } );
 * materialApi.editLayer( ifc, layersOf( setOf( type ) )[ 0 ]!, { attributes: { LayerThickness: 0.25 } } );
 * ```
 */
export const layersOf = ( set: EntityInstance | null ): EntityInstance[] => ( set?.isA( 'IfcMaterialLayerSet' ) ? asEntities( set.get( 'MaterialLayers' ) ) : [] );

/** @internal */
export const thicknessOf = ( file: File, type: EntityInstance | null ): number => ( type ? layersOf( setOf( type ) ).reduce( ( sum, layer ) => sum + asNumber( layer.get( 'LayerThickness' ), 0 ), 0 ) * calculateUnitScale( file ) : 0.2 );

/** Gives a product a material by name: the file's material of that name, or a new one with the colour. @internal */
export function giveMaterial( file: File, product: EntityInstance, name: string, color?: [ number, number, number ] ): void {

	const found = materialByName( file, name );
	const material = found ?? api.addMaterial( file, { name, category: '' } );
	if ( color && ( ! found || ! colorOf( found ) ) ) setMaterialColor( file, material, color );
	api.assignMaterial( file, [ product ], { type: 'IfcMaterial', material } );

}
