// This file was generated with the assistance of an AI coding tool.
//
// The starter library of Bonsai Web Model, and the example house: a ground
// floor of cavity walls with a partition, doors and windows, a porch of two
// columns and a beam, and the ground floor slab. Each piece uses
// the authoring functions of the package, as a page does.

import type { File } from '@aeco-dev/ifcopenshell';
import type { Authoring } from '@aeco-dev/bonsaiweb';

/** The GlobalIds of the starter types, by a short name. */
export interface Library {
	cavity: string;
	partition: string;
	slab: string;
	column: string;
	beam: string;
	door: string;
	internal: string;
	window: string;
}

/** Adds the materials and the types of the starter library. */
export function starterLibrary( author: Authoring, file: File ): Library {

	const materials: Array<[ string, string, [ number, number, number ] ]> = [
		[ 'Brick', 'brick', [ 0.66, 0.33, 0.24 ]],
		[ 'Insulation', 'insulation', [ 0.93, 0.84, 0.45 ]],
		[ 'Block', 'block', [ 0.72, 0.72, 0.7 ]],
		[ 'Plaster', 'plaster', [ 0.94, 0.93, 0.9 ]],
		[ 'Plasterboard', 'gypsum', [ 0.9, 0.9, 0.88 ]],
		[ 'Timber stud', 'wood', [ 0.78, 0.62, 0.42 ]],
		[ 'Concrete', 'concrete', [ 0.62, 0.62, 0.6 ]],
		[ 'Screed', 'concrete', [ 0.7, 0.69, 0.66 ]],
		[ 'Steel', 'steel', [ 0.35, 0.4, 0.46 ]],
		[ 'Timber', 'wood', [ 0.6, 0.42, 0.26 ]],
		[ 'Aluminium', 'aluminium', [ 0.8, 0.82, 0.84 ]],
		[ 'Glass', 'glass', [ 0.62, 0.78, 0.88 ]],
	];
	for ( const [ name, category, color ] of materials ) author.addMaterial( file, { name, category, color } );
	return {
		cavity: author.addType( file, { ifcClass: 'IfcWallType', name: 'Cavity wall 300', layers: [
			{ name: 'Outer leaf', material: 'Brick', thickness: 0.1 },
			{ name: 'Insulation', material: 'Insulation', thickness: 0.1 },
			{ name: 'Inner leaf', material: 'Block', thickness: 0.085 },
			{ name: 'Finish', material: 'Plaster', thickness: 0.015 },
		] } ),
		partition: author.addType( file, { ifcClass: 'IfcWallType', name: 'Stud partition 100', predefinedType: 'PARTITIONING', layers: [
			{ name: 'Board', material: 'Plasterboard', thickness: 0.0125 },
			{ name: 'Studs', material: 'Timber stud', thickness: 0.075 },
			{ name: 'Board', material: 'Plasterboard', thickness: 0.0125 },
		] } ),
		slab: author.addType( file, { ifcClass: 'IfcSlabType', name: 'Concrete slab 250', layers: [
			{ name: 'Structure', material: 'Concrete', thickness: 0.2 },
			{ name: 'Screed', material: 'Screed', thickness: 0.05 },
		] } ),
		column: author.addType( file, { ifcClass: 'IfcColumnType', name: 'SHS 150', profile: { ifcClass: 'IfcRectangleHollowProfileDef', name: 'SHS150x8', params: { XDim: 0.15, YDim: 0.15, WallThickness: 0.008 }, material: 'Steel' } } ),
		beam: author.addType( file, { ifcClass: 'IfcBeamType', name: 'IPE 200', profile: { ifcClass: 'IfcIShapeProfileDef', name: 'IPE200', params: { OverallWidth: 0.1, OverallDepth: 0.2, WebThickness: 0.0056, FlangeThickness: 0.0085 }, material: 'Steel' } } ),
		door: author.addType( file, { ifcClass: 'IfcDoorType', name: 'Front door 1000', opening: { width: 1, height: 2.1 } } ),
		internal: author.addType( file, { ifcClass: 'IfcDoorType', name: 'Internal door 800', opening: { width: 0.8, height: 2.04 } } ),
		window: author.addType( file, { ifcClass: 'IfcWindowType', name: 'Window 1200', opening: { width: 1.2, height: 1.2, sill: 0.9, operation: 'DOUBLE_PANEL_VERTICAL' } } ),
	};

}

/**
 * The example house: 9 m by 6 m. The walls go round the outline, each joined
 * to the one before; the partition joins the front and back walls (two T).
 */
export function exampleHouse( author: Authoring, file: File ): Library {

	const types = starterLibrary( author, file );
	const ground = author.readStoreys( file )[ 0 ]!.guid;
	// the first floor has no slab yet, so the rooms show from above
	author.addStorey( file, { name: 'First Floor', elevation: 2.8 } );
	const height = 2.8;
	const corners: Array<[ number, number ]> = [[ 0, 0 ], [ 9, 0 ], [ 9, 6 ], [ 0, 6 ]];
	const walls = corners.map( ( start, i ) => author.addWall( file, { type: types.cavity, start, end: corners[ ( i + 1 ) % 4 ]!, height, storey: ground } ).guid! );
	walls.forEach( ( wall, i ) => author.joinWalls( file, wall, walls[ ( i + 1 ) % 4 ]! ) );
	const partition = author.addWall( file, { type: types.partition, start: [ 5.5, 0.5 ], end: [ 5.5, 5.5 ], height, storey: ground } ).guid!;
	author.joinWalls( file, walls[ 0 ]!, partition );
	author.joinWalls( file, walls[ 2 ]!, partition );

	const [ front, east, back, west ] = walls as [ string, string, string, string ];
	author.addFilling( file, { type: types.door, wall: front, offset: 1.6 } );
	author.addFilling( file, { type: types.window, wall: front, offset: 3.6 } );
	author.addFilling( file, { type: types.window, wall: front, offset: 6.8 } );
	author.addFilling( file, { type: types.window, wall: east, offset: 2.4 } );
	// the back wall goes from 9, 6 to 0, 6
	author.addFilling( file, { type: types.window, wall: back, offset: 1.6 } );
	author.addFilling( file, { type: types.window, wall: back, offset: 5.4 } );
	author.addFilling( file, { type: types.window, wall: west, offset: 2.4 } );
	author.addFilling( file, { type: types.internal, wall: partition, offset: 3.4 } );

	author.addSlab( file, { type: types.slab, outline: [[ - 0.15, - 0.15 ], [ 9.15, - 0.15 ], [ 9.15, 6.15 ], [ - 0.15, 6.15 ]], storey: ground } );

	// the porch in front of the door
	author.addColumn( file, { type: types.column, at: [ 0.6, - 2 ], height: 2.6, storey: ground } );
	author.addColumn( file, { type: types.column, at: [ 3, - 2 ], height: 2.6, storey: ground } );
	author.addBeam( file, { type: types.beam, start: [ 0.6, - 2 ], end: [ 3, - 2 ], height: 2.8, storey: ground } );
	return types;

}
