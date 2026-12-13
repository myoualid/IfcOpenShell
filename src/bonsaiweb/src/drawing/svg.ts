// This file was generated with the assistance of an AI coding tool.
//
// The SVG document of a drawing: the linework and the annotations on the
// paper of the drawing, with the stylesheet of Bonsai and the rules of
// Bonsai Web (style.ts, loaded on use). No ifcopenshell here: a page can
// show a drawing that it got as text.

import type { Linework } from './types.js';

/** The stylesheet of the drawings, and the patterns, markers and symbols that it uses. */
export interface DrawingStyle {
	/** the stylesheet of Bonsai (default.css, GPL-3.0-or-later), then the rules of Bonsai Web */
	css: string;
	/** one `<defs>`: the patterns, markers and symbols of Bonsai, then those of Bonsai Web */
	defs: string;
	/** the ids of the patterns: a cut with the class `material-<id>` takes the pattern, as in Bonsai */
	patterns: string[];
}

/**
 * The stylesheet of the drawings: the stylesheet of Bonsai (default.css),
 * then the rules of Bonsai Web for what it adds (layers, stamps, comments,
 * markers, other models), and the patterns, markers and symbols of Bonsai
 * (patterns.svg, markers.svg, symbols.svg). Line widths are in paper
 * millimetres. It loads on first use.
 *
 * @example
 * ```ts
 * import { drawingStyle } from '@aeco-dev/bonsaiweb';
 *
 * // the same lines in a page of your own: the stylesheet, and its patterns in a hidden <svg>
 * const { css, defs, patterns } = await drawingStyle();
 * const style = document.createElement( 'style' );
 * style.textContent = css;
 * document.head.append( style );
 * document.body.insertAdjacentHTML( 'beforeend', `<svg width="0" height="0" style="position:absolute">${ defs }</svg>` );
 * console.log( `materials named ${ patterns.join( ', ' ) } take a pattern` );
 * ```
 */
export async function drawingStyle(): Promise<DrawingStyle> {

	const { DRAWING_DEFS, DRAWING_STYLE } = await import( './style.js' );
	return { css: DRAWING_STYLE, defs: DRAWING_DEFS, patterns: [ ...DRAWING_DEFS.matchAll( /<pattern id="([^"]+)"/g ) ].map( ( match ) => match[ 1 ]! ) };

}

const n = ( value: number ): string => String( + value.toFixed( 3 ) );

/**
 * The SVG document of a drawing: its linework and its annotations on the
 * paper of the drawing (millimetres), with the stylesheet and the patterns of drawingStyle().
 *
 * @param linework - what drawLinework() gives
 * @param annotations - what drawAnnotations() gives, and drawMarkers(), or '' for none
 *
 * @example
 * ```ts
 * import { readFile, writeFile } from 'node:fs/promises';
 * import { drawAnnotations, drawingSvg, drawLinework, listDrawings, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const [ plan ] = await listDrawings( ifc );
 * if ( plan ) await writeFile( 'plan.svg', await drawingSvg( await drawLinework( ifc, plan.id ), await drawAnnotations( ifc, plan.id ) ) );
 * ```
 */
export async function drawingSvg( linework: Linework, annotations = '' ): Promise<string> {

	const style = await drawingStyle();
	return [
		`<svg xmlns="http://www.w3.org/2000/svg" xmlns:ifc="http://www.ifcopenshell.org/ns" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="${ n( linework.width ) }mm" height="${ n( linework.height ) }mm" viewBox="0 0 ${ n( linework.width ) } ${ n( linework.height ) }">`,
		style.defs,
		// CDATA: the stylesheet of Bonsai has a < in its licence notice
		`<style><![CDATA[\n${ style.css }\n]]></style>`,
		linework.svg,
		annotations,
		'</svg>',
	].join( '\n' );

}
