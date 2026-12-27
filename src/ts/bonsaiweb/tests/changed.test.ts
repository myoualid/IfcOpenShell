// This file was generated with the assistance of an AI coding tool.

import { afterAll, beforeAll, expect, it } from 'vitest';
import { addType, editWall, joinWalls, moveFilling, regenerateType, layersOf, setOf, setElementType, setHeight, setMaterialColor, setOpening, removeElement, setProperties } from 'ifcopenshell/toolkit/model';
import { createHistory } from '../src/core/history.js';
import { Iterator, Settings } from 'ifcopenshell/geom';
import * as api from 'ifcopenshell/api/geometry';
import * as root from 'ifcopenshell/api/root';
import * as type from 'ifcopenshell/api/type';
import * as pset from 'ifcopenshell/api/pset';
import * as material from 'ifcopenshell/api/material';
import * as style from 'ifcopenshell/api/style';
import * as spatial from 'ifcopenshell/api/spatial';
import * as aggregate from 'ifcopenshell/api/aggregate';
import { getPsets, getType, getMaterial, getContainer } from 'ifcopenshell/util/element';
import { getContext } from 'ifcopenshell/util/representation';
import { load } from '../src/files/open.js';
import { blankFile, drawWall, putDoor } from './helper.js';

// what a view and a panel would show of every element, worked out from nothing
function lookAt( file: any ) {

	const all: Record<string, string> = {};
	for ( const one of file.byType( 'IfcObjectDefinition' ) ) {

		if ( one.isA( 'IfcFeatureElement' ) ) continue;
		all[ one.GlobalId ] = JSON.stringify( [ one.Name, getPsets( one ), getType( one )?.GlobalId, getMaterial( one )?.id(), one.isA( 'IfcElement' ) && getContainer( one )?.GlobalId ], ( k, v ) => k === 'id' ? undefined : v );

	}
	const settings = new Settings();
	const iterator = new Iterator( settings, file );
	if ( iterator.initialize() ) do {

		const element = iterator.get()!;
		const geometry = element.asTriangulationElement()!.geometry();
		const round = ( list: any ) => [ ...list ].map( ( v ) => Math.round( v * 1e5 ) ).join();
		const colours = [ ...geometry.colorsBuffer( Float64Array ) ].join();
		all[ element.guid() ] += round( geometry.vertsBuffer( Float64Array ) ) + '|' + round( element.transformationBuffer( Float64Array ) ) + '|' + colours;

	} while ( iterator.next() );
	iterator.dispose();
	return all;

}
const differ = ( a: any, b: any ) => [ ...new Set( [ ...Object.keys( a ), ...Object.keys( b ) ] ) ].filter( ( guid ) => a[ guid ] !== b[ guid ] );

async function house() {

	const { file, storey } = await blankFile();
	const ground = file.byGuid( storey );
	const walls = ( [ [ [ 0, 0 ], [ 5, 0 ] ], [ [ 5, 0 ], [ 5, 4 ] ], [ [ 5, 4 ], [ 0, 4 ] ], [ [ 0, 4 ], [ 0, 0 ] ] ] as const ).map( ( [ from, to ] ) => drawWall( file, ground, from, to ) );
	const doors = [ putDoor( file, walls[ 0 ] ), putDoor( file, walls[ 1 ] ) ];
	const upper = root.createEntity( file, { ifcClass: 'IfcBuildingStorey', name: 'First floor' } );
	aggregate.assignObject( file, [ upper ], file.byType( 'IfcProject' )[ 0 ] );
	api.editObjectPlacement( file, upper, { matrix: [ [ 1, 0, 0, 0 ], [ 0, 1, 0, 0 ], [ 0, 0, 1, 3 ], [ 0, 0, 0, 1 ] ] } );
	const wallType = file.byType( 'IfcWallType' )[ 0 ];
	const thin = addType( file, { ifcClass: 'IfcWallType', name: 'Thin', layers: [ { material: 'Plaster', thickness: 0.1 } ] } );
	const brick = material.addMaterial( file, { name: 'Brick' } );
	material.assignMaterial( file, [ walls[ 2 ] ], { material: brick } );
	const chair = root.createEntity( file, { ifcClass: 'IfcFurnitureType', name: 'Chair' } );
	const body = getContext( file, 'Model', { subcontext: 'Body', targetView: 'MODEL_VIEW' } )!;
	api.assignRepresentation( file, chair, api.addWallRepresentation( file, body, { length: 0.5, height: 1, thickness: 0.5 } ) );
	const chairs = [ 1, 2, 3 ].map( ( x ) => {

		const one = root.createEntity( file, { ifcClass: 'IfcFurniture', name: 'Chair ' + x } );
		type.assignType( file, [ one ], chair );
		spatial.assignContainer( file, [ one ], ground );
		api.editObjectPlacement( file, one, { matrix: [ [ 1, 0, 0, x ], [ 0, 1, 0, 2 ], [ 0, 0, 1, 0 ], [ 0, 0, 0, 1 ] ] } );
		return one;

	} );
	return { file, ground, upper, walls, doors, wallType, thin, brick, chair, chairs, body };

}
type House = Awaited<ReturnType<typeof house>>;
const move = ( x: number, y: number, z: number ) => ( { matrix: [ [ 1, 0, 0, x ], [ 0, 1, 0, y ], [ 0, 0, 1, z ], [ 0, 0, 0, 1 ] ] } );

const EDITS: Record<string, ( h: House ) => void> = {
	// what the modeling functions used to say themselves
	'joinWalls in an L': ( { file, walls } ) => joinWalls( file, walls[ 0 ], walls[ 1 ] ),
	'joinWalls, then a longer partner': ( { file, walls } ) => { joinWalls( file, walls[ 0 ], walls[ 1 ] ); editWall( file, walls[ 0 ], { start: [ - 2, 0 ] } ); },
	'editWall with a door in it': ( { file, walls } ) => { editWall( file, walls[ 0 ], { start: [ 1, 1 ], end: [ 1, 7 ] } ); },
	'moveFilling': ( { file, doors } ) => { moveFilling( file, doors[ 0 ], 2.5 ); },
	'setOpening of a door type': ( { file } ) => setOpening( file, file.byType( 'IfcDoorType' )[ 0 ], { width: 1.1 } ),
	'regenerateType after another thickness': ( { file, wallType } ) => { ( layersOf( setOf( wallType ) )[ 0 ] as any ).LayerThickness = 300; regenerateType( file, wallType ); },
	'setElementType': ( { file, walls, thin } ) => setElementType( file, walls[ 3 ], thin ),
	'setHeight': ( { file, walls } ) => { setHeight( file, walls[ 1 ], 2.5 ); },
	'setMaterialColor': ( { file } ) => setMaterialColor( file, file.byType( 'IfcMaterial' )[ 0 ], [ 1, 0, 0 ] ),
	'removeElement of a wall with a door': ( { file, walls } ) => removeElement( file, walls[ 0 ] ),
	'removeElement of a door': ( { file, doors } ) => removeElement( file, doors[ 0 ] ),
	'setProperties': ( { file, walls } ) => setProperties( file, walls[ 0 ], 'Pset_WallCommon', { FireRating: 'REI 60' } ),
	// plain api calls and edits by hand
	'add a wall': ( { file, ground } ) => { drawWall( file, ground, [ 9, 9 ], [ 12, 9 ] ); },
	'add a door': ( { file, walls } ) => { putDoor( file, walls[ 2 ] ); },
	'rename a wall': ( { walls } ) => { ( walls[ 3 ] as any ).Name = 'North'; },
	'rename the storey': ( { ground } ) => { ( ground as any ).Name = 'Level 0'; },
	'move a wall with a door': ( { file, walls } ) => api.editObjectPlacement( file, walls[ 0 ], move( 0, - 1, 0 ) ),
	'move a storey': ( { file, ground } ) => api.editObjectPlacement( file, ground, { ...move( 0, 0, 1 ), shouldTransformChildren: true } ),
	'write a depth in the solid itself': ( { file, walls } ) => { const [ solid ] = ( walls[ 3 ] as any ).Representation.Representations[ 0 ].Items; solid.Depth = 1000; },
	'change the shape of a type': ( { chair } ) => { ( chair as any ).RepresentationMaps[ 0 ].MappedRepresentation.Items[ 0 ].Depth = 2000; },
	'a property set on a type': ( { file, wallType } ) => { pset.editPset( file, pset.addPset( file, wallType, 'Pset_Test' ), { properties: { A: 'b' } } ); },
	'a property set on a wall': ( { file, walls } ) => { pset.editPset( file, pset.addPset( file, walls[ 0 ], 'Pset_Test' ), { properties: { A: 'b' } } ); },
	'take a type away': ( { file, walls } ) => { type.unassignType( file, [ walls[ 0 ] ] ); },
	'give a type': ( { file, walls, thin } ) => { type.assignType( file, [ walls[ 3 ] ], thin ); },
	'another material': ( { file, walls } ) => { material.assignMaterial( file, [ walls[ 1 ] ], { material: material.addMaterial( file, { name: 'Wood' } ) } ); },
	'a colour for a material': ( { file, brick, body } ) => { const red = style.addStyle( file, { name: 'Red' } ); style.addSurfaceStyle( file, red, { ifcClass: 'IfcSurfaceStyleShading', attributes: { SurfaceColour: { Name: null, Red: 1, Green: 0, Blue: 0 } } } as any ); style.assignMaterialStyle( file, brick, red, body ); },
	'a colour for one wall': ( { file, walls } ) => { const red = style.addStyle( file, { name: 'Red' } ); style.addSurfaceStyle( file, red, { ifcClass: 'IfcSurfaceStyleShading', attributes: { SurfaceColour: { Name: null, Red: 1, Green: 0, Blue: 0 } } } as any ); style.assignRepresentationStyles( file, ( walls[ 3 ] as any ).Representation.Representations[ 0 ], [ red ] ); },
	'remove a chair': ( { file, chairs } ) => root.removeProduct( file, chairs[ 0 ] ),
	'remove a door and its opening': ( { file, doors } ) => { const opening = ( doors[ 0 ] as any ).FillsVoids[ 0 ].RelatingOpeningElement; root.removeProduct( file, doors[ 0 ] ); root.removeProduct( file, opening ); },
	'remove a wall with a door': ( { file, walls } ) => root.removeProduct( file, walls[ 0 ] ),
	'move a wall to another storey': ( { file, walls, upper } ) => { spatial.assignContainer( file, [ walls[ 3 ] ], upper ); },
	'an entity by hand, about no element': ( { file } ) => { file.create( 'IfcOrganization', { Name: 'X' } ); },
	'move one corner of a profile': ( { walls } ) => { const line = ( walls[ 2 ] as any ).Representation.Representations[ 0 ].Items[ 0 ].SweptArea.OuterCurve; const corner = line.Points.isA?.( 'IfcCartesianPointList2D' ) ? null : line.Points[ 1 ]; if ( corner ) corner.Coordinates = [ 100, 900 ]; else line.Points.CoordList = line.Points.CoordList.map( ( [ x, y ]: number[] ) => [ x * 2, y ] ); },
};
beforeAll( () => load( [ 'kernel', 'opencascade' ] ) );
const table: unknown[] = [];
for ( const [ name, run ] of Object.entries( EDITS ) ) it( name, async () => {

	const h = await house();
	const before = lookAt( h.file );
	const history = createHistory( h.file );
	history.edit( () => run( h ) );
	const after = lookAt( h.file );
	const truth = differ( before, after );
	const found = history.steps.at( - 1 )!.changed;
	const openings = found.filter( ( guid ) => { try { return h.file.byGuid( guid ).isA( 'IfcFeatureElement' ); } catch { return false; } } );
	table.push( { name, operations: h.file.transactionOperationCount(), truth: truth.length, found: found.length, openings: openings.length, missed: truth.filter( ( guid ) => ! found.includes( guid ) ).map( ( g ) => { try { return h.file.byGuid( g ).isA() + ' ' + h.file.byGuid( g ).Name; } catch { return 'gone'; } } ).join() } );
	history.undo();
	expect( differ( before, lookAt( h.file ) ) ).toEqual( [] );
	history.redo();
	expect( differ( after, lookAt( h.file ) ) ).toEqual( [] );
	expect( truth.filter( ( guid ) => ! found.includes( guid ) ) ).toEqual( [] );

} );
afterAll( () => console.table( table ) );
