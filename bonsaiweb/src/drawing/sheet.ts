// This file was generated with the assistance of an AI coding tool.
//
// The SVG of a sheet: the paper, a frame, a title block with its revisions,
// and each drawing at its place, at its own scale (a nested <svg> in
// millimetres), with its title under it. The SVG of a schedule. No
// ifcopenshell here.

import type { Paper, Revision, ScheduleTable, SheetBox, SheetView, TitleBlock, Titleblock } from './types.js';

/**
 * The ISO A paper sizes, landscape, in millimetres.
 *
 * @example
 * ```ts
 * import { PAPERS } from '@aeco-dev/bonsaiweb';
 *
 * console.log( PAPERS.map( ( paper ) => `${ paper.name } ${ paper.width } × ${ paper.height }` ) );
 * ```
 */
export const PAPERS: readonly Paper[] = /* @__PURE__ */ Object.freeze( [
	{ name: 'A0', width: 1189, height: 841 },
	{ name: 'A1', width: 841, height: 594 },
	{ name: 'A2', width: 594, height: 420 },
	{ name: 'A3', width: 420, height: 297 },
	{ name: 'A4', width: 297, height: 210 },
] );

/** The margin of the frame, the size of the title block, and the room of a view title, in millimetres. */
const MARGIN = 10;
const TITLE = 12;
const BLOCK = { width: 180, height: 32 };

const escape = ( text: string ): string => text.replace( /&/g, '&amp;' ).replace( /</g, '&lt;' ).replace( />/g, '&gt;' ).replace( /"/g, '&quot;' );
const n = ( value: number ): string => String( + value.toFixed( 3 ) );

/** A drawing or a schedule on a sheet: its SVG document (drawingSvg() or scheduleSvg() gives it), its place, and its title. */
export interface SheetDrawing extends SheetView {
	svg: string;
	/** the title under the view, as Archicad writes it: its number on the sheet, its name and its scale */
	title?: { number: string, name: string, scale?: string };
}

/** The inner part of an SVG document, and its size in millimetres. */
function inner( svg: string ): { body: string, width: number, height: number } {

	const head = /<svg\b[^>]*>/.exec( svg );
	const width = Number( /width="([\d.]+)mm"/.exec( head?.[ 0 ] ?? '' )?.[ 1 ] ?? 0 );
	const height = Number( /height="([\d.]+)mm"/.exec( head?.[ 0 ] ?? '' )?.[ 1 ] ?? 0 );
	const body = head ? svg.slice( head.index + head[ 0 ].length, svg.lastIndexOf( '</svg>' ) ) : svg;
	return { body, width, height };

}

/** The revisions table on a title block (its top left at x, y): newest at the bottom. */
function revisionRows( x: number, y: number, width: number, revisions: Revision[] ): string {

	if ( ! revisions.length ) return '';
	const rows = [ { id: 'Rev', date: 'Date', description: 'Description' }, ...revisions ];
	return rows.map( ( row, i ) => {

		const ry = y - ( rows.length - i ) * 5;
		const kind = i ? 'value revision' : 'label';
		return `<rect class="cell" x="${ n( x ) }" y="${ n( ry ) }" width="${ n( width ) }" height="5"/>`
			+ `<path class="cell" d="M${ n( x + 12 ) },${ n( ry ) } v5 M${ n( x + 40 ) },${ n( ry ) } v5"/>`
			+ `<text class="${ kind }" x="${ n( x + 2 ) }" y="${ n( ry + 3.6 ) }">${ escape( row.id ) }</text><text class="${ kind }" x="${ n( x + 14 ) }" y="${ n( ry + 3.6 ) }">${ escape( row.date ) }</text><text class="${ kind }" x="${ n( x + 42 ) }" y="${ n( ry + 3.6 ) }">${ escape( row.description ) }</text>`;

	} ).join( '' );

}

/** The value of each field of a title block template, by its name in braces. */
const fieldValues = ( paper: Paper, fields: TitleBlock ): Record<string, string> => ( {
	project: fields.project, title: fields.title, number: fields.number, revision: fields.revisions?.at( - 1 )?.id ?? '',
	scale: fields.scale, date: fields.date, drawnBy: fields.drawnBy, paper: paper.name,
} );

/** The frame and the title block of a template, with the values of the sheet in its fields. */
function templateBlock( template: Titleblock, fields: TitleBlock ): string {

	const values = fieldValues( template.paper, fields );
	const parts = template.lines.map( ( line ) => `<path class="${ line.style }" d="M${ line.points.map( ( [ x, y ] ) => `${ n( x ) },${ n( y ) }` ).join( ' L' ) }"/>` );
	for ( const text of template.texts ) {

		const field = /^\{\{(\w+)\}\}$/.exec( text.text )?.[ 1 ];
		const value = text.text.replace( /\{\{(\w+)\}\}/g, ( match, name: string ) => values[ name ] ?? match );
		const anchor = text.align && text.align !== 'start' ? ` text-anchor="${ text.align }"` : '';
		parts.push( `<text class="${ text.style ?? 'value' }" x="${ n( text.x ) }" y="${ n( text.y ) }" style="font-size:${ n( text.size ) }px"${ anchor }${ field ? ` data-field="${ field }"` : '' }>${ escape( value ) }</text>` );

	}

	parts.push( revisionRows( template.block.x, template.block.y, template.block.width, fields.revisions ?? [] ) );
	return `<g class="titleblock" data-template="${ escape( template.name ) }">${ parts.join( '' ) }</g>`;

}

/** The title block: a grid of fields in the bottom right corner. */
function titleBlock( paper: Paper, fields: TitleBlock ): string {

	const x = paper.width - MARGIN - BLOCK.width, y = paper.height - MARGIN - BLOCK.height;
	const revisions = fields.revisions ?? [];
	const cells: Array<[ string, string, number, number, number ]> = [
		// label, value, column x, row y, width
		[ 'Project', fields.project, 0, 0, 120 ],
		[ 'Sheet', fields.number, 120, 0, revisions.length ? 40 : 60 ],
		...( revisions.length ? [ [ 'Rev', revisions.at( - 1 )!.id, 160, 0, 20 ] as [ string, string, number, number, number ] ] : [] ),
		[ 'Title', fields.title, 0, 16, 90 ],
		[ 'Scale', fields.scale, 90, 16, 30 ],
		[ 'Date', fields.date, 120, 16, 30 ],
		[ 'Drawn by', fields.drawnBy, 150, 16, 30 ],
	];
	const parts = [ `<rect class="block" x="${ n( x ) }" y="${ n( y ) }" width="${ BLOCK.width }" height="${ BLOCK.height }"/>`, revisionRows( x, y, BLOCK.width, revisions ) ];

	for ( const [ label, value, cx, cy, width ] of cells ) {

		parts.push( `<rect class="cell" x="${ n( x + cx ) }" y="${ n( y + cy ) }" width="${ width }" height="16"/>` );
		parts.push( `<text class="label" x="${ n( x + cx + 2 ) }" y="${ n( y + cy + 4 ) }">${ escape( label ) }</text>` );
		parts.push( `<text class="value" x="${ n( x + cx + 2 ) }" y="${ n( y + cy + 12 ) }" data-field="${ label.toLowerCase().replace( /\s+/g, '-' ) }">${ escape( value ) }</text>` );

	}

	return `<g class="titleblock">${ parts.join( '' ) }</g>`;

}

const SHEET_STYLE = `
.frame, .block, .cell, .thin { fill: none; stroke: #000; }
.frame { stroke-width: 0.7; }
.block { stroke-width: 0.5; }
.cell { stroke-width: 0.25; }
.thin { stroke-width: 0.18; }
.titleblock text { font-family: 'Liberation Sans', Arial, sans-serif; fill: #000; }
.titleblock .label { font-size: 2px; fill: #555; }
.titleblock .value { font-size: 4px; }
.titleblock .revision { font-size: 2.5px; }
.titleblock .label { font-size: 2px; }
.viewtitle text { font-family: 'Liberation Sans', Arial, sans-serif; fill: #000; }
.viewtitle .number { font-size: 3px; font-weight: bold; }
.viewtitle .name { font-size: 3.5px; font-weight: bold; }
.viewtitle .scale { font-size: 2.5px; }
.viewtitle circle, .viewtitle path { fill: none; stroke: #000; stroke-width: 0.35; }
`;

/** The title under a view: the number in a circle, the name over a line, the scale under it. */
function viewTitle( x: number, y: number, width: number, title: NonNullable<SheetDrawing[ 'title' ]> ): string {

	const length = Math.max( 30, Math.min( width, title.name.length * 2.4 + 16 ) );
	return `<g class="viewtitle"><circle cx="${ n( x + 4 ) }" cy="${ n( y + 4 ) }" r="4"/><text class="number" x="${ n( x + 4 ) }" y="${ n( y + 5 ) }" text-anchor="middle">${ escape( title.number ) }</text><text class="name" x="${ n( x + 10 ) }" y="${ n( y + 3.4 ) }">${ escape( title.name ) }</text><path d="M${ n( x + 8 ) },${ n( y + 4.4 ) } H${ n( x + length ) }"/>${ title.scale ? `<text class="scale" x="${ n( x + 10 ) }" y="${ n( y + 7.4 ) }">${ escape( title.scale ) }</text>` : '' }</g>`;

}

/**
 * The SVG of a sheet: the paper, the frame, the title block, and each
 * drawing at its place (millimetres from the top left of the paper). With a
 * title block template (readTitleblock() gives it), the sheet has the paper,
 * the frame and the title block of the template, and its fields show the
 * values of the sheet.
 *
 * @example
 * ```ts
 * import { readFile, writeFile } from 'node:fs/promises';
 * import { PAPERS, drawAnnotations, drawingSvg, drawLinework, listDrawings, openIfc, sheetSvg } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const [ plan ] = await listDrawings( ifc );
 * if ( plan ) {
 *
 * 	const svg = await drawingSvg( await drawLinework( ifc, plan.id ), await drawAnnotations( ifc, plan.id ) );
 * 	await writeFile( 'A01.svg', sheetSvg( PAPERS[ 3 ]!, [ { drawing: plan.id, x: 20, y: 20, svg } ], {
 * 		project: 'House', title: plan.name, number: 'A01', scale: `1:${ plan.scale }`, date: '2026-12-12', drawnBy: 'MO',
 * 	} ) );
 *
 * }
 * ```
 */
export function sheetSvg( paper: Paper, drawings: SheetDrawing[], fields: TitleBlock, template?: Titleblock ): string {

	if ( template ) paper = template.paper;

	const views = drawings.map( ( item ) => {

		const { body, width, height } = inner( item.svg );
		const view = `<svg class="view" data-drawing="${ escape( item.drawing ) }" x="${ n( item.x ) }" y="${ n( item.y ) }" width="${ n( width ) }" height="${ n( height ) }" viewBox="0 0 ${ n( width ) } ${ n( height ) }" overflow="hidden">${ body }</svg>`;
		// the view and its title are one group: they move together
		const label = item.title ? `${ item.title.number } ${ item.title.name }` : item.drawing;
		return `<g class="placed" data-drawing="${ escape( item.drawing ) }" inkscape:groupmode="layer" inkscape:label="${ escape( label ) }">${ view }${ item.title ? viewTitle( item.x, item.y + height + 2, width, item.title ) : '' }</g>`;

	} );
	return [
		`<svg xmlns="http://www.w3.org/2000/svg" xmlns:ifc="http://www.ifcopenshell.org/ns" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${ paper.width }mm" height="${ paper.height }mm" viewBox="0 0 ${ paper.width } ${ paper.height }">`,
		`<style>${ SHEET_STYLE }</style>`,
		`<rect class="paper" width="${ paper.width }" height="${ paper.height }" fill="#fff"/>`,
		// the layers of a sheet: the frame and its title block, then the views, each one with its title
		'<g class="layer" data-layer="frame" inkscape:groupmode="layer" inkscape:label="Frame and title block">',
		...( template ? [] : [ `<rect class="frame" x="${ MARGIN }" y="${ MARGIN }" width="${ paper.width - 2 * MARGIN }" height="${ paper.height - 2 * MARGIN }"/>` ] ),
		template ? templateBlock( template, fields ) : titleBlock( paper, fields ),
		'</g>',
		'<g class="layer" data-layer="views" inkscape:groupmode="layer" inkscape:label="Views">',
		...views,
		'</g>',
		'</svg>',
	].join( '\n' );

}

/**
 * Places drawings on a sheet in a row from the top left of the frame, with
 * a gap: the first place of each drawing that the sheet does not place yet.
 *
 * @param sizes - the paper size of each drawing, in millimetres
 * @param frame - the room for the drawings: the frame of a title block template. Without it, a frame 10 mm from the edges.
 *
 * @example
 * ```ts
 * import { PAPERS, placeViews } from '@aeco-dev/bonsaiweb';
 *
 * console.log( placeViews( PAPERS[ 3 ]!, [ { drawing: 'a', width: 120, height: 90 }, { drawing: 'b', width: 120, height: 90 } ] ) );
 * // [ { drawing: 'a', x: 20, y: 20 }, { drawing: 'b', x: 150, y: 20 } ]
 * ```
 */
export function placeViews( paper: Paper, sizes: Array<{ drawing: string, width: number, height: number }>, frame?: SheetBox ): SheetView[] {

	// each view has its title under it: 12 mm more
	const inside = frame ?? { x: MARGIN, y: MARGIN, width: paper.width - 2 * MARGIN, height: paper.height - 2 * MARGIN };
	const gap = 10, left = inside.x + gap, right = inside.x + inside.width - gap;
	let x = left, y = inside.y + gap, row = 0;
	return sizes.map( ( { drawing, width, height } ) => {

		if ( x > left && x + width > right ) {

			x = left;
			y += row + gap;
			row = 0;

		}

		const place = { drawing, x, y };
		x += width + gap;
		row = Math.max( row, height + TITLE );
		return place;

	} );

}

/**
 * The SVG document of a schedule: a table with a title row and a row of
 * column names, in millimetres, to show on a page or to put on a sheet as a
 * drawing.
 *
 * @example
 * ```ts
 * import { scheduleSvg } from '@aeco-dev/bonsaiweb';
 *
 * const svg = scheduleSvg( { name: 'Doors', columns: [ 'Count', 'Name', 'type' ], rows: [ [ '2', 'D01', 'Single 900' ] ] } );
 * console.log( svg.slice( 0, 60 ) );
 * ```
 */
export function scheduleSvg( table: ScheduleTable ): string {

	const ROW = 6, HEAD = 9;
	const names = table.columns.map( ( column ) => ( column === 'type' ? 'Type' : column === 'class' ? 'Class' : column === 'storey' ? 'Storey' : column.split( '.' ).at( - 1 )!.replace( /([a-z])([A-Z])/g, '$1 $2' ) ) );
	// about 1.4 mm for each letter of 2.5 mm text, and a margin
	const widths = names.map( ( name, i ) => Math.max( 14, ...[ name, ...table.rows.map( ( row ) => row[ i ] ?? '' ) ].map( ( text ) => text.length * 1.45 + 4 ) ) );
	const width = Math.max( 60, widths.reduce( ( sum, value ) => sum + value, 0 ) );
	const height = HEAD + ROW * ( table.rows.length + 1 );
	const parts = [ `<rect class="frame" x="0" y="0" width="${ n( width ) }" height="${ n( height ) }"/>`, `<text class="title" x="2" y="6">${ escape( table.name ) }</text>` ];
	const row = ( values: string[], y: number, kind: string ): void => {

		let x = 0;
		values.forEach( ( value, i ) => {

			parts.push( `<text class="${ kind }" x="${ n( x + 2 ) }" y="${ n( y + 4.2 ) }">${ escape( value ) }</text>` );
			x += widths[ i ]!;

		} );
		parts.push( `<path class="rule" d="M0,${ n( y ) } H${ n( width ) }"/>` );

	};

	row( names, HEAD, 'head' );
	table.rows.forEach( ( values, i ) => row( values, HEAD + ROW * ( i + 1 ), 'cell' ) );
	let x = 0;
	for ( const value of widths.slice( 0, - 1 ) ) {

		x += value;
		parts.push( `<path class="rule" d="M${ n( x ) },${ HEAD } V${ n( height ) }"/>` );

	}

	return [
		`<svg xmlns="http://www.w3.org/2000/svg" width="${ n( width ) }mm" height="${ n( height ) }mm" viewBox="0 0 ${ n( width ) } ${ n( height ) }">`,
		`<style>${ SCHEDULE_STYLE }</style>`,
		// the class is on a group: on a sheet, the table keeps its style in the <svg> of its view
		`<g class="schedule"><rect class="paper" width="${ n( width ) }" height="${ n( height ) }" fill="#fff"/>`,
		...parts,
		'</g>',
		'</svg>',
	].join( '\n' );

}

const SCHEDULE_STYLE = `
.schedule .frame { fill: none; stroke: #000; stroke-width: 0.5; }
.schedule .rule { fill: none; stroke: #000; stroke-width: 0.18; }
.schedule text { font-family: 'Liberation Sans', Arial, sans-serif; fill: #000; font-size: 2.5px; }
.schedule .title { font-size: 4px; font-weight: bold; }
.schedule .head { font-weight: bold; }
`;
