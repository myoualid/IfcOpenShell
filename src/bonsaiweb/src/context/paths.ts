// This file was generated with the assistance of an AI coding tool.
//
// The ids and relative paths of a context: model ids, the names inside a
// context zip or a dropped folder, and the .ifc / .ifcview pairs.

export function newId(): string {

	return crypto.randomUUID();

}

/**
 * A path inside a context: forward slashes, no leading slash, no '..'.
 * '' when it is not one.
 */
export function normalizeRelativePath( path: unknown ): string {

	if ( typeof path !== 'string' ) return '';
	let name = path.replace( /\\/g, '/' ).replace( /^\.\//, '' );
	while ( name.startsWith( '/' ) ) name = name.slice( 1 );
	if ( ! name || name.endsWith( '/' ) ) return '';
	if ( name.split( '/' ).some( ( part ) => part === '..' ) ) return '';
	return name;

}

export function basename( path: unknown ): string {

	const name = normalizeRelativePath( path );
	const cut = name.lastIndexOf( '/' );
	return cut === - 1 ? name : name.slice( cut + 1 );

}

/** `.ifc` → `.ifcview` with the same directory. Anything else returns ''. */
export function sidecarPath( path: unknown ): string {

	const name = normalizeRelativePath( path );
	if ( ! /\.ifc$/i.test( name ) ) return '';
	return name.replace( /\.ifc$/i, '.ifcview' );

}

/**
 * The path of the IFC file of a model: an `.ifcview` path becomes the `.ifc`
 * path beside it. Any other path stays the same.
 */
export function ifcPathFor( path: unknown ): string {

	const name = normalizeRelativePath( path );
	if ( /\.ifcview$/i.test( name ) ) return name.replace( /\.ifcview$/i, '.ifc' );
	return name;

}

export function isContextPath( path: unknown ): boolean {

	const name = String( path ).toLowerCase();
	return name.endsWith( '.ifcfed' ) && ! name.endsWith( '.ifcfed.manifest' );

}

/**
 * Finds the file at a path: first the exact path, then the first path that is
 * different only in letter case.
 */
export function lookupFile<T>( files: Map<string, T>, path: unknown ): { path: string, bytes: T } | null {

	const name = normalizeRelativePath( path );
	if ( ! name ) return null;
	const exact = files.get( name );
	if ( exact !== undefined ) return { path: name, bytes: exact };
	const lower = name.toLowerCase();
	for ( const [ key, bytes ] of files ) {

		if ( key.toLowerCase() === lower ) return { path: key, bytes };

	}

	return null;

}
