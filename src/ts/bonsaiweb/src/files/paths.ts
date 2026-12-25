// This file was generated with the assistance of an AI coding tool.

const isAbsolute = ( path: string ) => /^([a-z]:|\/)/i.test( path );

/** The path to a file from the folder of another one: from `costs/budget.ifc` to `models/a.ifc` it is `../models/a.ifc`. */
export function relativePath( from: string, to: string ): string {

	if ( isAbsolute( to ) ) return to;
	const [ here, there ] = [ from.split( '/' ).slice( 0, - 1 ), to.split( '/' ) ];
	while ( here.length && here[ 0 ] === there[ 0 ] ) {

		here.shift();
		there.shift();

	}

	return [ ...here.map( () => '..' ), ...there ].join( '/' );

}

/** Where a path leads that starts at the folder of another file. */
export function followPath( from: string, path: string ): string {

	if ( isAbsolute( path ) ) return path;
	const parts = from.split( '/' ).slice( 0, - 1 );
	for ( const part of path.split( '/' ) ) if ( part === '..' ) parts.pop(); else if ( part !== '.' ) parts.push( part );
	return parts.join( '/' );

}
