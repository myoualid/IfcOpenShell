// This file was generated with the assistance of an AI coding tool.
//
// Title block templates as the package gives them: each function loads the
// IFC layer, and ifcopenshell with it, the first time a page calls one. A
// template is an IfcTypeProduct of ApplicableOccurrence IfcAnnotation/TITLEBLOCK; a library file
// holds templates, and a sheet uses one through its TITLEBLOCK reference.

import type { File } from '@aeco-dev/ifcopenshell';
import type * as Entities from '../ifc/titleblock.js';
import type { Titleblock, TitleblockSpec } from './types.js';

const entities = (): Promise<typeof Entities> => import( '../ifc/titleblock.js' );

/**
 * The title block templates of an IFC file: the paper, the frame, the
 * block, the lines and the texts of each one, in millimetres from the top
 * left of the paper.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { listTitleblocks, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const library = await openIfc( new Uint8Array( await readFile( 'sheet-templates.ifc' ) ), 'sheet-templates.ifc' );
 * for ( const template of await listTitleblocks( library ) ) console.log( template.name, `${ template.paper.width } × ${ template.paper.height }` );
 * ```
 */
export async function listTitleblocks( file: File ): Promise<Titleblock[]> {

	return ( await entities() ).listTitleblocks( file );

}

/**
 * One title block template of an IFC file, by its GlobalId: give it to
 * sheetSvg() to draw a sheet with it.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { listTitleblocks, openIfc, readTitleblock } from '@aeco-dev/bonsaiweb';
 *
 * const library = await openIfc( new Uint8Array( await readFile( 'sheet-templates.ifc' ) ), 'sheet-templates.ifc' );
 * const [ first ] = await listTitleblocks( library );
 * if ( first ) console.log( ( await readTitleblock( library, first.id ) ).frame );
 * ```
 */
export async function readTitleblock( file: File, id: string ): Promise<Titleblock> {

	return ( await entities() ).readTitleblockOf( file, id );

}

/**
 * Adds a title block template to an IFC file: an IfcTypeProduct of
 * ApplicableOccurrence IfcAnnotation/TITLEBLOCK with its lines, its texts and EPset_Titleblock.
 * Give the lengths in millimetres of paper; the file keeps them in its own
 * length unit. Returns the GlobalId.
 *
 * @example
 * ```ts
 * import { writeFile } from 'node:fs/promises';
 * import { addTitleblock, blankIfc, standardTitleblocks } from '@aeco-dev/bonsaiweb';
 *
 * const library = await blankIfc();
 * for ( const template of standardTitleblocks() ) await addTitleblock( library, template );
 * await writeFile( 'sheet-templates.ifc', library.toString() );
 * ```
 */
export async function addTitleblock( file: File, spec: TitleblockSpec ): Promise<string> {

	return ( await entities() ).addTitleblock( file, spec );

}

/**
 * Copies a title block template from a library file into an IFC file, with
 * its shape, its styles and its property set. The lengths go from the unit
 * of the library to the unit of the file. A template that the file has
 * already stays as it is. Returns its GlobalId.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { appendTitleblock, listTitleblocks, openIfc } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const library = await openIfc( new Uint8Array( await readFile( 'sheet-templates.ifc' ) ), 'sheet-templates.ifc' );
 * const a3 = ( await listTitleblocks( library ) ).find( ( template ) => template.name === 'A3 landscape' )!;
 * console.log( await appendTitleblock( ifc, library, a3.id ) );
 * ```
 */
export async function appendTitleblock( file: File, library: File, id: string ): Promise<string> {

	return ( await entities() ).appendTitleblock( file, library, id );

}

/**
 * The GlobalId of the title block template of a sheet, or null when the
 * sheet has the default title block.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { listSheets, openIfc, sheetTitleblock } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * for ( const sheet of await listSheets( ifc ) ) console.log( sheet.id, await sheetTitleblock( ifc, sheet.id ) );
 * ```
 */
export async function sheetTitleblock( file: File, sheetId: string ): Promise<string | null> {

	return ( await entities() ).sheetTitleblock( file, sheetId );

}

/**
 * Gives a sheet a title block template of the file (appendTitleblock()
 * copies one from a library), or null for the default title block.
 *
 * @example
 * ```ts
 * import { readFile, writeFile } from 'node:fs/promises';
 * import { addSheet, appendTitleblock, listTitleblocks, openIfc, setSheetTitleblock } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'model.ifc' ) ), 'model.ifc' );
 * const library = await openIfc( new Uint8Array( await readFile( 'sheet-templates.ifc' ) ), 'sheet-templates.ifc' );
 * const a1 = ( await listTitleblocks( library ) ).find( ( template ) => template.name === 'A1 landscape' )!;
 * await setSheetTitleblock( ifc, await addSheet( ifc, { name: 'PLANS' } ), await appendTitleblock( ifc, library, a1.id ) );
 * await writeFile( 'model.ifc', ifc.toString() );
 * ```
 */
export async function setSheetTitleblock( file: File, sheetId: string, id: string | null ): Promise<void> {

	return ( await entities() ).setSheetTitleblock( file, sheetId, id );

}
