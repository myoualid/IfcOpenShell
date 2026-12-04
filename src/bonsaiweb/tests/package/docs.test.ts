// This file was generated with the assistance of an AI coding tool.
//
// The guides name only what the package has: each name a code sample of
// README.md or docs/*.md imports from @aeco-dev/bonsaiweb is an export of
// that entry, as the reference (docs/reference/api.json) lists them. npm run
// docs:check keeps the reference itself in step with the code.

import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ROOT } from '../helpers/source.js';

interface Api {
	functions: Array<{ module: string, items: Array<{ name: string }> }>;
}

const api = JSON.parse( readFileSync( `${ ROOT }/docs/reference/api.json`, 'utf8' ) ) as Api;
// the main entry has several pages: the project and engine, and each domain
const exported = new Map<string, Set<string>>();
for ( const entry of api.functions ) {

	const names = exported.get( entry.module ) ?? new Set();
	for ( const item of entry.items ) names.add( item.name );
	exported.set( entry.module, names );

}

const guides = [ 'README.md', ...readdirSync( `${ ROOT }/docs` ).filter( ( name ) => name.endsWith( '.md' ) ).map( ( name ) => `docs/${ name }` ) ];

it( 'imports in the guides name exports of the package', () => {

	const wrong: string[] = [];
	let count = 0;
	for ( const guide of guides ) {

		const text = readFileSync( `${ ROOT }/${ guide }`, 'utf8' );
		for ( const [ , names, module ] of text.matchAll( /import \{([^}]+)\} from '(@aeco-dev\/bonsaiweb(?:\/[a-z]+)?)'/g ) ) {

			const known = exported.get( module! );
			for ( const name of names!.split( ',' ).map( ( item ) => item.trim() ).filter( ( item ) => item && item !== '…' ) ) {

				count += 1;
				if ( ! known?.has( name ) ) wrong.push( `${ guide }: ${ name } from ${ module }` );

			}

		}

	}

	expect( count ).toBeGreaterThan( 30 );
	expect( wrong ).toEqual( [] );

} );
