// This file was generated with the assistance of an AI coding tool.
//
// The ids and relative paths of a project: model ids, the names inside a
// project zip or a dropped folder, and the .ifc / .ifcview pairs.

export function newId() {

	if ( globalThis.crypto?.randomUUID ) return globalThis.crypto.randomUUID();
	return `m-${ Date.now().toString( 36 ) }-${ Math.random().toString( 36 ).slice( 2, 10 ) }`;

}

export function normalizeRelativePath( path ) {

	if ( typeof path !== 'string' ) return '';
	let name = path.replace( /\\/g, '/' ).replace( /^\.\//, '' );
	while ( name.startsWith( '/' ) ) name = name.slice( 1 );
	if ( ! name || name.endsWith( '/' ) ) return '';
	if ( name.split( '/' ).some( ( part ) => part === '..' ) ) return '';
	return name;

}

export function basename( path ) {

	const name = normalizeRelativePath( path );
	const cut = name.lastIndexOf( '/' );
	return cut === - 1 ? name : name.slice( cut + 1 );

}

// `.ifc` → `.ifcview` with the same directory. Anything else returns ''.
export function sidecarPath( path ) {

	const name = normalizeRelativePath( path );
	if ( ! /\.ifc$/i.test( name ) ) return '';
	return name.replace( /\.ifc$/i, '.ifcview' );

}

// The live file is the model path. A sidecar name is only the path when
// there is no `.ifc`.
export function ifcPathFor( path ) {

	const name = normalizeRelativePath( path );
	if ( /\.ifcview$/i.test( name ) ) return name.replace( /\.ifcview$/i, '.ifc' );
	return name;

}

export function isProjectPath( path ) {

	const name = String( path ).toLowerCase();
	return name.endsWith( '.ifcfed' ) && ! name.endsWith( '.ifcfed.manifest' );

}

// Case-sensitive, then one case-insensitive match.
export function lookupFile( files, path ) {

	const name = normalizeRelativePath( path );
	if ( ! name ) return null;
	if ( files.has( name ) ) return { path: name, bytes: files.get( name ) };
	const lower = name.toLowerCase();
	for ( const [ key, bytes ] of files ) {

		if ( key.toLowerCase() === lower ) return { path: key, bytes };

	}

	return null;

}
