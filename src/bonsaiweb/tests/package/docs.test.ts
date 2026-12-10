// This file was generated with the assistance of an AI coding tool.
//
// The code samples of the docs (scripts/examples.mjs). Each ```ts block of
// README.md, apps/README.md and docs/ is the code of a file in
// docs/examples/: npm run typecheck compiles the files, and
// tests/browser/ui/samples.spec.mjs runs them. docs/reference (TypeDoc
// writes it) and docs/learn (learn.spec.mjs runs its cells) are not here.

import { expect, it } from 'vitest';
import * as library from '../../src/index.js';
import { samples, syncExamples } from '../../scripts/examples.mjs';

it( 'each ts block of the docs is the code of its sample, and each sample is in a page', () => {

	expect( syncExamples( { write: false } ) ).toEqual( [] );

} );

it( 'the samples import each export of the package', () => {

	const imports = samples().flatMap( ( { code } ) => [ ...code.matchAll( /^import \{([^}]*)\} from '@aeco-dev\/bonsaiweb'/gm ) ] );
	const imported = new Set( imports.flatMap( ( found ) => found[ 1 ]!.split( ',' ).map( ( name ) => name.trim() ) ) );
	expect( Object.keys( library ).filter( ( name ) => ! imported.has( name ) ) ).toEqual( [] );

} );
