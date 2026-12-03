// This file was generated with the assistance of an AI coding tool.
//
// The one DOM helper of the add-ons. Panels and sheets build their elements
// with it; tests/rules.test.mjs refuses a second copy.
//
//   h( 'button', { class: 'primary', onclick: () => …, dataset: { id } }, 'Save' )
//
// An attribute that is null, undefined or false is left out; true sets an
// empty attribute. Children may be nested arrays; null, undefined and false
// are skipped, and anything that is not a Node becomes text.

export function h( tag, attrs = {}, ...children ) {

	const el = document.createElement( tag );
	for ( const [ key, value ] of Object.entries( attrs ?? {} ) ) {

		if ( value === null || value === undefined || value === false ) continue;
		if ( key === 'class' ) el.className = value;
		else if ( key === 'style' && typeof value === 'object' ) Object.assign( el.style, value );
		else if ( key === 'dataset' ) Object.assign( el.dataset, value );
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
