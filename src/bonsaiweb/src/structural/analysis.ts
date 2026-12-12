// This file was generated with the assistance of an AI coding tool.
//
// The analysis, the combinations, the checks and the report of an analysis
// model. Each function loads its module on first use (solve.ts,
// combinations.ts, checks.ts, report.ts): a page that does not analyse does
// not download them.

import type * as Checks from './checks.js';
import type { CheckLimits, MemberCheck, ReactionRow, TakedownRow, TakeOffRow } from './checks.js';
import type * as Combinations from './combinations.js';
import type { CombinationPlan } from './combinations.js';
import type * as Frame3dd from './frame3dd.js';
import type { RunFrame3dd } from './frame3dd.js';
import type * as Report from './report.js';
import type { ReportOptions } from './report.js';
import type * as Solve from './solve.js';
import type { AnalysisFrame, AnalysisResults } from './solve.js';
import type { LoadCase, StructuralModel, StructuralResult } from './types.js';

const solve = (): Promise<typeof Solve> => import( './solve.js' );
const checks = (): Promise<typeof Checks> => import( './checks.js' );
const combinations = (): Promise<typeof Combinations> => import( './combinations.js' );
const report = (): Promise<typeof Report> => import( './report.js' );
const frame3dd = (): Promise<typeof Frame3dd> => import( './frame3dd.js' );

/**
 * A linear static analysis of an analysis model, first order: the results of
 * each load case, then of each combination (the factored sum of its cases).
 * One element for each curve member, exact for a uniform load; moment hinges;
 * point, line, area and self-weight loads; springs. An area load goes to the
 * members in the plane of its surface, by tributary area. It does not change
 * the file. The results have the shape of the results of an IFC file, and
 * `warnings` has a sentence for each item that the analysis leaves out.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { analyse, openIfc, readStructural } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * const { results, warnings } = await analyse( model! );
 * console.log( results.length, 'results', warnings );
 * ```
 */
export async function analyse( model: StructuralModel, options: { stations?: number } = {} ): Promise<AnalysisResults> {

	return ( await solve() ).analyse( model, options );

}

/**
 * The analysis of an analysis model by Frame3DD, an open-source frame solver:
 * the results of each load case and combination, in the shape that `analyse`
 * gives. Give it `runFrame3dd` of the library `@aeco-dev/frame3dd-wasm`
 * (GPL-3): this function writes the input file of Frame3DD and reads its
 * output files, and does not import the library. Frame3DD solves first
 * order, without shear deformation; a moment hinge is a short stub with
 * almost no bending stiffness, and a spring support is fixed.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { analyseFrame3dd, openIfc, readStructural } from '@aeco-dev/bonsaiweb';
 * import { runFrame3dd } from '@aeco-dev/frame3dd-wasm';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * const { results, warnings } = await analyseFrame3dd( model!, runFrame3dd );
 * console.log( results.length, 'results', warnings );
 * ```
 */
export async function analyseFrame3dd( model: StructuralModel, runFrame3dd: RunFrame3dd, options: { stations?: number } = {} ): Promise<AnalysisResults> {

	return ( await frame3dd() ).analyseFrame3dd( model, runFrame3dd, options );

}

/**
 * The frame of an analysis model, for a solver: an element for each curve
 * member with its ends on nodes, a profile and a material, and the loads of
 * each load case on the frame. Area loads and self weight are uniform loads
 * on the elements. `analyse` solves this frame; a solver plugin can too.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { analysisFrame, openIfc, readStructural } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * const frame = await analysisFrame( model! );
 * console.log( frame.elements.length, 'elements', frame.cases.length, 'load cases', frame.warnings );
 * ```
 */
export async function analysisFrame( model: StructuralModel ): Promise<AnalysisFrame> {

	return ( await solve() ).analysisFrame( model );

}

/**
 * The results of the combinations of a model, from the results of its load
 * cases: the factored sum of the cases, after the results of the cases. A
 * solver plugin solves the cases, and this adds the combinations.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { analyse, combineResults, openIfc, readStructural } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * const cases = ( await analyse( model! ) ).results.filter( ( result ) => model!.cases.some( ( item ) => item.id === result.for ) );
 * console.log( ( await combineResults( model!, cases ) ).length );
 * ```
 */
export async function combineResults( model: StructuralModel, caseResults: StructuralResult[] ): Promise<StructuralResult[]> {

	return ( await solve() ).combineResults( model, caseResults );

}

/**
 * The envelope of some results: for each value of each member and support,
 * the largest (`max`) and the smallest (`min`), for the id that it is given.
 * `from` tells, for each value, the id of the result that gives it.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { analyse, envelope, openIfc, readStructural } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * const { results } = await analyse( model! );
 * const uls = model!.combinations.filter( ( item ) => item.purpose === 'ULS' ).map( ( item ) => item.id );
 * const [ max, min ] = await envelope( results.filter( ( result ) => uls.includes( result.for ) ), 'envelope:ULS' );
 * console.log( max.reactions.length, min.reactions.length );
 * ```
 */
export async function envelope( results: StructuralResult[], id: string ): Promise<[ StructuralResult, StructuralResult ]> {

	return ( await solve() ).envelope( results, id );

}

/**
 * The load combinations of EN 1990 for some load cases. ULS, 6.10: 1.35 for
 * the permanent cases, 1.5 for the leading variable case, 1.5 ψ0 for the
 * others, and 1.0 for the permanent cases with each wind case leading. SLS:
 * characteristic, frequent and quasi-permanent. The ψ factors come from the
 * action source of each case (table A1.1, offices for a live load). The cases
 * of one source are alternatives; accidental cases are left out.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { addLoadCombination, combinationsEN1990, openIfc, readStructural } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * for ( const combination of await combinationsEN1990( model?.cases ?? [] ) ) await addLoadCombination( ifc, model!.id, combination );
 * ```
 */
export async function combinationsEN1990( cases: LoadCase[] ): Promise<CombinationPlan[]> {

	return ( await combinations() ).combinationsEN1990( cases );

}

/**
 * Checks each curve member of a model with results: the preliminary
 * utilisation of its cross-section in the ULS combinations (axial force and
 * bending, plastic moduli, γM0 = 1, no buckling and no shear), the deflection
 * of a beam relative to its ends and the drift of a column in the SLS
 * combinations.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { analyse, checkMembers, openIfc, readStructural } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * const checks = await checkMembers( model!, ( await analyse( model! ) ).results );
 * for ( const check of checks.filter( ( item ) => item.status !== 'ok' ) ) console.log( check.name, check.status );
 * ```
 */
export async function checkMembers( model: StructuralModel, results: StructuralResult[], limits?: CheckLimits ): Promise<MemberCheck[]> {

	return ( await checks() ).checkMembers( model, results, limits );

}

/**
 * The schedule of the support reactions: for each support, the reaction of
 * each load case, and the largest and smallest of the ULS and the SLS
 * combinations.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { analyse, openIfc, reactionSchedule, readStructural } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * for ( const row of await reactionSchedule( model!, ( await analyse( model! ) ).results ) ) console.log( row.name, row.max.ULS?.ForceZ );
 * ```
 */
export async function reactionSchedule( model: StructuralModel, results: StructuralResult[] ): Promise<ReactionRow[]> {

	return ( await checks() ).reactionSchedule( model, results );

}

/**
 * The load takedown of a result: for each line of columns, the axial force at
 * the bottom of each column, by the level of its top.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { analyse, loadTakedown, openIfc, readStructural } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * const [ first ] = ( await analyse( model! ) ).results;
 * if ( first ) for ( const row of await loadTakedown( model!, first ) ) console.log( row.name, row.levels );
 * ```
 */
export async function loadTakedown( model: StructuralModel, result: StructuralResult ): Promise<TakedownRow[]> {

	return ( await checks() ).loadTakedown( model, result );

}

/**
 * The take-off of the curve members: for each section and material, the
 * count, the length, the mass and the area to paint.
 *
 * @example
 * ```ts
 * import { readFile } from 'node:fs/promises';
 * import { openIfc, readStructural, takeOff } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * for ( const row of await takeOff( model! ) ) console.log( row.section, row.count, Math.round( row.mass ), 'kg' );
 * ```
 */
export async function takeOff( model: StructuralModel ): Promise<TakeOffRow[]> {

	return ( await checks() ).takeOff( model );

}

/**
 * The calculation report of an analysis model with results, as one HTML
 * document with its styles: the model, the load cases and combinations, the
 * member checks, the support reactions, the load takedown, the take-off and
 * the warnings. Forces in kN for a file in newtons.
 *
 * @example
 * ```ts
 * import { readFile, writeFile } from 'node:fs/promises';
 * import { analyse, openIfc, readStructural, structuralReport } from '@aeco-dev/bonsaiweb';
 *
 * const ifc = await openIfc( new Uint8Array( await readFile( 'frame.ifc' ) ), 'frame.ifc' );
 * const [ model ] = await readStructural( ifc );
 * const { results, warnings } = await analyse( model! );
 * await writeFile( 'report.html', await structuralReport( model!, results, { project: 'Frame', warnings } ) );
 * ```
 */
export async function structuralReport( model: StructuralModel, results: StructuralResult[], options?: ReportOptions ): Promise<string> {

	return ( await report() ).structuralReport( model, results, options );

}
