// This file was generated with the assistance of an AI coding tool.
//
// The calculation report of an analysis model: one HTML document to read,
// print or save as PDF. It has the model, the load cases and combinations,
// the member checks, the support reactions, the load takedown, the take-off
// and what the analysis left out. Plain data in, a string out.

import { checkMembers, loadTakedown, reactionSchedule, takeOff } from './checks.js';
import type { CheckLimits } from './checks.js';
import type { LoadValues, StructuralModel, StructuralResult } from './types.js';

/** What structuralReport() takes besides the model and the results. */
export interface ReportOptions {
	/** the name of the project, at the top */
	project?: string;
	/** the date at the top, as text; today when not given */
	date?: string;
	/** sentences on what the analysis left out */
	warnings?: string[];
	/** where the results come from: 'Bonsai Web, linear static analysis'… */
	method?: string;
	limits?: CheckLimits;
}

const escape = ( text: string ): string => text.replace( /[&<>"]/g, ( c ) => ( { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ c ]! ) );

/**
 * The calculation report of an analysis model with results, as one HTML
 * document with its styles: the model, the load cases and combinations, the
 * member checks, the support reactions, the load takedown in the ULS
 * combinations, the take-off and the warnings. Forces in kN for a file in
 * newtons.
 */
export function structuralReport( model: StructuralModel, results: StructuralResult[], options: ReportOptions = {} ): string {

	const limits = options.limits ?? { deflection: 250, drift: 300 };
	const k = model.units.force === 'N' ? 1000 : 1;
	const force = k === 1000 ? 'kN' : model.units.force;
	const n = ( value: number | undefined, digits = 1 ): string => ( value === undefined || ! Number.isFinite( value ) ? '–' : ( Math.abs( value / k ) < 0.5 * 10 ** - digits ? 0 : value / k ).toLocaleString( 'en', { minimumFractionDigits: digits, maximumFractionDigits: digits } ) );
	const plain = ( value: number, digits = 1 ): string => value.toLocaleString( 'en', { minimumFractionDigits: digits, maximumFractionDigits: digits } );
	const caseName = ( id: string ): string => model.cases.find( ( item ) => item.id === id )?.name ?? model.combinations.find( ( item ) => item.id === id )?.name ?? '';
	const table = ( head: string[], rows: string[][], numeric = new Set<number>() ): string => `<table><thead><tr>${ head.map( ( cell, i ) => `<th${ numeric.has( i ) ? ' class="n"' : '' }>${ cell }</th>` ).join( '' ) }</tr></thead><tbody>${ rows.map( ( row ) => `<tr>${ row.map( ( cell, i ) => `<td${ numeric.has( i ) ? ' class="n"' : '' }>${ cell }</td>` ).join( '' ) }</tr>` ).join( '' ) }</tbody></table>`;
	const range = ( from: number, to: number ): Set<number> => new Set( Array.from( { length: to - from + 1 }, ( _, i ) => from + i ) );

	const checks = checkMembers( model, results, limits );
	const failing = checks.filter( ( item ) => item.status !== 'ok' && item.status !== 'no result' );
	const highest = checks.filter( ( item ) => item.utilisation !== null ).sort( ( a, b ) => b.utilisation! - a.utilisation! )[ 0 ];
	const reactions = reactionSchedule( model, results ).sort( ( a, b ) => a.name.localeCompare( b.name, 'en', { numeric: true } ) );
	const total = ( id: string ): number => reactions.reduce( ( sum, row ) => sum + ( row.cases[ id ]?.ForceZ ?? 0 ), 0 );
	const takeoff = takeOff( model );
	const mass = takeoff.reduce( ( sum, row ) => sum + row.mass, 0 );

	// the load takedown: the most compression of the ULS combinations at each level
	const uls = model.combinations.filter( ( item ) => item.purpose === 'ULS' ).map( ( item ) => item.id );
	const takedown = new Map<string, { name: string, line: [ number, number ], levels: Record<string, number> }>();
	for ( const result of results.filter( ( item ) => uls.includes( item.for ) ) ) {

		for ( const row of loadTakedown( model, result ) ) {

			const key = row.line.join( ',' );
			const line = takedown.get( key ) ?? { name: row.name, line: row.line, levels: {} };
			for ( const [ level, value ] of Object.entries( row.levels ) ) line.levels[ level ] = Math.min( line.levels[ level ] ?? Infinity, value );
			takedown.set( key, line );

		}

	}

	const levels = [ ...new Set( [ ...takedown.values() ].flatMap( ( row ) => Object.keys( row.levels ) ) ) ].sort( ( a, b ) => Number( b ) - Number( a ) );

	const status = ( item: typeof checks[ number ] ): string => ( item.status === 'ok' ? '<span class="ok">OK</span>' : item.status === 'no result' ? '–' : `<span class="fail">${ item.status }</span>` );
	const valuesText = ( values: LoadValues | undefined ): string[] => [ 'ForceX', 'ForceY', 'ForceZ', 'MomentX', 'MomentY', 'MomentZ' ].map( ( key ) => n( values?.[ key ] ) );
	const date = options.date ?? new Date().toISOString().slice( 0, 10 );

	const body = `
<header>
	<div class="eyebrow">Structural calculation report</div>
	<h1>${ escape( options.project || model.name || 'Analysis model' ) }</h1>
	<div class="meta">${ escape( model.name ) } · ${ escape( date ) } · ${ escape( options.method ?? 'Linear static analysis, first order' ) }</div>
</header>

<section class="summary">
	<div><b>${ model.members.filter( ( item ) => item.kind === 'curve' ).length }</b><span>curve members</span></div>
	<div><b>${ model.nodes.length }</b><span>nodes, ${ reactions.length } supports</span></div>
	<div><b>${ model.cases.length } / ${ model.combinations.length }</b><span>load cases / combinations</span></div>
	<div><b>${ highest ? plain( highest.utilisation!, 2 ) : '–' }</b><span>highest utilisation${ highest ? `, ${ escape( highest.name ) }` : '' }</span></div>
	<div><b class="${ failing.length ? 'fail' : 'ok' }">${ failing.length }</b><span>members that fail a check</span></div>
	<div><b>${ plain( mass / 1000, 1 ) } t</b><span>steel of the curve members</span></div>
</section>

<h2>1. Model and method</h2>
<p>The analysis model <i>${ escape( model.name ) }</i> (${ escape( model.type ) }) comes from the IFC file. Units of the file: ${ escape( model.units.force ) }, ${ escape( model.units.length ) }. Forces in this report: ${ force }, moments in ${ force }·m.</p>
<p>${ escape( options.method ?? 'Linear static analysis, first order' ) }. The utilisation is that of the cross-section only: N/N<sub>pl</sub> + M<sub>y</sub>/M<sub>pl,y</sub> + M<sub>z</sub>/M<sub>pl,z</sub> with γ<sub>M0</sub> = 1.0, from the plastic moduli of the profile. <b>Buckling, lateral torsional buckling, shear and connections are not checked.</b> Deflection: span / ${ limits.deflection } relative to the ends of a beam; drift: height / ${ limits.drift } of a column, in the SLS combinations.</p>
${ options.warnings?.length ? `<div class="warn"><b>What the analysis left out</b><ul>${ options.warnings.map( ( item ) => `<li>${ escape( item ) }</li>` ).join( '' ) }</ul></div>` : '' }

<h2>2. Load cases</h2>
${ table( [ 'Load case', 'Action type', 'Action source', 'Self weight', 'Loads' ], model.cases.map( ( item ) => [
		escape( item.name ), escape( item.actionType.toLowerCase().replaceAll( '_', ' ' ) ), escape( item.actionSource.toLowerCase().replaceAll( '_', ' ' ) ),
		item.selfWeight ? item.selfWeight.join( ', ' ) : '–', String( model.loads.filter( ( load ) => load.cases.includes( item.id ) ).length ),
	] ), new Set( [ 4 ] ) ) }

<h2>3. Load combinations</h2>
${ table( [ 'Combination', 'Purpose', 'Factors' ], model.combinations.map( ( item ) => [
		escape( item.name ), escape( item.purpose || '–' ), Object.entries( item.factors ).map( ( [ id, factor ] ) => `${ factor } × ${ escape( caseName( id ) ) }` ).join( ' + ' ),
	] ) ) }

<h2>4. Member checks</h2>
<p>${ failing.length ? `<span class="fail">${ failing.length } members fail a check.</span>` : '<span class="ok">All members pass the checks.</span>' } The members in the order of their utilisation.</p>
${ table( [ 'Member', 'Role', 'Section', 'L (m)', `N<sub>c</sub> (${ force })`, `N<sub>t</sub> (${ force })`, `M<sub>y</sub> (${ force }·m)`, `M<sub>z</sub> (${ force }·m)`, 'Utilisation', 'Combination', 'L/δ, h/δ', 'Status' ],
		checks.slice().sort( ( a, b ) => ( b.utilisation ?? - 1 ) - ( a.utilisation ?? - 1 ) ).map( ( item ) => [
			escape( item.name ), item.role, escape( item.section ), plain( item.length, 2 ), n( item.compression ), n( item.tension ), n( item.momentY ), n( item.momentZ ),
			item.utilisation === null ? '–' : `<span class="${ item.utilisation > 1 ? 'fail' : '' }">${ plain( item.utilisation, 2 ) }</span>`,
			escape( caseName( item.utilisationFrom ).split( ':' )[ 0 ] ?? '' ),
			item.ratio === null ? '–' : item.ratio === Infinity ? '∞' : `${ Math.round( item.ratio ) } (≥ ${ item.limit })`, status( item ),
		] ), range( 3, 8 ) ) }

<h2>5. Support reactions</h2>
<p>The forces of the supports on the structure, global axes, in ${ force }. The last row is the sum of each load case: it is equal to the load of the case.</p>
${ table( [ 'Support', 'X, Y, Z (m)', ...model.cases.map( ( item ) => `F<sub>z</sub> ${ escape( item.name.split( ' ' )[ 0 ] ?? '' ) }` ), 'F<sub>z</sub> max ULS', 'F<sub>z</sub> min ULS', 'F<sub>z</sub> max SLS' ],
		[ ...reactions.map( ( row ) => [ escape( row.name ), row.at.map( ( v ) => plain( v, 2 ) ).join( ', ' ), ...model.cases.map( ( item ) => n( row.cases[ item.id ]?.ForceZ ) ), n( row.max.ULS?.ForceZ ), n( row.min.ULS?.ForceZ ), n( row.max.SLS?.ForceZ ) ] ),
			[ '<b>Sum</b>', '', ...model.cases.map( ( item ) => `<b>${ n( total( item.id ) ) }</b>` ), '', '', '' ]],
		range( 2, model.cases.length + 4 ) ) }
<h3>Largest values of each support, ULS</h3>
${ table( [ 'Support', ...[ 'F<sub>x</sub>', 'F<sub>y</sub>', 'F<sub>z</sub>' ].map( ( key ) => `${ key } (${ force })` ), ...[ 'M<sub>x</sub>', 'M<sub>y</sub>', 'M<sub>z</sub>' ].map( ( key ) => `${ key } (${ force }·m)` ) ],
		reactions.flatMap( ( row ) => [[ `${ escape( row.name ) } max`, ...valuesText( row.max.ULS ) ], [ `${ escape( row.name ) } min`, ...valuesText( row.min.ULS ) ]] ), range( 1, 6 ) ) }

${ takedown.size ? `<h2>6. Load takedown</h2>
<p>The axial force at the bottom of each column, at the level of its top: the most compression of the ULS combinations, in ${ force }. Compression is negative.</p>
${ table( [ 'Column line', 'X, Y (m)', ...levels.map( ( level ) => `+${ plain( Number( level ), 2 ) } m` ) ],
		[ ...takedown.values() ].map( ( row ) => [ escape( row.name ), row.line.map( ( v ) => plain( v, 2 ) ).join( ', ' ), ...levels.map( ( level ) => n( row.levels[ level ] ) ) ] ), range( 2, levels.length + 1 ) ) }` : '' }

<h2>${ takedown.size ? 7 : 6 }. Take-off</h2>
${ table( [ 'Section', 'Material', 'Count', 'Length (m)', 'Mass (kg)', 'Paint (m²)' ], [
		...takeoff.map( ( row ) => [ escape( row.section ), escape( row.material ), String( row.count ), plain( row.length, 1 ), plain( row.mass, 0 ), plain( row.paint, 1 ) ] ),
		[ '<b>Total</b>', '', String( takeoff.reduce( ( sum, row ) => sum + row.count, 0 ) ), plain( takeoff.reduce( ( sum, row ) => sum + row.length, 0 ), 1 ), `<b>${ plain( mass, 0 ) }</b>`, plain( takeoff.reduce( ( sum, row ) => sum + row.paint, 0 ), 1 ) ],
	], range( 2, 5 ) ) }
<footer>Made by Bonsai Web Structural from the IFC file. A preliminary check: an engineer reviews it before use.</footer>`;

	return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${ escape( options.project || model.name || 'Structural report' ) }</title>
<style>
	@page { size: A4; margin: 16mm 14mm; }
	body { font: 10pt/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; color: #1d2125; margin: 0 auto; max-width: 1000px; padding: 24px; }
	header { border-bottom: 2px solid #1d2125; padding-bottom: 10px; margin-bottom: 16px; }
	.eyebrow { text-transform: uppercase; letter-spacing: .08em; font-size: 8pt; color: #5c6370; }
	h1 { font-size: 20pt; margin: 2px 0; }
	h2 { font-size: 12pt; margin: 22px 0 6px; border-bottom: 1px solid #ccd0d5; padding-bottom: 3px; break-after: avoid; }
	h3 { font-size: 10pt; margin: 14px 0 4px; }
	.meta, footer { color: #5c6370; font-size: 9pt; }
	footer { margin-top: 24px; border-top: 1px solid #ccd0d5; padding-top: 6px; }
	.summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
	.summary div { border: 1px solid #ccd0d5; border-radius: 6px; padding: 8px 10px; display: flex; flex-direction: column; }
	.summary b { font-size: 15pt; }
	.summary span { color: #5c6370; font-size: 8.5pt; }
	table { border-collapse: collapse; width: 100%; font-size: 8.5pt; margin: 4px 0 8px; }
	th, td { border-bottom: 1px solid #e3e6ea; padding: 3px 6px; text-align: left; vertical-align: top; }
	th { background: #f3f4f6; font-weight: 600; }
	tr { break-inside: avoid; }
	.n { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
	.ok { color: #2b8a3e; font-weight: 600; }
	.fail { color: #c92a2a; font-weight: 600; }
	.warn { border-left: 3px solid #e8590c; background: #fff4e6; padding: 6px 10px; margin: 8px 0; }
	.warn ul { margin: 4px 0 0; padding-left: 18px; }
</style></head><body>${ body }</body></html>
`;

}
