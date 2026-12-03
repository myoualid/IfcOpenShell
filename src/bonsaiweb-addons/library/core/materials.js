// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Materials, their surface styles, and material sets: layer sets (walls,
// slabs, roofs), profile sets (beams, columns, members) and constituent sets
// (windows, doors). Assignment to types and layer set usages of occurrences.

import * as MaterialAPI from 'ifcopenshell/api/material';
import * as StyleAPI from 'ifcopenshell/api/style';
import * as ElementUtil from 'ifcopenshell/util/element';
import { tool } from '@aeco-dev/bonsaiweb';

import { byType, inverse, need, ref } from './graph.js';
import { bodyContext } from './contexts.js';

const { Element } = tool;

const SET_ITEMS = {
	IfcMaterialLayerSet: 'MaterialLayers',
	IfcMaterialProfileSet: 'MaterialProfiles',
	IfcMaterialConstituentSet: 'MaterialConstituents',
	IfcMaterialList: 'Materials',
};

// --- Colours --------------------------------------------------------------------

function surfaceStyleOf( file, material ) {

	for ( const definition of Element.get( material, 'HasRepresentation' ) ?? [] ) {

		for ( const representation of definition.Representations ?? [] ) {

			for ( const item of representation.Items ?? [] ) {

				for ( const style of item.Styles ?? [] ) {

					const surface = style.isA( 'IfcPresentationStyleAssignment' ) ? style.Styles?.find( ( s ) => s.isA( 'IfcSurfaceStyle' ) ) : style;
					if ( surface?.isA( 'IfcSurfaceStyle' ) ) return surface;

				}

			}

		}

	}

	return null;

}

function shadingOf( style ) {

	return style?.Styles?.find( ( s ) => s.isA( 'IfcSurfaceStyleShading' ) ) ?? null;

}

/** { colour: [r, g, b] (0–1), transparency } of a material, or null. */
export function materialColour( file, material ) {

	const shading = shadingOf( surfaceStyleOf( file, material ) );
	if ( ! shading ) return null;
	const c = shading.SurfaceColour;
	return { colour: [ c.Red, c.Green, c.Blue ], transparency: Element.get( shading, 'Transparency' ) ?? 0, style: shading.id() };

}

export function setMaterialColour( file, material, { colour, transparency = 0 } ) {

	const [ Red, Green, Blue ] = colour;
	let style = surfaceStyleOf( file, material );
	if ( ! style ) {

		style = StyleAPI.addStyle( file, { name: material.Name } );
		StyleAPI.assignMaterialStyle( file, material, style, bodyContext( file ) );

	}

	let shading = shadingOf( style );
	const colourEntity = file.create( 'IfcColourRgb', { Name: null, Red, Green, Blue } );
	if ( ! shading ) {

		StyleAPI.addSurfaceStyle( file, style, { ifcClass: 'IfcSurfaceStyleShading', attributes: { SurfaceColour: { Name: null, Red, Green, Blue } } } );
		shading = shadingOf( style );
		file.remove( colourEntity );

	} else {

		const old = shading.SurfaceColour;
		shading.SurfaceColour = colourEntity;
		if ( inverse( file, old ).length === 0 ) file.remove( old );

	}

	try {

		shading.Transparency = transparency;

	} catch {

		// IFC2X3 shading has no Transparency.
	}

	return shading;

}

// --- Materials ------------------------------------------------------------------

export function listMaterials( file ) {

	return byType( file, 'IfcMaterial' ).map( ( m ) => ( {
		...ref( m ),
		category: Element.get( m, 'Category' ) ?? null,
		description: Element.get( m, 'Description' ) ?? null,
		colour: materialColour( file, m ),
		users: ElementUtil.getElementsByMaterial( file, m )?.length ?? 0,
	} ) );

}

export function createMaterial( file, { name = 'Material', category = null, description = null, colour = null, transparency = 0 } = {} ) {

	const material = MaterialAPI.addMaterial( file, { name, category, description } );
	if ( colour ) setMaterialColour( file, material, { colour, transparency } );
	return material;

}

export function editMaterial( file, material, { name, category, description } = {} ) {

	const attributes = {};
	if ( name !== undefined ) attributes.Name = name;
	if ( category !== undefined ) attributes.Category = category;
	if ( description !== undefined ) attributes.Description = description;
	MaterialAPI.editMaterial( file, material, { attributes } );
	return material;

}

export function copyMaterial( file, material, { name } = {} ) {

	const copy = MaterialAPI.copyMaterial( file, material );
	if ( name ) copy.Name = name;
	return copy;

}

export function removeMaterial( file, material, { force = false } = {} ) {

	const users = inverse( file, material ).filter( ( e ) => ! e.isA( 'IfcMaterialDefinitionRepresentation' ) );
	if ( users.length && ! force ) throw new Error( `${ material.Name } is used ${ users.length } time(s)` );
	MaterialAPI.removeMaterial( file, material );

}

// --- Sets -----------------------------------------------------------------------

function describeItem( file, item ) {

	const out = { ...ref( item ), material: ref( Element.get( item, 'Material' ) ) };
	if ( item.isA( 'IfcMaterialLayer' ) ) {

		Object.assign( out, {
			thickness: item.LayerThickness,
			isVentilated: Element.get( item, 'IsVentilated' ) ?? null,
			category: Element.get( item, 'Category' ) ?? null,
			priority: Element.get( item, 'Priority' ) ?? null,
		} );

	} else if ( item.isA( 'IfcMaterialProfile' ) ) {

		Object.assign( out, { profile: ref( item.Profile ), category: Element.get( item, 'Category' ) ?? null, priority: Element.get( item, 'Priority' ) ?? null } );

	} else if ( item.isA( 'IfcMaterialConstituent' ) ) {

		Object.assign( out, { fraction: Element.get( item, 'Fraction' ) ?? null, category: Element.get( item, 'Category' ) ?? null } );

	}

	return out;

}

export function describeSet( file, set ) {

	const items = ( set[ SET_ITEMS[ set.isA() ] ] ?? [] );
	const out = {
		...ref( set ),
		name: Element.get( set, 'LayerSetName' ) ?? Element.get( set, 'Name' ) ?? null,
		items: items.map( ( item ) => ( item.isA( 'IfcMaterial' ) ? { material: ref( item ) } : describeItem( file, item ) ) ),
		users: inverse( file, set ).filter( ( e ) => e.isA( 'IfcRelAssociatesMaterial' ) || e.isA( 'IfcMaterialUsageDefinition' ) || e.isA( 'IfcMaterialLayerSetUsage' ) ).length,
	};
	if ( set.isA( 'IfcMaterialLayerSet' ) ) out.totalThickness = items.reduce( ( sum, l ) => sum + ( l.LayerThickness ?? 0 ), 0 );
	return out;

}

export function listMaterialSets( file ) {

	return Object.keys( SET_ITEMS ).flatMap( ( cls ) => byType( file, cls ) ).map( ( set ) => describeSet( file, set ) );

}

export function createSet( file, { setType = 'IfcMaterialLayerSet', name = null } = {} ) {

	if ( ! SET_ITEMS[ setType ] ) throw new Error( `${ setType } is not a material set class` );
	return MaterialAPI.addMaterialSet( file, { name, setType } );

}

export function renameSet( file, set, name ) {

	if ( set.isA( 'IfcMaterialLayerSet' ) ) set.LayerSetName = name;
	else set.Name = name;
	return set;

}

export function addLayer( file, set, { material, thickness = null, name = null, isVentilated = null, category = null, priority = null } ) {

	const layer = MaterialAPI.addLayer( file, set, need( file, material, 'IfcMaterial' ) );
	editLayer( file, layer, { thickness, name, isVentilated, category, priority } );
	return layer;

}

export function editLayer( file, layer, { material, thickness, name, isVentilated, category, priority } = {} ) {

	if ( material != null ) layer.Material = need( file, material, 'IfcMaterial' );
	if ( thickness != null ) layer.LayerThickness = Number( thickness );
	if ( name !== undefined && name !== null ) layer.Name = name;
	if ( isVentilated != null ) layer.IsVentilated = isVentilated;
	if ( category != null ) layer.Category = category;
	if ( priority != null ) layer.Priority = priority;
	return layer;

}

export function addSetProfile( file, set, { material = null, profile = null, name = null } ) {

	return MaterialAPI.addProfile( file, set, {
		material: material ? need( file, material, 'IfcMaterial' ) : null,
		profile: profile ? need( file, profile, 'IfcProfileDef' ) : null,
		name,
	} );

}

export function editSetProfile( file, item, { material, profile, name } = {} ) {

	if ( material != null ) item.Material = need( file, material, 'IfcMaterial' );
	if ( profile != null ) item.Profile = need( file, profile, 'IfcProfileDef' );
	if ( name != null ) item.Name = name;
	return item;

}

export function addConstituent( file, set, { material, name = null, fraction = null, category = null } ) {

	const item = MaterialAPI.addConstituent( file, set, need( file, material, 'IfcMaterial' ), { name } );
	editConstituent( file, item, { fraction, category } );
	return item;

}

export function editConstituent( file, item, { material, name, fraction, category } = {} ) {

	if ( material != null ) item.Material = need( file, material, 'IfcMaterial' );
	if ( name != null ) item.Name = name;
	if ( fraction != null ) item.Fraction = Number( fraction );
	if ( category != null ) item.Category = category;
	return item;

}

/** Remove a layer, set profile or constituent from its set. */
export function removeSetItem( file, set, item ) {

	const key = SET_ITEMS[ set.isA() ];
	set[ key ] = set[ key ].filter( ( e ) => e.id() !== item.id() );
	if ( inverse( file, item ).length === 0 ) file.remove( item );

}

/** Move a set item by `delta` places (layer order matters: exterior first). */
export function moveSetItem( file, set, item, delta ) {

	const key = SET_ITEMS[ set.isA() ];
	const list = [ ...set[ key ] ];
	const from = list.findIndex( ( e ) => e.id() === item.id() );
	if ( from < 0 ) throw new Error( 'Item is not in this set' );
	const to = Math.max( 0, Math.min( list.length - 1, from + delta ) );
	list.splice( to, 0, list.splice( from, 1 )[ 0 ] );
	set[ key ] = list;
	return to;

}

export function removeSet( file, set, { force = false } = {} ) {

	const users = inverse( file, set ).filter( ( e ) => e.isA( 'IfcRelAssociatesMaterial' ) );
	if ( users.length && ! force ) throw new Error( `The set is assigned ${ users.length } time(s)` );
	MaterialAPI.removeMaterialSet( file, set );

}

// --- Assignment -----------------------------------------------------------------

function assignmentType( material ) {

	for ( const cls of [ 'IfcMaterialLayerSet', 'IfcMaterialProfileSet', 'IfcMaterialConstituentSet', 'IfcMaterialList', 'IfcMaterial' ] ) {

		if ( material.isA( cls ) ) return cls;

	}

	throw new Error( `${ material.isA() } cannot be assigned` );

}

/** Assign a material or set to types or occurrences, replacing what they had. */
export function assignMaterial( file, products, material ) {

	const targets = products.map( ( p ) => need( file, p ) );
	const withMaterial = targets.filter( ( p ) => ElementUtil.getMaterial( p, { shouldSkipUsage: true } ) );
	if ( withMaterial.length ) MaterialAPI.unassignMaterial( file, withMaterial );
	if ( ! material ) return null;
	return MaterialAPI.assignMaterial( file, targets, { type: assignmentType( material ), material } );

}

/** What a type or occurrence carries: a material, a set, or a set usage. */
export function materialOf( file, product ) {

	const material = ElementUtil.getMaterial( product );
	if ( ! material ) return null;
	if ( material.isA( 'IfcMaterial' ) ) return { kind: 'material', ...ref( material ), colour: materialColour( file, material ) };
	if ( material.isA( 'IfcMaterialLayerSetUsage' ) ) {

		return {
			kind: 'usage', ...ref( material ),
			direction: material.LayerSetDirection, sense: material.DirectionSense, offset: material.OffsetFromReferenceLine,
			set: describeSet( file, material.ForLayerSet ),
		};

	}

	if ( material.isA( 'IfcMaterialProfileSetUsage' ) ) return { kind: 'usage', ...ref( material ), cardinalPoint: Element.get( material, 'CardinalPoint' ), set: describeSet( file, material.ForProfileSet ) };
	return { kind: 'set', ...describeSet( file, material ) };

}

/** Layer set usage of an occurrence: direction, sense, offset from the reference line. */
export function editLayerUsage( file, usage, { direction, sense, offset } = {} ) {

	const attributes = {};
	if ( direction != null ) attributes.LayerSetDirection = direction;
	if ( sense != null ) attributes.DirectionSense = sense;
	if ( offset != null ) attributes.OffsetFromReferenceLine = Number( offset );
	MaterialAPI.editLayerUsage( file, usage, { attributes } );
	return usage;

}

export function editProfileUsage( file, usage, { cardinalPoint } = {} ) {

	if ( cardinalPoint != null ) MaterialAPI.editProfileUsage( file, usage, { attributes: { CardinalPoint: cardinalPoint } } );
	return usage;

}
