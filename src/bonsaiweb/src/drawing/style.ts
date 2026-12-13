// This file was generated with the assistance of an AI coding tool.
//
// The stylesheet of the drawings: the one of Bonsai, read from its own files
// (src/bonsai/bonsai/bim/data/assets, GPL-3.0-or-later), then the rules of
// Bonsai Web (drawing.css). The patterns, markers and symbols of Bonsai, then
// those of Bonsai Web (drawing-defs.svg). It loads on use: drawingStyle()
// imports it.

import bonsaiCss from '../../../bonsai/bonsai/bim/data/assets/default.css?raw';
import bonsaiMarkers from '../../../bonsai/bonsai/bim/data/assets/markers.svg?raw';
import bonsaiPatterns from '../../../bonsai/bonsai/bim/data/assets/patterns.svg?raw';
import bonsaiSymbols from '../../../bonsai/bonsai/bim/data/assets/symbols.svg?raw';
import webCss from './drawing.css?raw';
import webDefs from './drawing-defs.svg?raw';

/** The stylesheet of Bonsai, then the rules of Bonsai Web. */
export const DRAWING_STYLE = `${ bonsaiCss }\n${ webCss }`;

/** The inside of an SVG file: what is between its <svg> and </svg>. */
const inside = ( svg: string ): string => svg.replace( /^[\s\S]*?<svg[^>]*>/, '' ).replace( /<\/svg>\s*$/, '' ).trim();

/** The patterns, markers and symbols of Bonsai, then those of Bonsai Web, in one <defs>. */
export const DRAWING_DEFS = `<defs>\n${ [ bonsaiPatterns, bonsaiMarkers, bonsaiSymbols, webDefs ].map( inside ).join( '\n' ) }\n</defs>`;

