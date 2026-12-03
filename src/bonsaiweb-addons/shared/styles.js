// This file was generated with the assistance of an AI coding tool.
//
// Links the schedule and review stylesheets once. The path is the same from
// the source (addons/shared/) and from the build (addons/dist/shared/).

const SHEETS = [ 'schedules.css', 'review.css' ];

if ( typeof document !== 'undefined' ) {

	for ( const name of SHEETS ) {

		const id = `bonsai-addon-${ name.replace( '.css', '' ) }`;
		if ( document.getElementById( id ) ) continue;
		const link = document.createElement( 'link' );
		link.id = id;
		link.rel = 'stylesheet';
		link.href = new URL( `../shared/${ name }`, import.meta.url ).href;
		document.head.append( link );

	}

}
