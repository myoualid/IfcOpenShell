// This file was generated with the assistance of an AI coding tool.

const RIM = 18;
let lenses = 0;

/** The rim of a glass is a lens: it bends what is behind it, most at the edge. Only Chromium can bend a backdrop, the others keep the blur of the style sheet. */
export function bendGlass( root: ParentNode ): void {

	if ( ! ( 'userAgentData' in navigator ) ) return;
	const store = document.body.appendChild( document.createElementNS( 'http://www.w3.org/2000/svg', 'svg' ) );
	store.setAttribute( 'style', 'position: fixed; width: 0; height: 0' );
	const bent = new WeakMap<Element, { size: string, filter: Element }>();
	const sizes = new ResizeObserver( ( entries ) => entries.forEach( ( { target } ) => {

		const glass = target as HTMLElement;
		const { offsetWidth: width, offsetHeight: height } = glass;
		const size = `${ width } ${ height }`;
		if ( ! width || bent.get( glass )?.size === size ) return;
		const css = getComputedStyle( glass );
		const radius = Math.min( parseFloat( css.borderTopLeftRadius ), width / 2, height / 2 );
		const rim = Math.min( RIM, height / 2 );
		const map = new ImageData( width, height ); // red and green: how far each pixel looks inwards, 128 is not at all
		new Uint32Array( map.data.buffer ).fill( 0xff808080 );
		for ( let y = 0; y < height; y ++ ) for ( let x = 0; x < width; x ++ ) {

			const [ dx, dy ] = [ x + 0.5 - width / 2, y + 0.5 - height / 2 ];
			const [ cx, cy ] = [ Math.abs( dx ) - width / 2 + radius, Math.abs( dy ) - height / 2 + radius ]; // from the centre of the nearest corner
			const corner = cx > 0 && cy > 0;
			const far = corner ? Math.hypot( cx, cy ) : Math.max( cx, cy );
			const edge = 1 - ( radius - far ) / rim; // 1 at the edge, 0 where the rim ends
			if ( edge <= 0 ) continue;
			const slope = 127 * ( 1 - Math.sqrt( 1 - Math.min( edge, 1 ) ** 2 ) );
			const i = 4 * ( y * width + x );
			map.data[ i ] -= slope * Math.sign( dx ) * ( corner ? cx / far : Number( cx >= cy ) );
			map.data[ i + 1 ] -= slope * Math.sign( dy ) * ( corner ? cy / far : Number( cy > cx ) );

		}

		const image = Object.assign( document.createElement( 'canvas' ), { width, height } );
		image.getContext( '2d' )!.putImageData( map, 0, 0 );
		const id = `lens-${ ++ lenses }`; // a new name, or the browser keeps the old lens
		const box = `x="0" y="0" width="${ width }" height="${ height }"`;
		store.insertAdjacentHTML( 'beforeend', `<filter id="${ id }" ${ box } filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
			<feImage href="${ image.toDataURL() }" ${ box } result="map"/>
			<feGaussianBlur in="SourceGraphic" stdDeviation="${ css.getPropertyValue( '--blur' ) }" result="soft"/>
			<feDisplacementMap in="soft" in2="map" scale="${ rim * 3 }" xChannelSelector="R" yChannelSelector="G"/>
		</filter>` );
		glass.style.backdropFilter = `url( #${ id } ) saturate( 1.7 )`;
		bent.get( glass )?.filter.remove();
		bent.set( glass, { size, filter: store.lastElementChild! } );

	} ) );
	for ( const glass of root.querySelectorAll( '.glass' ) ) sizes.observe( glass );

}
