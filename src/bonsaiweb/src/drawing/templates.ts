// This file was generated with the assistance of an AI coding tool.
//
// The standard title block templates: ISO A papers with an ISO 5457 frame
// (20 mm at the left for the binding, 10 mm at the other edges), centring
// marks, grid zones, and a title block 180 mm wide in the bottom right
// corner, as ISO 7200 shows it. The file apps/files/ifc/sheet-templates.ifc
// keeps them (scripts/sheet-templates.mjs writes it). No ifcopenshell here.

import type { Paper, SheetBox, TitleblockLine, TitleblockSpec, TitleblockText } from './types.js';

/** The ISO A sizes, in millimetres, the long side first. */
const ISO: Array<[ string, number, number ]> = [[ 'A0', 1189, 841 ], [ 'A1', 841, 594 ], [ 'A2', 594, 420 ], [ 'A3', 420, 297 ], [ 'A4', 297, 210 ]];

/** The letters of the grid zones: no I and no O. */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

const box = ( { x, y, width, height }: SheetBox, style: TitleblockLine[ 'style' ] ): TitleblockLine => ( { style, points: [[ x, y ], [ x + width, y ], [ x + width, y + height ], [ x, y + height ], [ x, y ]] } );
const line = ( style: TitleblockLine[ 'style' ], ...points: Array<[ number, number ]> ): TitleblockLine => ( { style, points } );

/** A cell of the title block: its box, its label at the top, its field at the bottom. */
interface Cell {
	label: string;
	field: string;
	x: number;
	y: number;
	width: number;
	height: number;
	size: number;
}

/** The cells of the title block, from its top left: three rows. */
const CELLS: Cell[] = [
	{ label: 'Project', field: '{{project}}', x: 0, y: 0, width: 130, height: 11, size: 3.5 },
	{ label: 'Drawn by', field: '{{drawnBy}}', x: 130, y: 0, width: 50, height: 11, size: 3.5 },
	{ label: 'Title', field: '{{title}}', x: 0, y: 11, width: 130, height: 17, size: 5 },
	{ label: 'Sheet', field: '{{number}}', x: 130, y: 11, width: 50, height: 17, size: 6 },
	{ label: 'Scale', field: '{{scale}}', x: 0, y: 28, width: 45, height: 11, size: 3.5 },
	{ label: 'Date', field: '{{date}}', x: 45, y: 28, width: 45, height: 11, size: 3.5 },
	{ label: 'Revision', field: '{{revision}}', x: 90, y: 28, width: 40, height: 11, size: 3.5 },
	{ label: 'Paper', field: '{{paper}}', x: 130, y: 28, width: 50, height: 11, size: 3.5 },
];
const BLOCK = { width: 180, height: 39 };

/** A template for one paper. */
function template( name: string, paper: Paper ): TitleblockSpec {

	const { width: W, height: H } = paper;
	const frame = { x: 20, y: 10, width: W - 30, height: H - 20 };
	const right = frame.x + frame.width, bottom = frame.y + frame.height;
	const block = { x: right - BLOCK.width, y: bottom - BLOCK.height, ...BLOCK };
	const lines: TitleblockLine[] = [ box( frame, 'frame' ), box( block, 'block' ) ];
	const texts: TitleblockText[] = [];

	// the centring marks: from 5 mm off the edge of the paper to 5 mm into the frame, or to the frame over the title block
	const cx = frame.x + frame.width / 2, cy = frame.y + frame.height / 2;
	const overBlock = cx > block.x;
	lines.push(
		line( 'frame', [ cx, 5 ], [ cx, frame.y + 5 ] ), line( 'frame', [ cx, H - 5 ], [ cx, overBlock ? bottom : bottom - 5 ] ),
		line( 'frame', [ 5, cy ], [ frame.x + 5, cy ] ), line( 'frame', [ W - 5, cy ], [ right - 5, cy ] ),
	);

	// the grid zones: an even count of about 50 mm on each side, numbers along the top and the bottom, letters along the sides
	const columns = Math.max( 2, 2 * Math.round( frame.width / 100 ) ), rows = Math.max( 2, 2 * Math.round( frame.height / 100 ) );
	const zoneWidth = frame.width / columns, zoneHeight = frame.height / rows;
	for ( let i = 1; i < columns; i ++ ) {

		const x = frame.x + i * zoneWidth;
		lines.push( line( 'thin', [ x, frame.y - 5 ], [ x, frame.y ] ), line( 'thin', [ x, bottom ], [ x, bottom + 5 ] ) );

	}

	for ( let i = 0; i < columns; i ++ ) {

		const x = frame.x + ( i + 0.5 ) * zoneWidth;
		texts.push( { x, y: frame.y - 1.5, text: String( i + 1 ), size: 2.5, align: 'middle', style: 'label' }, { x, y: bottom + 4, text: String( i + 1 ), size: 2.5, align: 'middle', style: 'label' } );

	}

	for ( let i = 1; i < rows; i ++ ) {

		const y = frame.y + i * zoneHeight;
		lines.push( line( 'thin', [ frame.x - 5, y ], [ frame.x, y ] ), line( 'thin', [ right, y ], [ right + 5, y ] ) );

	}

	for ( let i = 0; i < rows; i ++ ) {

		const y = frame.y + ( i + 0.5 ) * zoneHeight + 1;
		texts.push( { x: frame.x - 2.5, y, text: LETTERS[ i ]!, size: 2.5, align: 'middle', style: 'label' }, { x: right + 2.5, y, text: LETTERS[ i ]!, size: 2.5, align: 'middle', style: 'label' } );

	}

	// the cells of the title block
	for ( const cell of CELLS ) {

		const x = block.x + cell.x, y = block.y + cell.y;
		if ( cell.x > 0 ) lines.push( line( 'cell', [ x, y ], [ x, y + cell.height ] ) );
		if ( cell.y > 0 && cell.x === 0 ) lines.push( line( 'cell', [ block.x, y ], [ block.x + block.width, y ] ) );
		texts.push(
			{ x: x + 1.5, y: y + 3, text: cell.label, size: 1.8, align: 'start', style: 'label' },
			{ x: x + 1.5, y: y + cell.height - 2.5, text: cell.field, size: cell.size, align: 'start', style: 'value' },
		);

	}

	return { name, paper, frame, block, lines, texts };

}

/**
 * The standard title block templates: A0 to A4 landscape, A3 and A4
 * portrait. Each one has an ISO 5457 frame, centring marks, grid zones and a
 * title block 180 mm wide. addTitleblock() puts one in a file; the file
 * apps/files/ifc/sheet-templates.ifc has all of them.
 *
 * @example
 * ```ts
 * import { standardTitleblocks } from '@aeco-dev/bonsaiweb';
 *
 * for ( const template of standardTitleblocks() ) console.log( template.name, template.paper.width, template.paper.height );
 * ```
 */
export function standardTitleblocks(): TitleblockSpec[] {

	return [
		...ISO.map( ( [ size, long, short ] ) => template( `${ size } landscape`, { name: size, width: long, height: short } ) ),
		...ISO.filter( ( [ size ] ) => size === 'A3' || size === 'A4' ).map( ( [ size, long, short ] ) => template( `${ size } portrait`, { name: size, width: short, height: long } ) ),
	];

}
