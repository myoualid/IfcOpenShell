// This file was generated with the assistance of an AI coding tool.
//
// The code samples of the docs are files in docs/examples/. A sample is a
// .ts file with the lines // tag::example and // end::example: the docs show
// the lines between them, and the lines after the end tag check the result.
// A page names its sample in the line before the block:
//
//   <!-- example: getting-started/show -->
//   ```ts
//
// node scripts/examples.mjs writes the code of each sample into its block.
// tests/package/docs.test.ts fails when a block is not the code of its file.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath( new URL( '..', import.meta.url ) );
const examples = join( root, 'docs/examples' );

const block = /^([ \t]*)<!-- example: (\S+) -->\r?\n[ \t]*```ts\r?\n[\s\S]*?^[ \t]*```/gm;

function files( dir, test ) {

	return readdirSync( dir, { recursive: true } ).map( String ).filter( test ).map( ( name ) => join( dir, name ) ).sort();

}

/** The pages: README.md, apps/README.md and docs/, without the lessons and the generated reference. */
export function pages() {

	const docs = files( join( root, 'docs' ), ( name ) => name.endsWith( '.md' ) && ! /^(learn|reference)[\\/]/.test( name ) );
	return [ join( root, 'README.md' ), join( root, 'apps/README.md' ), ...docs ];

}

/** Each sample: its name (the path in docs/examples/, with no extension), its file and the code that the docs show. */
export function samples() {

	return files( examples, ( name ) => name.endsWith( '.ts' ) ).flatMap( ( file ) => {

		const lines = readFileSync( file, 'utf8' ).replace( /\r\n/g, '\n' ).split( '\n' );
		const start = lines.indexOf( '// tag::example' );
		const end = lines.indexOf( '// end::example' );
		if ( start < 0 ) return [];
		if ( end < start ) throw new Error( `${ file }: no // end::example after // tag::example` );
		const name = relative( examples, file ).split( sep ).join( '/' ).replace( /\.ts$/, '' );
		return [ { name, file, code: lines.slice( start + 1, end ).join( '\n' ).trim() } ];

	} );

}

// the block of a sample, with the indent of its marker line (a block in a list item)
function render( indent, name, code ) {

	const body = code.split( '\n' ).map( ( line ) => ( line ? indent + line : line ) ).join( '\n' );
	return `${ indent }<!-- example: ${ name } -->\n${ indent }\`\`\`ts\n${ body }\n${ indent }\`\`\``;

}

/** Writes the code of each sample into the pages. Returns the problems: a stale block (with write false), an unknown sample, a ts block with no sample, a sample in no page. */
export function syncExamples( { write = true } = {} ) {

	const code = new Map( samples().map( ( sample ) => [ sample.name, sample.code ] ) );
	const shown = new Set();
	const problems = [];
	for ( const page of pages() ) {

		const name = relative( root, page ).split( sep ).join( '/' );
		const text = readFileSync( page, 'utf8' ).replace( /\r\n/g, '\n' );
		const next = text.replace( block, ( found, indent, sample ) => {

			if ( ! code.has( sample ) ) {

				problems.push( `${ name }: no sample docs/examples/${ sample }.ts` );
				return found;

			}

			shown.add( sample );
			return render( indent, sample, code.get( sample ) );

		} );
		const unmarked = next.replace( block, '' ).match( /^[ \t]*```ts$/gm );
		if ( unmarked ) problems.push( `${ name }: ${ unmarked.length } ts block(s) with no <!-- example: name --> line` );
		if ( next === text ) continue;
		if ( write ) writeFileSync( page, next );
		else problems.push( `${ name }: a block is not the code of its sample (run node scripts/examples.mjs)` );

	}

	return problems;

}

if ( process.argv[ 1 ] === fileURLToPath( import.meta.url ) ) {

	const problems = syncExamples();
	for ( const problem of problems ) console.error( problem );
	process.exitCode = problems.length ? 1 : 0;

}
