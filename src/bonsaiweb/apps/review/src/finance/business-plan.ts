// This file was generated with the assistance of an AI coding tool.
//
// The business plan of a workbook, computed again in the page. The workbook sheets come as
// JSON (an export script of the workbook writes it): each cell has its cached value v, its
// formula f and its number format nf. The page evaluates the formulas itself, so an input
// changed in the page (exchange rate, price per m², an investor amount) moves every cell that
// depends on it, the same as in the workbook.
//
//   const plan = sheetModel( json );
//   plan.value( 'Business Plan', 'D27' )        the value of a cell
//   plan.set( 'Business Plan!E5', 1300 )        a new input; plan.reset( key ) undoes it
//   plan.check()                                cells that differ from the workbook (none = same table)
//
// Formulas: + - * / ^ &, unary -, %, comparisons, A1 / $A$1 / Sheet!A1 / 'Sheet name'!A1:B9,
// SUM, COUNTA, COUNT, ROUND, ROUNDUP, ROUNDDOWN, CEILING, FLOOR, MIN, MAX, AVERAGE, ABS, IF, IFERROR.

/** The value of a cell of the workbook. */
export type CellValue = number | string | boolean | null;

/** The value of a formula or of a part of it: a range gives a list. */
export type Evaluated = CellValue | undefined | Evaluated[];

/** A cell of the JSON: cached value, formula, number format, bold. */
export interface WorkbookCell {
	v?: CellValue;
	f?: string | null;
	nf?: string | null;
	b?: boolean | null;
}

/** The JSON of the workbook: the cells of each sheet by address, and the values of other workbooks by "Sheet!A1". */
export interface WorkbookJson {
	sheets: Record<string, { cells: Record<string, WorkbookCell> }>;
	external?: Record<string, CellValue> | null;
}

/** A formula as a tree. */
export type FormulaNode =
	| { k: 'num', v: number }
	| { k: 'str', v: string }
	| { k: 'ref', sheet: string | null, v: string }
	| { k: 'fn', name: string, args: FormulaNode[] }
	| { k: 'bin', op: string, a: FormulaNode, b: FormulaNode }
	| { k: 'neg', a: FormulaNode }
	| { k: 'pct', a: FormulaNode };

/** A cell of the model: the cell of the JSON with its sheet and address, and its formula tree once read. */
export interface SheetCell extends WorkbookCell {
	sheet: string;
	addr: string;
	tree?: FormulaNode | null;
	error?: string;
}

const colNum = ( letters: string ): number => [ ...letters ].reduce( ( n, ch ) => n * 26 + ch.charCodeAt( 0 ) - 64, 0 );
const colName = ( n: number ): string => {

	let s = '';
	for ( ; n > 0; n = Math.floor( ( n - 1 ) / 26 ) ) s = String.fromCharCode( 65 + ( ( n - 1 ) % 26 ) ) + s;
	return s;

};

/** An A1 address as its column number, row and column letters; null when it is not one. */
export const splitAddr = ( addr: string ): { col: number, row: number, letters: string } | null => {

	const m = /^([A-Z]+)(\d+)$/.exec( addr );
	return m ? { col: colNum( m[ 1 ] as string ), row: Number( m[ 2 ] ), letters: m[ 1 ] as string } : null;

};

/** The A1 address of a column number and a row. */
export const addrOf = ( col: number, row: number ): string => `${ colName( col ) }${ row }`;

// --- Tokens and parser -------------------------------------------------------------------

const TOKEN = /\s*(?:(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|("(?:[^"]|"")*")|((?:'[^']+'|[A-Za-z_][A-Za-z0-9_ .]*?)!\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)|(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)|([A-Z][A-Z0-9.]*)(?=\s*\()|(<>|<=|>=|[-+*/^&%(),:<>=]))/y;

type Token =
	| { t: 'num', v: number }
	| { t: 'str', v: string }
	| { t: 'ref', sheet: string | null, v: string }
	| { t: 'fn', v: string }
	| { t: 'op', v: string };

function tokenize( text: string ): Token[] {

	// a regular expression of its own: a sticky one keeps its place
	const token = new RegExp( TOKEN.source, TOKEN.flags );
	const out: Token[] = [];
	let i = 0;
	while ( i < text.length ) {

		if ( /^\s*$/.test( text.slice( i ) ) ) break;
		token.lastIndex = i;
		const m = token.exec( text );
		if ( ! m ) throw new Error( `Cannot read the formula at "${ text.slice( i, i + 12 ) }"` );
		i = token.lastIndex;
		if ( m[ 1 ] ) out.push( { t: 'num', v: Number( m[ 1 ] ) } );
		else if ( m[ 2 ] ) out.push( { t: 'str', v: m[ 2 ].slice( 1, - 1 ).replace( /""/g, '"' ) } );
		else if ( m[ 3 ] ) {

			const bang = m[ 3 ].lastIndexOf( '!' );
			out.push( { t: 'ref', sheet: m[ 3 ].slice( 0, bang ).replace( /^'|'$/g, '' ), v: m[ 3 ].slice( bang + 1 ).replace( /\$/g, '' ) } );

		} else if ( m[ 4 ] ) out.push( { t: 'ref', sheet: null, v: m[ 4 ].replace( /\$/g, '' ) } );
		else if ( m[ 5 ] ) out.push( { t: 'fn', v: m[ 5 ] } );
		else out.push( { t: 'op', v: m[ 6 ] as string } );

	}

	return out;

}

/** The formula as a tree: { k: 'num'|'str'|'ref'|'fn'|'bin'|'neg'|'pct', ... }. */
export function parseFormula( formula: string ): FormulaNode {

	const tokens = tokenize( formula.replace( /^=/, '' ) );
	let p = 0;
	const peek = (): Token | undefined => tokens[ p ];
	const isOp = ( ...ops: string[] ): boolean => {

		const tok = peek();
		return tok?.t === 'op' && ops.includes( tok.v );

	};

	const take = (): Token | undefined => tokens[ p ++ ];
	const expect = ( v: string ): void => {

		if ( ! isOp( v ) ) throw new Error( `"${ v }" expected in ${ formula }` );
		take();

	};

	const LEVELS = [[ '=', '<>', '<', '>', '<=', '>=' ], [ '&' ], [ '+', '-' ], [ '*', '/' ], [ '^' ]];
	const binary = ( level: number ): FormulaNode => {

		const ops = LEVELS[ level ];
		if ( ! ops ) return unary();
		let left = binary( level + 1 );
		while ( isOp( ...ops ) ) left = { k: 'bin', op: ( take() as Token ).v as string, a: left, b: binary( level + 1 ) };
		return left;

	};

	const unary = (): FormulaNode => {

		if ( isOp( '-' ) ) {

			take();
			return { k: 'neg', a: unary() };

		}

		if ( isOp( '+' ) ) {

			take();
			return unary();

		}

		let node = primary();
		while ( isOp( '%' ) ) {

			take();
			node = { k: 'pct', a: node };

		}

		return node;

	};

	const primary = (): FormulaNode => {

		const tok = take();
		if ( ! tok ) throw new Error( `The formula ends too soon: ${ formula }` );
		if ( tok.t === 'num' ) return { k: 'num', v: tok.v };
		if ( tok.t === 'str' ) return { k: 'str', v: tok.v };
		if ( tok.t === 'ref' ) return { k: 'ref', sheet: tok.sheet, v: tok.v };
		if ( tok.t === 'fn' ) {

			expect( '(' );
			const args: FormulaNode[] = [];
			if ( ! isOp( ')' ) ) {

				args.push( binary( 0 ) );
				while ( isOp( ',' ) ) {

					take();
					args.push( binary( 0 ) );

				}

			}

			expect( ')' );
			return { k: 'fn', name: tok.v, args };

		}

		if ( tok.t === 'op' && tok.v === '(' ) {

			const inner = binary( 0 );
			expect( ')' );
			return inner;

		}

		throw new Error( `Unexpected "${ tok.v }" in ${ formula }` );

	};

	const tree = binary( 0 );
	if ( p < tokens.length ) throw new Error( `Unexpected "${ tokens[ p ]?.v }" in ${ formula }` );
	return tree;

}

/** Every cell a formula reads, as "Sheet!A1" keys (ranges expanded). */
export function refsOf( tree: FormulaNode, sheet: string ): string[] {

	const out: string[] = [];
	const walk = ( n: FormulaNode ): void => {

		if ( n.k === 'ref' ) out.push( ...expand( n.sheet ?? sheet, n.v ) );
		const children = n.k === 'fn' ? n.args : n.k === 'bin' ? [ n.a, n.b ] : n.k === 'neg' || n.k === 'pct' ? [ n.a ] : [];
		for ( const c of children ) walk( c );

	};

	walk( tree );
	return out;

}

function expand( sheet: string, ref: string ): string[] {

	const [ a = '', b = a ] = ref.split( ':' );
	// the parser gives A1 addresses only
	const p = splitAddr( a ) as { col: number, row: number };
	const q = splitAddr( b ) as { col: number, row: number };
	const keys: string[] = [];
	for ( let r = Math.min( p.row, q.row ); r <= Math.max( p.row, q.row ); r ++ ) {

		for ( let c = Math.min( p.col, q.col ); c <= Math.max( p.col, q.col ); c ++ ) keys.push( `${ sheet }!${ addrOf( c, r ) }` );

	}

	return keys;

}

// --- Functions ---------------------------------------------------------------------------

// the values of the arguments, the lists opened at every depth
const flat = ( args: Evaluated[] ): ( CellValue | undefined )[] => args.flatMap( ( a ) => ( Array.isArray( a ) ? flat( a ) : [ a ] ) );
const nums = ( args: Evaluated[] ): number[] => flat( args ).filter( ( v ): v is number => typeof v === 'number' );
const num = ( v: Evaluated ): number => ( typeof v === 'number' ? v : typeof v === 'boolean' ? Number( v ) : v == null || v === '' ? 0 : Number( v ) || 0 );
const roundTo = ( v: Evaluated, d: number, how: ( x: number ) => number = Math.round ): number => {

	const k = 10 ** d;
	return how( num( v ) * k ) / k;

};

// The comparisons of JavaScript, as the formulas had them (text compares as text).
const loose = ( v: Evaluated ): number => v as unknown as number;

const FUNCTIONS: Record<string, ( ...args: Evaluated[] ) => Evaluated> = {
	SUM: ( ...a ) => nums( a ).reduce( ( s, v ) => s + v, 0 ),
	COUNT: ( ...a ) => nums( a ).length,
	COUNTA: ( ...a ) => flat( a ).filter( ( v ) => v != null && v !== '' ).length,
	AVERAGE: ( ...a ) => {

		const n = nums( a );
		return n.length ? n.reduce( ( s, v ) => s + v, 0 ) / n.length : 0;

	},
	MIN: ( ...a ) => Math.min( ...nums( a ) ),
	MAX: ( ...a ) => Math.max( ...nums( a ) ),
	ABS: ( v ) => Math.abs( num( v ) ),
	ROUND: ( v, d = 0 ) => roundTo( v, num( d ) ),
	ROUNDUP: ( v, d = 0 ) => roundTo( v, num( d ), ( x ) => Math.sign( x ) * Math.ceil( Math.abs( x ) - 1e-9 ) ),
	ROUNDDOWN: ( v, d = 0 ) => roundTo( v, num( d ), Math.trunc ),
	CEILING: ( v, s = 1 ) => ( num( s ) ? Math.ceil( num( v ) / num( s ) - 1e-9 ) * num( s ) : 0 ),
	FLOOR: ( v, s = 1 ) => ( num( s ) ? Math.floor( num( v ) / num( s ) + 1e-9 ) * num( s ) : 0 ),
	IF: ( c, a = true, b = false ) => ( c ? a : b ),
	IFERROR: ( v, alt ) => ( v instanceof Error || ( typeof v === 'number' && ! Number.isFinite( v ) ) ? alt : v ),
};

// --- The model ---------------------------------------------------------------------------

/** A cell whose page value is not the workbook's. */
export interface CheckResult {
	key: string;
	formula: string | null | undefined;
	workbook: CellValue | undefined;
	page: Evaluated;
	error: string | undefined;
}

/** The workbook computed in the page. */
export interface SheetModel {
	json: WorkbookJson;
	/** The value of a cell: ( sheet, address ) or ( "Sheet!A1" ). */
	value: ( sheet: string, addr?: string ) => Evaluated;
	/** The cell of the workbook, or undefined. */
	cell: ( sheet: string, addr: string ) => SheetCell | undefined;
	/** Every cell of a sheet. */
	cellsOf: ( sheet: string ) => SheetCell[];
	/** A number typed in the page instead of the workbook's (an input, or a formula result). */
	set: ( key: string, v: CellValue ) => void;
	/** Undoes a value typed in the page; all of them with no key. */
	reset: ( key?: string | null ) => void;
	overrides: () => Record<string, CellValue>;
	isSet: ( key: string ) => boolean;
	/** A fixed number (not a formula, not a label): what the page lets you change. */
	isInput: ( sheet: string, addr: string ) => boolean;
	/** The cells that this one reads (one step). */
	refs: ( sheet: string, addr: string ) => string[];
	/** Cells whose page value is not the workbook's; null when a value is typed in the page. */
	check: () => CheckResult[] | null;
	/** Calls fn after each change; returns the function that stops it. */
	onChange: ( fn: () => void ) => () => boolean;
}

const messageOf = ( error: unknown ): string => ( error instanceof Error ? error.message : String( error ) );

/** The workbook sheets of the JSON, computed in the page. */
export function sheetModel( json: WorkbookJson, { overrides = {} }: { overrides?: Record<string, CellValue> } = {} ): SheetModel {

	const cells = new Map<string, SheetCell>(); // "Sheet!A1" -> { v, f, nf, b, tree }
	for ( const [ sheet, s ] of Object.entries( json.sheets ) ) {

		for ( const [ addr, c ] of Object.entries( s.cells ) ) cells.set( `${ sheet }!${ addr }`, { ...c, sheet, addr } );

	}

	const external = new Map( Object.entries( json.external ?? {} ) );
	const set = new Map<string, CellValue>( Object.entries( overrides ) );
	let cache = new Map<string, Evaluated>();
	const listeners = new Set<() => void>();

	const treeOf = ( cell: SheetCell ): FormulaNode | null => {

		if ( cell.tree === undefined ) {

			try {

				cell.tree = parseFormula( cell.f ?? '' );

			} catch ( error ) {

				cell.tree = null;
				cell.error = messageOf( error );

			}

		}

		return cell.tree;

	};

	function value( sheet: string, addr?: string ): Evaluated {

		const key = addr ? `${ sheet }!${ addr }` : sheet;
		if ( set.has( key ) ) return set.get( key );
		if ( cache.has( key ) ) return cache.get( key );
		const cell = cells.get( key );
		let v: Evaluated;
		if ( ! cell ) v = external.has( key ) ? external.get( key ) : null;
		else if ( ! cell.f ) v = cell.v;
		else {

			cache.set( key, cell.v ); // a loop reads the cached value instead of running forever
			const tree = treeOf( cell );
			try {

				v = tree ? evaluate( tree, cell.sheet ) : cell.v;

			} catch ( error ) {

				cell.error = messageOf( error );
				v = cell.v;

			}

		}

		cache.set( key, v );
		return v;

	}

	function evaluate( n: FormulaNode, sheet: string ): Evaluated {

		switch ( n.k ) {

			case 'num': case 'str': return n.v;
			case 'ref': {

				const keys = expand( n.sheet ?? sheet, n.v );
				return n.v.includes( ':' ) ? keys.map( ( k ) => value( k ) ) : value( keys[ 0 ] as string );

			}

			case 'neg': return - num( evaluate( n.a, sheet ) );
			case 'pct': return num( evaluate( n.a, sheet ) ) / 100;
			case 'fn': {

				const fn = FUNCTIONS[ n.name ];
				if ( ! fn ) throw new Error( `Function ${ n.name } is not known` );
				return fn( ...n.args.map( ( a ) => evaluate( a, sheet ) ) );

			}

			case 'bin': {

				const a = evaluate( n.a, sheet );
				const b = evaluate( n.b, sheet );
				switch ( n.op ) {

					case '+': return num( a ) + num( b );
					case '-': return num( a ) - num( b );
					case '*': return num( a ) * num( b );
					case '/': return num( a ) / num( b );
					case '^': return num( a ) ** num( b );
					case '&': return `${ a ?? '' }${ b ?? '' }`;
					case '=': return a === b;
					case '<>': return a !== b;
					case '<': return loose( a ) < loose( b );
					case '>': return loose( a ) > loose( b );
					case '<=': return loose( a ) <= loose( b );
					case '>=': return loose( a ) >= loose( b );

				}

				throw new Error( `Cannot compute ${ n.k }` );

			}

		}

	}

	const changed = (): void => {

		cache = new Map();
		for ( const fn of listeners ) fn();

	};

	return {
		json,
		value,
		cell: ( sheet, addr ) => cells.get( `${ sheet }!${ addr }` ),
		cellsOf: ( sheet ) => [ ...cells.values() ].filter( ( c ) => c.sheet === sheet ),
		set( key, v ) {

			set.set( key, v );
			changed();

		},
		reset( key ) {

			if ( key == null ) set.clear();
			else set.delete( key );
			changed();

		},
		overrides: () => Object.fromEntries( set ),
		isSet: ( key ) => set.has( key ),
		isInput: ( sheet, addr ) => {

			const c = cells.get( `${ sheet }!${ addr }` );
			return Boolean( c ) && ! c?.f && typeof c?.v === 'number';

		},
		refs: ( sheet, addr ) => {

			const c = cells.get( `${ sheet }!${ addr }` );
			const tree = c?.f ? treeOf( c ) : null;
			return tree ? refsOf( tree, sheet ) : [];

		},
		check() {

			if ( set.size ) return null;
			const out: CheckResult[] = [];
			for ( const c of cells.values() ) {

				if ( ! c.f ) continue;
				const v = value( c.sheet, c.addr );
				const same = typeof c.v === 'number' ? Math.abs( num( v ) - c.v ) <= Math.max( 1e-6, Math.abs( c.v ) * 1e-9 ) : String( v ?? '' ) === String( c.v ?? '' );
				if ( ! same || c.error ) out.push( { key: `${ c.sheet }!${ c.addr }`, formula: c.f, workbook: c.v, page: v, error: c.error } );

			}

			return out;

		},
		onChange: ( fn ) => {

			listeners.add( fn );
			return () => listeners.delete( fn );

		},
	};

}

// --- Number formats ----------------------------------------------------------------------

/** A value with the cell's Excel number format (the common cases: $, %, decimals, ( ) for negatives, - for zero). */
export function formatCell( v: Evaluated, nf?: string | null ): string {

	if ( typeof v !== 'number' ) return v == null ? '' : String( v ).replace( /�/g, '≈' );
	if ( ! Number.isFinite( v ) ) return '#DIV/0!';
	const parts = ( nf ?? '' ).split( ';' );
	const neg = v < 0 && parts.length > 1;
	const zero = v === 0 && parts.length > 2;
	let fmt = zero ? parts[ 2 ] : neg ? parts[ 1 ] : parts[ 0 ];
	fmt = fmt ?? '';
	if ( zero && /^\s*\\?-\s*$/.test( fmt.replace( /[_*].|"/g, '' ) ) ) return '–';
	const clean = fmt.replace( /\[[^\]]*\]/g, '' ).replace( /_./g, '' ).replace( /\*./g, '' );
	const pct = clean.includes( '%' );
	const dec = ( /0\.(0+)/.exec( clean )?.[ 1 ]?.length ) ?? ( nf ? 0 : null );
	const n = Math.abs( pct ? v * 100 : v );
	const body = dec == null
		? ( Math.abs( v ) >= 1000 || Number.isInteger( v ) ? Math.round( n ).toLocaleString( 'en-US' ) : Number( n.toPrecision( 6 ) ).toLocaleString( 'en-US' ) )
		: n.toLocaleString( 'en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: clean.includes( ',' ) || ! nf } );
	const tagged = /\[\$([^-\]]*)/.exec( fmt )?.[ 1 ];
	const money = tagged || ( /\$/.test( clean ) ? '$' : /€/.test( clean ) ? '€' : /£/.test( clean ) ? '£' : '' );
	const text = `${ money }${ body }${ pct ? '%' : '' }`;
	if ( v < 0 ) return neg && clean.includes( '(' ) ? `(${ text })` : `-${ text }`;
	return text;

}
