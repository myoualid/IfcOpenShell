// This file was generated with the assistance of an AI coding tool.
//
// The currency of the amounts the review shows. A Money value holds the
// currency of the model (its IfcMonetaryUnit), the currency the review shows
// (with its rate) and the unit of the large amounts. It is plain data: the
// UI makes it from the context, and each function takes it first.
//
//   const money = moneyOf( 'EUR', { code: 'USD', rate: 1.1 }, 'k' );
//   amountText( money, shown( money, 1234567 ) )      '$1,358k'

/** The unit of the large amounts: '1' whole, 'k' thousands, 'M' millions. */
export type AmountUnit = '1' | 'k' | 'M';

/** The currency of the amounts of the review. */
export interface Money {
	/** the currency of the model: an ISO 4217 code */
	code: string;
	/** the currency the review shows, when it is not the one of the model: rate = its units for one unit of the model's currency */
	display: { code: string, rate: number } | null;
	/** the unit of the large amounts */
	unit: AmountUnit;
}

/** The currency the review shows. */
export interface ShownCurrency {
	code: string;
	symbol: string;
	rate: number;
	converted: boolean;
}

const SYMBOLS: Readonly<Record<string, string>> = { GBP: '£', USD: '$', EUR: '€', GHS: 'GH₵', NGN: '₦', KES: 'KSh ', ZAR: 'R', JPY: '¥', CNY: '¥', INR: '₹', CHF: 'CHF ', CAD: 'C$', AUD: 'A$', XOF: 'CFA ', MAD: 'MAD ', AED: 'AED ' };
const UNITS: readonly string[] = [ '1', 'k', 'M' ];

/**
 * A Money value. code: the currency of the model ('GBP' when empty).
 * display: the currency to show and its rate; it is ignored when it is the
 * model's currency or the rate is not above zero. unit: '1' when not known.
 */
export function moneyOf( code: string | null | undefined, display: { code: string | null, rate: number | null | undefined } | null = null, unit: string | null = '1' ): Money {

	const base = code || 'GBP';
	const rate = display?.rate ?? 0;
	return {
		code: base,
		display: display?.code && display.code !== base && rate > 0 ? { code: display.code, rate } : null,
		unit: isUnit( unit ) ? unit : '1',
	};

}

const isUnit = ( unit: string | null ): unit is AmountUnit => unit != null && UNITS.includes( unit );

/** The symbol of a currency code. */
export const symbolOf = ( code: string | null | undefined ): string | null => ( code ? SYMBOLS[ code ] ?? `${ code } ` : null );

/** The symbol of the model's currency, in front of an amount. */
export const currency = ( money: Money ): string => symbolOf( money.code ) ?? '£';

/** The model's currency code. */
export const currencyCode = ( money: Money ): string => money.code;

/** The codes the currency field offers (any other code can be typed). */
export const knownCodes = (): string[] => Object.keys( SYMBOLS );

/** The currency the review shows. */
export const shownCurrency = ( money: Money ): ShownCurrency => ( money.display
	? { code: money.display.code, symbol: symbolOf( money.display.code ) ?? '', rate: money.display.rate, converted: true }
	: { code: money.code, symbol: currency( money ), rate: 1, converted: false } );

/** An amount in the model's currency, in the currency the review shows. */
export const shown = ( money: Money, value: number | null | undefined ): number => ( value ?? 0 ) * ( money.display?.rate ?? 1 );

/** The symbol of the currency the review shows. */
export const shownSymbol = ( money: Money ): string => ( money.display ? symbolOf( money.display.code ) ?? '' : currency( money ) );

/** The unit of the amounts: '1', 'k' or 'M'. */
export const shownUnit = ( money: Money ): AmountUnit => money.unit;

/** An amount already in the currency shown, with its symbol, in the unit of the money (or of the options). */
export function amountText( money: Money, v: number | null | undefined, { symbol = shownSymbol( money ), unit: u = money.unit }: { symbol?: string, unit?: AmountUnit } = {} ): string {

	const a = Math.abs( v ?? 0 );
	const body = u === 'M' ? `${ ( a / 1e6 ).toLocaleString( 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 } ) }M`
		: u === 'k' ? `${ ( a / 1e3 ).toLocaleString( 'en-US', { maximumFractionDigits: 1 } ) }k`
			: Math.round( a ).toLocaleString( 'en-US' );
	return `${ ( v ?? 0 ) < 0 ? '−' : '' }${ symbol }${ body }`;

}
