// This file was generated with the assistance of an AI coding tool.
//
// Small DOM helpers and the stylesheet of the library editor panels.

export function h( tag, attrs = {}, ...children ) {

	const el = document.createElement( tag );
	for ( const [ key, value ] of Object.entries( attrs ?? {} ) ) {

		if ( value === null || value === undefined || value === false ) continue;
		if ( key === 'class' ) el.className = value;
		else if ( key === 'style' && typeof value === 'object' ) Object.assign( el.style, value );
		else if ( key.startsWith( 'on' ) && typeof value === 'function' ) el.addEventListener( key.slice( 2 ).toLowerCase(), value );
		else if ( key === 'value' ) el.value = value;
		else if ( key === 'checked' ) el.checked = Boolean( value );
		else if ( value === true ) el.setAttribute( key, '' );
		else el.setAttribute( key, value );

	}

	for ( const child of children.flat( Infinity ) ) {

		if ( child === null || child === undefined || child === false ) continue;
		el.append( child instanceof Node ? child : document.createTextNode( String( child ) ) );

	}

	return el;

}

export const svgNS = 'http://www.w3.org/2000/svg';

export function svg( tag, attrs = {}, ...children ) {

	const el = document.createElementNS( svgNS, tag );
	for ( const [ k, v ] of Object.entries( attrs ) ) if ( v !== null && v !== undefined ) el.setAttribute( k, v );
	for ( const child of children.flat() ) if ( child ) el.append( child );
	return el;

}

export const fmt = ( v, digits = 4 ) => ( typeof v === 'number' ? String( + v.toFixed( digits ) ) : v ?? '' );

export function parseValue( text ) {

	const t = String( text ).trim();
	if ( t === '' ) return null;
	if ( t === 'true' || t === 'false' ) return t === 'true';
	if ( /^-?\d+(\.\d+)?(e-?\d+)?$/i.test( t ) ) return Number( t );
	return t;

}

/** Parse "x, y, z" (or JSON) into numbers. */
export function parseVector( text, size = 3 ) {

	const t = String( text ).trim();
	const values = t.startsWith( '[' ) ? JSON.parse( t ) : t.split( /[\s,;]+/ ).filter( Boolean ).map( Number );
	if ( values.length !== size || values.some( Number.isNaN ) ) throw new Error( `Expected ${ size } numbers: ${ text }` );
	return values;

}

/** "x y; x y; …" or JSON → [[x, y]…]. */
export function parsePoints( text, size = 2 ) {

	const t = String( text ).trim();
	if ( t.startsWith( '[' ) ) return JSON.parse( t );
	return t.split( /[;\n]+/ ).map( ( p ) => p.trim() ).filter( Boolean ).map( ( p ) => parseVector( p, size ) );

}

export const hexColour = ( [ r, g, b ] = [ 0.7, 0.7, 0.7 ] ) => '#' + [ r, g, b ].map( ( c ) => Math.round( Math.max( 0, Math.min( 1, c ) ) * 255 ).toString( 16 ).padStart( 2, '0' ) ).join( '' );
export const rgbColour = ( hex ) => [ 1, 3, 5 ].map( ( i ) => parseInt( hex.slice( i, i + 2 ), 16 ) / 255 );

export function download( name, text, type = 'text/plain' ) {

	const url = URL.createObjectURL( new Blob( [ text ], { type } ) );
	const a = h( 'a', { href: url, download: name } );
	document.body.append( a );
	a.click();
	a.remove();
	setTimeout( () => URL.revokeObjectURL( url ), 1000 );

}

export function readFileText( accept ) {

	return new Promise( ( resolve ) => {

		const input = h( 'input', { type: 'file', accept, style: { display: 'none' } } );
		input.addEventListener( 'change', async () => {

			const file = input.files?.[ 0 ];
			resolve( file ? { name: file.name, text: await file.text() } : null );
			input.remove();

		}, { once: true } );
		document.body.append( input );
		input.click();

	} );

}

let styled = false;

export function ensureStyles() {

	if ( styled ) return;
	styled = true;
	document.head.append( h( 'style', { id: 'library-editor-styles' }, `
.lib { display: flex; flex-direction: column; gap: 8px; font-size: var(--dui-font-size-sm, 12px); color: var(--dui-color-text); min-width: 0; }
.lib-row { display: flex; gap: 4px; align-items: center; flex-wrap: wrap; }
.lib-row > .grow { flex: 1 1 auto; min-width: 0; }
.lib button { font: inherit; padding: 3px 8px; border-radius: var(--dui-radius, 4px); border: 1px solid var(--dui-color-border); background: var(--dui-color-control, transparent); color: inherit; cursor: pointer; }
.lib button:hover { background: var(--dui-color-surface-hover); }
.lib button.primary { background: var(--dui-color-accent); color: var(--dui-color-on-accent, #fff); border-color: transparent; }
.lib button.danger { color: var(--dui-color-danger, #e55); }
.lib button:disabled { opacity: 0.45; cursor: default; }
.lib button.icon { padding: 1px 6px; }
.lib input, .lib select, .lib textarea { font: inherit; color: inherit; background: var(--dui-surface-control-bg, rgba(0,0,0,0.15)); border: 1px solid var(--dui-color-border); border-radius: var(--dui-radius, 4px); padding: 3px 5px; min-width: 0; box-sizing: border-box; }
.lib input[type=number] { width: 80px; }
.lib input[type=color] { padding: 0; width: 32px; height: 24px; }
.lib textarea { width: 100%; font-family: var(--dui-font-mono, monospace); font-size: 11px; }
.lib-tabs { display: flex; gap: 2px; border-bottom: 1px solid var(--dui-color-border); }
.lib-tabs button { border: none; border-bottom: 2px solid transparent; border-radius: 0; background: none; padding: 4px 8px; }
.lib-tabs button.on { border-bottom-color: var(--dui-color-accent); color: var(--dui-color-accent); }
.lib-list { display: flex; flex-direction: column; }
.lib-group { color: var(--dui-color-text-muted); font-size: var(--dui-font-size-xs, 11px); text-transform: uppercase; letter-spacing: .04em; padding: 6px 4px 2px; }
.lib-item { display: flex; gap: 6px; align-items: center; padding: 3px 6px; border-radius: var(--dui-radius, 4px); cursor: pointer; }
.lib-item:hover { background: var(--dui-color-surface-hover); }
.lib-item.on { background: var(--dui-color-accent-soft, rgba(80,160,255,.2)); }
.lib-item .name { flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lib-item .meta, .lib .muted { color: var(--dui-color-text-muted); font-size: var(--dui-font-size-xs, 11px); }
.lib-badge { font-size: 10px; padding: 0 4px; border-radius: 3px; border: 1px solid var(--dui-color-border); color: var(--dui-color-text-muted); }
.lib-badge.p { border-color: var(--dui-color-accent); color: var(--dui-color-accent); }
.lib-swatch { width: 12px; height: 12px; border-radius: 2px; border: 1px solid var(--dui-color-border); flex: none; }
.lib details { border: 1px solid var(--dui-color-border); border-radius: var(--dui-radius, 4px); padding: 4px 8px; }
.lib details > summary { cursor: pointer; font-weight: 600; padding: 2px 0; }
.lib details[open] > summary { margin-bottom: 6px; }
.lib table { width: 100%; border-collapse: collapse; }
.lib td, .lib th { padding: 2px 4px; text-align: left; vertical-align: middle; border-bottom: 1px solid var(--dui-color-separator, rgba(128,128,128,.15)); }
.lib th { color: var(--dui-color-text-muted); font-weight: 500; }
.lib td input:not([type=checkbox]):not([type=color]) { width: 100%; }
.lib-banner { background: var(--dui-color-accent-soft, rgba(80,160,255,.2)); border: 1px solid var(--dui-color-accent); border-radius: var(--dui-radius, 4px); padding: 6px; display: flex; flex-direction: column; gap: 6px; }
.lib-error { color: var(--dui-color-danger, #e55); white-space: pre-wrap; }
.lib-ok { color: var(--dui-color-success, #4c4); }
.lib-warn { color: var(--dui-color-warning, #fb3); }
.lib-stack { display: flex; height: 22px; border-radius: 3px; overflow: hidden; border: 1px solid var(--dui-color-border); }
.lib-stack > div { display: flex; align-items: center; justify-content: center; font-size: 10px; color: #000a; overflow: hidden; white-space: nowrap; }
.lib-sketch { width: 100%; height: 220px; background: var(--dui-surface-control-bg, rgba(0,0,0,.15)); border: 1px solid var(--dui-color-border); border-radius: var(--dui-radius, 4px); cursor: crosshair; }
.lib-form { display: grid; grid-template-columns: max-content 1fr; gap: 4px 8px; align-items: center; }
.lib-form > label { color: var(--dui-color-text-muted); }
.lib-empty { color: var(--dui-color-text-muted); padding: 12px 4px; text-align: center; }
` ) );

}
