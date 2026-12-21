// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

// esbuild plugin: turns bare imports ("ifcopenshell", "@aeco-dev/gui") into
// URLs, so a browser loads the output with no import map and no install.
//
//   mode 'cdn'    https://cdn.jsdelivr.net/npm/<name>@<version>/<file>, at the
//                 version package-lock.json records (so a dev `npm link`
//                 does not leak into it), else the installed one
//   mode 'local'  a relative URL to the installed file: node_modules, or the
//                 checkout a linked package (file:, npm link) points to
//
// The file is picked through the package's "exports" with the conditions
// cdn, browser, import, default. A package that ships a build for direct
// browser loading (its own imports already URLs) exposes it as "cdn".
//
// `import url from 'pkg/file.css?url'` gives the file's absolute URL as a
// string instead of importing it.
//
// Options:
//   mode       'cdn' (default) or 'local'
//   packages   names to rewrite; the rest are bundled. Default: every package.
//   outputDir  ( importer ) => the folder the importer's output lands in, for
//              relative URLs in 'local' mode. Default: the build's outdir.
//   cdn        the CDN base. Default: https://cdn.jsdelivr.net/npm

import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const CONDITIONS = [ 'cdn', 'browser', 'import', 'default' ];
const URL_NAMESPACE = 'browser-imports-url';

function splitSpecifier( specifier ) {

	const parts = specifier.split( '/' );
	const length = specifier.startsWith( '@' ) ? 2 : 1;
	return { name: parts.slice( 0, length ).join( '/' ), subpath: parts.slice( length ).join( '/' ) };

}

function findPackage( name, fromDir ) {

	for ( let dir = fromDir; ; dir = dirname( dir ) ) {

		const candidate = join( dir, 'node_modules', name );
		if ( existsSync( join( candidate, 'package.json' ) ) ) return candidate;
		if ( dirname( dir ) === dir ) return null;

	}

}

// The version package-lock.json records for a package, or null. A dev
// `npm link` does not change it, so a CDN build stays on the locked version.
function lockedVersion( name, fromDir ) {

	for ( let dir = fromDir; ; dir = dirname( dir ) ) {

		const lockFile = join( dir, 'package-lock.json' );
		if ( existsSync( lockFile ) ) {

			const entry = JSON.parse( readFileSync( lockFile, 'utf8' ) ).packages?.[ `node_modules/${ name }` ];
			return entry && ! entry.link ? entry.version ?? null : null;

		}

		if ( dirname( dir ) === dir ) return null;

	}

}

function pickTarget( target ) {

	if ( typeof target === 'string' ) return target;
	if ( Array.isArray( target ) ) {

		for ( const item of target ) {

			const picked = pickTarget( item );
			if ( picked ) return picked;

		}

		return null;

	}

	if ( target && typeof target === 'object' ) {

		for ( const condition of CONDITIONS ) {

			if ( condition in target ) {

				const picked = pickTarget( target[ condition ] );
				if ( picked ) return picked;

			}

		}

	}

	return null;

}

// The file a package subpath points to, relative to the package root.
function resolveExport( pkg, subpath ) {

	const key = subpath ? `./${ subpath }` : '.';
	const { exports } = pkg;
	if ( exports === undefined ) return subpath || pkg.module || pkg.main || 'index.js';

	const map = typeof exports === 'string' || Array.isArray( exports ) || ! Object.keys( exports ).some( ( k ) => k.startsWith( '.' ) )
		? { '.': exports }
		: exports;

	if ( key in map ) return pickTarget( map[ key ] );

	for ( const [ pattern, target ] of Object.entries( map ) ) {

		const star = pattern.indexOf( '*' );
		if ( star < 0 ) continue;
		const prefix = pattern.slice( 0, star );
		const suffix = pattern.slice( star + 1 );
		if ( key.length < prefix.length + suffix.length || ! key.startsWith( prefix ) || ! key.endsWith( suffix ) ) continue;
		const picked = pickTarget( target );
		return picked && picked.replaceAll( '*', key.slice( prefix.length, key.length - suffix.length ) );

	}

	return null;

}

function toUrlPath( path ) {

	const url = path.split( sep ).join( '/' );
	return url.startsWith( '../' ) ? url : `./${ url }`;

}

export function browserImports( { mode = 'cdn', packages = null, outputDir = null, cdn = 'https://cdn.jsdelivr.net/npm' } = {} ) {

	if ( mode !== 'cdn' && mode !== 'local' ) throw new Error( `browserImports: unknown mode "${ mode }"` );

	return {
		name: 'browser-imports',
		setup( build ) {

			const workingDir = build.initialOptions.absWorkingDir ?? process.cwd();
			const outdir = resolve( workingDir, build.initialOptions.outdir ?? '.' );
			const warned = new Set();

			function urlFor( specifier, importer, resolveDir ) {

				const { name, subpath } = splitSpecifier( specifier );
				const packageDir = findPackage( name, resolveDir || workingDir );
				if ( ! packageDir ) return { error: `${ specifier }: package "${ name }" is not installed` };

				const pkg = JSON.parse( readFileSync( join( packageDir, 'package.json' ), 'utf8' ) );
				const target = resolveExport( pkg, subpath );
				if ( ! target ) return { error: `${ specifier }: "${ name }" exports no "${ subpath ? `./${ subpath }` : '.' }"` };
				const file = target.replace( /^\.\//, '' );

				const realDir = realpathSync( packageDir );
				const linked = ! realDir.split( sep ).includes( 'node_modules' );

				if ( mode === 'local' ) {

					const path = join( realDir, file );
					if ( ! existsSync( path ) ) return { error: `${ specifier }: ${ path } does not exist. Build ${ name } first.` };
					const from = outputDir ? outputDir( importer ) : outdir;
					return { url: toUrlPath( relative( from, path ) ) };

				}

				// A linked checkout's version may not be on npm: use the locked one.
				const version = linked ? lockedVersion( name, workingDir ) ?? pkg.version : pkg.version;
				if ( linked && version === pkg.version && ! warned.has( name ) ) {

					warned.add( name );
					console.warn( `browser-imports: ${ name } is linked from ${ realDir } and not locked to an npm version. Its URL assumes ${ name }@${ version } is on npm with ${ file }.` );

				}

				return { url: `${ cdn }/${ name }@${ version }/${ file }` };

			}

			build.onResolve( { filter: /^[^./]/ }, ( args ) => {

				if ( args.kind === 'entry-point' ) return undefined;
				if ( /^[a-zA-Z]:[\\/]/.test( args.path ) ) return undefined; // a Windows path
				if ( /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test( args.path ) ) return { path: args.path, external: true }; // already a URL

				const asUrl = args.path.endsWith( '?url' );
				const specifier = asUrl ? args.path.slice( 0, - 4 ) : args.path;
				if ( packages && ! packages.includes( splitSpecifier( specifier ).name ) ) return undefined;

				const { url, error } = urlFor( specifier, args.importer, args.resolveDir );
				if ( error ) return { errors: [ { text: error } ] };
				if ( asUrl ) return { path: url, namespace: URL_NAMESPACE };
				return { path: url, external: true };

			} );

			build.onLoad( { filter: /.*/, namespace: URL_NAMESPACE }, ( args ) => ( {
				contents: `export default new URL( ${ JSON.stringify( args.path ) }, import.meta.url ).href;`,
				loader: 'js',
			} ) );

		},
	};

}
