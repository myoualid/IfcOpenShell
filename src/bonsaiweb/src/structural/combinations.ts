// This file was generated with the assistance of an AI coding tool.
//
// The load combinations of EN 1990 for buildings, from the load cases: 6.10
// for the ultimate limit state, and the characteristic, frequent and
// quasi-permanent combinations for the serviceability limit state. The ψ
// factors are those of table A1.1, by the action source of each case.

import type { LoadCase } from './types.js';

/** ψ0, ψ1, ψ2 of EN 1990, table A1.1, by action source: offices for a live load, a site below 1000 m for snow. */
const PSI: Record<string, [ number, number, number ]> = {
	LIVE_LOAD_Q: [ 0.7, 0.5, 0.3 ],
	SNOW_S: [ 0.5, 0.2, 0 ],
	WIND_W: [ 0.6, 0.2, 0 ],
	TEMPERATURE_T: [ 0.6, 0.5, 0 ],
};
const OTHER: [ number, number, number ] = [ 0.7, 0.5, 0.3 ];

/** A combination that combinationsEN1990() gives: as addLoadCombination() takes it. */
export interface CombinationPlan {
	name: string;
	purpose: 'ULS' | 'SLS';
	factors: Record<string, number>;
}

/**
 * The load combinations of EN 1990 for some load cases:
 *
 * - ULS, 6.10: 1.35 for the permanent cases, 1.5 for the leading variable
 *   case, 1.5 ψ0 for the others. Also 1.0 for the permanent cases with each
 *   wind case leading (permanent actions favourable).
 * - SLS characteristic (ψ0 for the others), frequent (ψ1 for the leading
 *   case, ψ2 for the others) and quasi-permanent (ψ2 for all).
 *
 * The cases of one action source (two wind directions, two places of a live
 * load) are alternatives: a combination has one case of each source. Cases
 * of an accidental action (EXTRAORDINARY_A) are not in the combinations.
 */
export function combinationsEN1990( cases: LoadCase[] ): CombinationPlan[] {

	const permanent = cases.filter( ( item ) => item.actionType === 'PERMANENT_G' );
	const variable = cases.filter( ( item ) => item.actionType !== 'PERMANENT_G' && item.actionType !== 'EXTRAORDINARY_A' );
	const sources = [ ...new Set( variable.map( ( item ) => item.actionSource ) ) ];
	const bySource = sources.map( ( source ) => variable.filter( ( item ) => item.actionSource === source ) );
	const psi = ( item: LoadCase ): [ number, number, number ] => PSI[ item.actionSource ] ?? OTHER;
	const short = ( item: LoadCase ): string => item.name.split( ' ' )[ 0 ] ?? item.name;
	// each way to take one case of each other source
	const choices = ( lead: LoadCase ): LoadCase[][] => bySource.filter( ( group ) => ! group.includes( lead ) ).reduce<LoadCase[][]>( ( ways, group ) => ways.flatMap( ( way ) => group.map( ( item ) => [ ...way, item ] ) ), [[]] );
	const round = ( value: number ): number => Math.round( value * 1000 ) / 1000;
	const plans: CombinationPlan[] = [];
	const add = ( purpose: 'ULS' | 'SLS', kind: string, gamma: number, lead: LoadCase | null, leadFactor: number, others: Array<[ LoadCase, number ]> ): void => {

		const factors: Record<string, number> = {};
		for ( const item of permanent ) factors[ item.id ] = gamma;
		if ( lead ) factors[ lead.id ] = leadFactor;
		for ( const [ item, factor ] of others ) if ( factor ) factors[ item.id ] = round( factor );
		const parts = [ lead ? `${ short( lead ) } leading` : '', ...others.filter( ( [ , factor ] ) => factor ).map( ( [ item ] ) => short( item ) ) ].filter( Boolean );
		const number = plans.filter( ( plan ) => plan.purpose === purpose ).length + 1;
		plans.push( { name: `${ purpose } ${ number } ${ kind }${ parts.length ? `: ${ parts.join( ', ' ) }` : '' }`.trim(), purpose, factors } );

	};

	for ( const lead of variable ) for ( const others of choices( lead ) ) add( 'ULS', '', 1.35, lead, 1.5, others.map( ( item ) => [ item, 1.5 * psi( item )[ 0 ] ] ) );
	for ( const lead of variable.filter( ( item ) => item.actionSource === 'WIND_W' ) ) add( 'ULS', 'permanent favourable', 1, lead, 1.5, [] );
	if ( ! variable.length ) add( 'ULS', '', 1.35, null, 0, [] );
	for ( const lead of variable ) for ( const others of choices( lead ) ) add( 'SLS', 'characteristic', 1, lead, 1, others.map( ( item ) => [ item, psi( item )[ 0 ] ] ) );
	for ( const lead of variable ) for ( const others of choices( lead ) ) if ( psi( lead )[ 1 ] ) add( 'SLS', 'frequent', 1, lead, psi( lead )[ 1 ], others.map( ( item ) => [ item, psi( item )[ 2 ] ] ) );
	// quasi-permanent: one case of each source, the one with the name first
	add( 'SLS', 'quasi-permanent', 1, null, 0, bySource.map( ( group ) => [ group[ 0 ]!, psi( group[ 0 ]! )[ 2 ] ] ) );
	return plans.map( ( plan ) => ( { ...plan, name: plan.name.replace( /\s+:/, ':' ).replace( /\s+/g, ' ' ) } ) );

}
