// This file was generated with the assistance of an AI coding tool.

import { ClipType, FillRule, type PathD, type PathsD, type PolyPathD, PolyTreeD, areaD, booleanOpDWithPolyTree } from 'clipper2-ts';
import type { EntityInstance, File } from '../../core.js';
import * as aggregateApi from '../../api/aggregate/index.js';
import * as rootApi from '../../api/root/index.js';
import * as typeApi from '../../api/type/index.js';
import { calculateUnitScale } from '../../util/unit.js';
import { type Matrix, type Placement, type Vec2, frame, matrixOf, place } from '../placement/frames.js';
import { elevationOf, lowestStorey } from '../placement/storeys.js';
import { bodyOf, reshape } from './bodies.js';
import { addElement } from './elements.js';
import { setProperties } from './properties.js';
import { addElementType } from './types.js';

/** The options of layoutTiles. */
export interface TileOptions {
	/** the length (along X) and the width (along Y) of a tile, in metres */
	size: Vec2;
	/** the gap between two tiles; 3 mm when not given */
	joint?: number;
	/** grid, running (a running bond) or herringbone */
	pattern?: 'grid' | 'running' | 'herringbone';
	/** running: how far each row moves, as a fraction of a length; 0.5 when not given */
	offset?: number;
	/** the turn of the pattern, in degrees */
	angle?: number;
	/** the corner of one tile; the first point of the outline when not given */
	origin?: Vec2;
	/** the outlines of the holes of the region */
	holes?: Vec2[][];
	/** a cut piece smaller than this, in square metres, is left out */
	minPiece?: number;
}

/** A layout of tiles in a region. */
export interface TileLayout {
	size: Vec2;
	/** the full tiles: the corner of each and its turn, in degrees */
	full: { at: Vec2, rotation: number }[];
	/** the cut pieces: an outline with holes, and its area */
	cut: { outline: Vec2[], holes: Vec2[][], area: number }[];
	/** the pieces smaller than minPiece, left out */
	dropped: number;
	regionArea: number;
	/** the area that the tiles cover, without the joints */
	coveredArea: number;
	/** the full tiles and the cut pieces: one tile for each */
	tilesNeeded: number;
}

/** The options of addTiledCovering: a region, the tile, and its layout. */
export interface TiledCoveringSpec extends TileOptions {
	/** the region, in the plane of the covering, in metres */
	outline: Vec2[];
	name?: string;
	/** FLOORING (the default) or CLADDING, or another IfcCoveringTypeEnum */
	predefinedType?: string;
	/** the thickness of a tile; 10 mm when not given */
	thickness?: number;
	/** the material of the tiles; Ceramic tile when not given */
	material?: string;
	color?: [ number, number, number ];
	/** the lowest storey when not given */
	storey?: EntityInstance;
	/** the plane of the covering; the floor of the storey when not given. For a wall, give xAxis along the wall and zAxis out of it */
	placement?: Placement;
}

/**
 * The patterns of layoutTiles.
 *
 * @example
 * ```ts
 * import { TILE_PATTERNS } from 'ifcopenshell/toolkit/model';
 *
 * console.log( TILE_PATTERNS );   // [ 'grid', 'running', 'herringbone' ]
 * ```
 */
export const TILE_PATTERNS = [ 'grid', 'running', 'herringbone' ] as const;

// 0.01 mm: Clipper keeps 2 decimals when not told
const PRECISION = 5;

interface Cell { at: Vec2, rotation: number }

const rotate = ( [ x, y ]: Vec2, degrees: number ): Vec2 => {

	const a = degrees * Math.PI / 180, c = Math.cos( a ), s = Math.sin( a );
	return [ x * c - y * s, x * s + y * c ];

};

const add = ( a: Vec2, b: Vec2 ): Vec2 => [ a[ 0 ] + b[ 0 ], a[ 1 ] + b[ 1 ] ];
const toPath = ( points: Vec2[] ): PathD => points.map( ( [ x, y ] ) => ( { x, y } ) );
const fromPath = ( path: PathD ): Vec2[] => path.map( ( { x, y } ) => [ x, y ] );

/** The corners of a tile of `size` at a cell, in the coordinates of the cell's frame. */
function corners( size: Vec2, cell: Cell ): Vec2[] {

	return ( [[ 0, 0 ], [ size[ 0 ], 0 ], [ size[ 0 ], size[ 1 ] ], [ 0, size[ 1 ] ]] as Vec2[] ).map( ( p ) => add( cell.at, rotate( p, cell.rotation ) ) );

}

/** The cells of a pattern that can touch a box of the pattern frame. */
function cells( pattern: string, pitch: Vec2, offset: number, [ minX, minY, maxX, maxY ]: [ number, number, number, number ] ): Cell[] {

	const [ L, W ] = pitch;
	const found: Cell[] = [];
	if ( pattern === 'herringbone' ) {

		// a staircase of pairs: a board along X at t·(W, W), one along Y beside it;
		// the next staircase is (L, −L) away
		const det = - 2 * W * L;
		const toLattice = ( x: number, y: number ): Vec2 => [ ( - L * x - L * y ) / det, ( W * y - W * x ) / det ];
		const box = [ toLattice( minX, minY ), toLattice( maxX, minY ), toLattice( minX, maxY ), toLattice( maxX, maxY ) ];
		const t0 = Math.floor( Math.min( ...box.map( ( p ) => p[ 0 ] ) ) ) - 2, t1 = Math.ceil( Math.max( ...box.map( ( p ) => p[ 0 ] ) ) ) + 2;
		const s0 = Math.floor( Math.min( ...box.map( ( p ) => p[ 1 ] ) ) ) - 2, s1 = Math.ceil( Math.max( ...box.map( ( p ) => p[ 1 ] ) ) ) + 2;
		for ( let t = t0; t <= t1; t ++ ) for ( let s = s0; s <= s1; s ++ ) {

			const at: Vec2 = [ t * W + s * L, t * W - s * L ];
			found.push( { at, rotation: 0 }, { at: add( at, [ W, W ] ), rotation: 90 } );

		}

		return found;

	}

	const shift = pattern === 'running' ? offset : 0;
	const j0 = Math.floor( minY / W ) - 1, j1 = Math.ceil( maxY / W ) + 1;
	for ( let j = j0; j <= j1; j ++ ) {

		const dx = ( ( j * shift ) % 1 + 1 ) % 1 * L;
		const i0 = Math.floor( ( minX - dx ) / L ) - 1, i1 = Math.ceil( ( maxX - dx ) / L ) + 1;
		for ( let i = i0; i <= i1; i ++ ) found.push( { at: [ i * L + dx, j * W ], rotation: 0 } );

	}

	return found;

}

/** The pieces of a clip result: each outer outline with the holes inside it. */
function pieces( tree: PolyPathD ): { outline: Vec2[], holes: Vec2[][] }[] {

	const found: { outline: Vec2[], holes: Vec2[][] }[] = [];
	for ( let i = 0; i < tree.count; i ++ ) {

		const outer = tree.child( i );
		const holes: Vec2[][] = [];
		for ( let j = 0; j < outer.count; j ++ ) {

			const hole = outer.child( j );
			holes.push( fromPath( hole.poly! ) );
			found.push( ...pieces( hole ) );

		}

		found.push( { outline: fromPath( outer.poly! ), holes } );

	}

	return found;

}

/**
 * Lays out tiles of `size` (length along X, width along Y, in metres) in a
 * region of a plane: an outline with holes, in metres. The pattern is a
 * grid, a running bond (each row moves `offset` of a length), or a
 * herringbone; `angle` turns it, and `origin` is the corner of one tile.
 * `joint` is the gap between tiles. A full tile is a corner and a rotation;
 * a cut piece is an outline with holes. A piece smaller than `minPiece`
 * square metres is left out, and counted in `dropped`.
 *
 * @example
 * ```ts
 * import { layoutTiles } from 'ifcopenshell/toolkit/model';
 *
 * const layout = layoutTiles( [ [ 0, 0 ], [ 3, 0 ], [ 3, 2 ], [ 0, 2 ] ], { size: [ 0.6, 0.3 ], pattern: 'running' } );
 * console.log( layout.full.length, layout.cut.length, layout.tilesNeeded );
 * ```
 */
export function layoutTiles( outline: Vec2[], { size, joint = 0.003, pattern = 'grid', offset = 0.5, angle = 0, origin, holes = [], minPiece = 0.0001 }: TileOptions ): TileLayout {

	if ( outline.length < 3 ) throw new Error( 'layoutTiles: the outline has fewer than 3 points' );
	if ( ! ( size[ 0 ] > 0 && size[ 1 ] > 0 ) ) throw new Error( 'layoutTiles: the size of a tile is not positive' );
	if ( ! ( TILE_PATTERNS as readonly string[] ).includes( pattern ) ) throw new Error( `layoutTiles: the pattern is ${ TILE_PATTERNS.join( ', ' ) }, not ${ pattern }` );
	const start = origin ?? outline[ 0 ]!;
	const region: PathsD = [ toPath( outline ), ...holes.map( toPath ) ];
	const regionArea = Math.abs( areaD( region[ 0 ]! ) ) - holes.reduce( ( sum, hole ) => sum + Math.abs( areaD( toPath( hole ) ) ), 0 );

	// the box of the region in the frame of the pattern
	const local = outline.map( ( p ) => rotate( [ p[ 0 ] - start[ 0 ], p[ 1 ] - start[ 1 ] ], - angle ) );
	const box: [ number, number, number, number ] = [ Math.min( ...local.map( ( p ) => p[ 0 ] ) ), Math.min( ...local.map( ( p ) => p[ 1 ] ) ), Math.max( ...local.map( ( p ) => p[ 0 ] ) ), Math.max( ...local.map( ( p ) => p[ 1 ] ) ) ];
	const pitch: Vec2 = [ size[ 0 ] + joint, size[ 1 ] + joint ];
	const tileArea = size[ 0 ] * size[ 1 ];
	const full: TileLayout[ 'full' ] = [];
	const cut: TileLayout[ 'cut' ] = [];
	let dropped = 0;
	for ( const cell of cells( pattern, pitch, offset, box ) ) {

		const shape = corners( size, cell );
		if ( shape.every( ( p ) => p[ 0 ] < box[ 0 ] || p[ 0 ] > box[ 2 ] ) || shape.every( ( p ) => p[ 1 ] < box[ 1 ] || p[ 1 ] > box[ 3 ] ) ) continue;
		const world: Cell = { at: add( start, rotate( cell.at, angle ) ), rotation: cell.rotation + angle };
		const tree = new PolyTreeD();
		booleanOpDWithPolyTree( ClipType.Intersection, [ toPath( corners( size, world ) ) ], region, tree, FillRule.EvenOdd, PRECISION );
		const found = pieces( tree );
		if ( ! found.length ) continue;
		const area = found.reduce( ( sum, piece ) => sum + Math.abs( areaD( toPath( piece.outline ) ) ) - piece.holes.reduce( ( s, h ) => s + Math.abs( areaD( toPath( h ) ) ), 0 ), 0 );
		if ( area > tileArea * ( 1 - 1e-6 ) ) {

			full.push( world );
			continue;

		}

		for ( const piece of found ) {

			const pieceArea = Math.abs( areaD( toPath( piece.outline ) ) ) - piece.holes.reduce( ( s, h ) => s + Math.abs( areaD( toPath( h ) ) ), 0 );
			if ( pieceArea < minPiece ) dropped ++;
			else cut.push( { ...piece, area: pieceArea } );

		}

	}

	const covered = full.length * tileArea + cut.reduce( ( sum, piece ) => sum + piece.area, 0 );
	return { size, full, cut, dropped, regionArea, coveredArea: covered, tilesNeeded: full.length + cut.length };

}

// TILED COVERINGS: an IfcCovering whose parts are the tiles

/**
 * Lays out tiles in a region and writes them as an IfcCovering (FLOORING
 * when not told) in a storey. Each tile is an IfcBuildingElementPart of the
 * covering (IfcRelAggregates): a full tile is of one IfcBuildingElementPartType
 * and shares its body as a mapped item, and a cut piece has its own
 * extrusion. The covering gets Pset_CoveringCommon,
 * Qto_CoveringBaseQuantities, and BonsaiWeb_Tiling with the counts. The
 * region is in the plane of the placement: the floor of the storey when not
 * given. Returns the edit, with the GlobalId of the covering, and the layout.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { open } from 'ifcopenshell/core';
 * import { addTiledCovering } from 'ifcopenshell/toolkit/model';
 *
 * const ifc = open( await readFile( 'house.ifc' ) );
 * const { guid, layout } = addTiledCovering( ifc, { outline: [ [ 0, 0 ], [ 4, 0 ], [ 4, 3 ], [ 0, 3 ] ], size: [ 0.6, 0.6 ], joint: 0.003, pattern: 'grid', material: 'Porcelain' } );
 * console.log( guid, layout.full.length, layout.cut.length );
 * ```
 */
export function addTiledCovering( file: File, spec: TiledCoveringSpec ): EntityInstance {

	const { outline, name = 'Tiled covering', predefinedType = 'FLOORING', thickness = 0.01, material = 'Ceramic tile', color, storey = lowestStorey( file ), placement = {}, ...options } = spec;
	if ( ! ( thickness > 0 ) ) throw new Error( 'a tile needs a positive thickness' );
	const layout = layoutTiles( outline, options );
	const plane = matrixOf( placement, elevationOf( file, storey ) );
	const mm = ( v: number ): string => String( Math.round( v * 1000 ) );
	const label = `${ mm( layout.size[ 0 ] ) } x ${ mm( layout.size[ 1 ] ) } x ${ mm( thickness ) }`;

	const coveringType = addElementType( file, { ifcClass: 'IfcCoveringType', name: `${ material } ${ label }`, predefinedType, material, color } );
	const covering = addElement( file, { ifcClass: 'IfcCovering', name, type: coveringType, predefinedType, storey } );
	place( file, covering, plane );
	const tile = { ifcClass: 'IfcBuildingElementPartType', predefinedType: 'USERDEFINED', objectType: 'TILE', material, color };
	const tileType = addElementType( file, { ...tile, name: `Tile ${ label }`, shape: { kind: 'box', size: [ layout.size[ 0 ], layout.size[ 1 ], thickness ] } } );
	// a cut piece has a body of its own, so its type has none
	const cutType = layout.cut.length ? addElementType( file, { ...tile, name: `Tile ${ label } (cut)` } ) : null;

	const parts: EntityInstance[] = [];
	const part = ( partName: string, matrix: Matrix, partType: EntityInstance ): EntityInstance => {

		// the type gives USERDEFINED and TILE: assign_type leaves the part's own empty
		const element = rootApi.createEntity( file, { ifcClass: 'IfcBuildingElementPart', name: partName } );
		place( file, element, matrix );
		typeApi.assignType( file, [ element ], partType );
		parts.push( element );
		return element;

	};

	const times = ( a: Matrix, b: Matrix ): Matrix => a.map( ( row ) => [ 0, 1, 2, 3 ].map( ( j ) => row.reduce( ( sum, v, k ) => sum + v * b[ k ]![ j ]!, 0 ) ) );
	const turn = ( at: Vec2, degrees: number ): Matrix => {

		const a = degrees * Math.PI / 180;
		return frame( [ at[ 0 ], at[ 1 ], 0 ], [ Math.cos( a ), Math.sin( a ), 0 ] );

	};

	for ( const full of layout.full ) part( 'Tile', times( plane, turn( full.at, full.rotation ) ), tileType );
	for ( const piece of layout.cut ) {

		const element = part( 'Tile (cut)', plane, cutType! );
		reshape( file, element, [ bodyOf( file, { kind: 'extrusion', outline: piece.outline, holes: piece.holes, depth: thickness } ) ] );

	}

	if ( parts.length ) aggregateApi.assignObject( file, parts, covering );
	const s = calculateUnitScale( file );
	setProperties( file, covering, 'Pset_CoveringCommon', { Reference: label } );
	setProperties( file, covering, 'Qto_CoveringBaseQuantities', { Width: thickness / s, GrossArea: layout.regionArea / s / s, NetArea: layout.coveredArea / s / s } );
	setProperties( file, covering, 'BonsaiWeb_Tiling', { Pattern: options.pattern ?? 'grid', Joint: options.joint ?? 0.003, Angle: options.angle ?? 0, FullTiles: layout.full.length, CutTiles: layout.cut.length, TilesNeeded: layout.tilesNeeded } );
	return covering;

}
