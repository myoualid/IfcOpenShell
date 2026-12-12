// This file was generated with the assistance of an AI coding tool.
//
// The one DOM helper of the review: el( tag, props, ...children ).
//
// props: className, style (an object or text), dataset, on<event>
// listeners, the properties of the element (value, checked…), and any other
// key as an attribute ('aria-label', 'data-key', tabindex…). A prop that is
// null, undefined or false is not set; true is an empty attribute.
// children: nodes, text and numbers, in arrays at any depth; null,
// undefined and false add nothing.

/** What el() takes as a child. */
export type Child = Node | string | number | null | undefined | false | Child[];

/** What el() takes as props. */
export type Props = Record<string, unknown>;

/** Adds the children to a node. */
export function append( node: Node & ParentNode, children: Child[] ): void {

	for ( const child of children ) {

		if ( child == null || child === false ) continue;
		if ( Array.isArray( child ) ) append( node, child );
		else node.append( typeof child === 'string' || typeof child === 'number' ? document.createTextNode( String( child ) ) : child );

	}

}

/** Sets the props on an element. */
export function setProps( node: Element, props: Props ): void {

	for ( const [ key, value ] of Object.entries( props ) ) {

		if ( value == null || value === false ) continue;
		if ( key === 'className' ) node.setAttribute( 'class', String( value ) );
		else if ( key === 'style' && typeof value === 'object' ) Object.assign( ( node as HTMLElement ).style, value );
		else if ( key === 'dataset' && typeof value === 'object' ) Object.assign( ( node as HTMLElement ).dataset, value );
		else if ( key.startsWith( 'on' ) && typeof value === 'function' ) node.addEventListener( key.slice( 2 ).toLowerCase(), value as EventListener );
		else if ( key in node && key !== 'list' && key !== 'style' && ! ( node instanceof SVGElement ) ) ( node as unknown as Record<string, unknown> )[ key ] = value;
		else node.setAttribute( key, value === true ? '' : String( value ) );

	}

}

/** An HTML element. */
export function el<K extends keyof HTMLElementTagNameMap>( tag: K, props?: Props, ...children: Child[] ): HTMLElementTagNameMap[K];
export function el( tag: string, props?: Props, ...children: Child[] ): HTMLElement;
export function el( tag: string, props: Props = {}, ...children: Child[] ): HTMLElement {

	const node = document.createElement( tag );
	setProps( node, props );
	append( node, children );
	return node;

}

/** An SVG element. Every prop but className, style, dataset and listeners is an attribute. */
export function svgEl<K extends keyof SVGElementTagNameMap>( tag: K, props?: Props, ...children: Child[] ): SVGElementTagNameMap[K];
export function svgEl( tag: string, props?: Props, ...children: Child[] ): SVGElement;
export function svgEl( tag: string, props: Props = {}, ...children: Child[] ): SVGElement {

	const node = document.createElementNS( 'http://www.w3.org/2000/svg', tag );
	setProps( node, props );
	append( node, children );
	return node;

}
