// This file was generated with the assistance of an AI coding tool.
//
// The text of the amounts and the days of the business tabs, and the small
// date sums they share.

import { knownCodes, symbolOf } from '../../finance/money.js';

/** A day some calendar months earlier (lead > 0) or later (lead < 0). */
export const monthsBefore = ( day: string | null, lead: number ): string | null => {

	if ( ! day || ! lead ) return day;
	const d = new Date( `${ day }T00:00:00Z` );
	const want = d.getUTCMonth() - lead;
	d.setUTCMonth( want );
	if ( ( ( d.getUTCMonth() - want ) % 12 + 12 ) % 12 !== 0 ) d.setUTCDate( 0 ); // 31st into a shorter month
	return d.toISOString().slice( 0, 10 );

};

/** The months from one day to another, rounded. */
export const monthsBetween = ( a: string, b: string ): number => Math.round( ( Date.parse( b ) - Date.parse( a ) ) / ( 30.44 * 86400000 ) );

/** An amount, short: 12.35M, 120k, 4.5k, 800. */
export const rawShort = ( v: number, sym = '$' ): string => {

	const a = Math.abs( v );
	const s = a >= 1e6 ? `${ ( a / 1e6 ).toFixed( 2 ) }M` : a >= 1e3 ? `${ ( a / 1e3 ).toFixed( a >= 1e5 ? 0 : 1 ) }k` : `${ Math.round( a ) }`;
	return `${ v < 0 ? '-' : '' }${ sym }${ s }`;

};

/** An amount with its unit: '1' whole, 'k' thousands, 'M' millions. */
export const unitText = ( v: number, sym = '$', unit = '1' ): string => {

	const a = Math.abs( v );
	const body = unit === 'M' ? `${ ( a / 1e6 ).toLocaleString( 'en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 } ) }M`
		: unit === 'k' ? `${ ( a / 1e3 ).toLocaleString( 'en-US', { maximumFractionDigits: 1 } ) }k`
			: Math.round( a ).toLocaleString( 'en-US' );
	return `${ v < 0 ? '-' : '' }${ sym }${ body }`;

};

const MONTHS = [ 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec' ];

/** A day as '7 Apr 27', or '—'. */
export const dayText = ( day: string | null | undefined ): string => ( day ? `${ Number( day.slice( 8, 10 ) ) } ${ MONTHS[ Number( day.slice( 5, 7 ) ) - 1 ] } ${ day.slice( 2, 4 ) }` : '—' );

/** Text as a regular expression that matches it as it is. */
export const escapeRe = ( text: string ): string => text.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' );

// The currency symbols to take out of a typed amount: the longest first (a symbol of three characters before '$').
const SYMBOLS = new RegExp( [ ...new Set( knownCodes().map( ( code ) => ( symbolOf( code ) ?? '' ).trim() ).filter( Boolean ) ) ].sort( ( a, b ) => b.length - a.length ).map( escapeRe ).join( '|' ), 'g' );

/** A typed number: '12,500', '$12500', '7.5%' (0.075); null when it is not a number. */
export function parseTyped( text: string ): number | null {

	const t = String( text ).trim().replace( /[$,\s]/g, '' ).replace( SYMBOLS, '' );
	if ( ! t ) return null;
	const pct = t.endsWith( '%' );
	const n = Number( pct ? t.slice( 0, - 1 ) : t );
	return Number.isFinite( n ) ? ( pct ? n / 100 : n ) : null;

}
