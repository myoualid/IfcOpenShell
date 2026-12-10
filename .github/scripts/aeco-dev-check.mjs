// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
// Tells which @aeco-dev package the publish workflow builds. Run from the folder that
// holds the IfcOpenShell and drawUI-functions checkouts.
//
// A package is built when npm has no release of the version in its package.json.
// Otherwise it comes from npm, and its files must be the same as at the commit of that
// release (the gitHead field npm keeps): a change with no new version stops the run.
// Bonsai Web bundles the three others, so their files are also files of Bonsai Web.
//
// Writes `<key>=true|false` for each package, `any` (one package is built) and `gui_sha`
// (the drawUI-functions commit) to GITHUB_OUTPUT.
import { execSync, spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';

const ifcopenshell = [ 'VERSION', 'cmake', 'nix', 'src/plugin', 'src/ifcparse', 'src/helpers', 'src/wrappergen', 'src/ifcgeom', 'src/serializers', 'src/svgfill', 'src/ifcwrap', 'src/ifcopenshell-python/ifcopenshell', 'src/transpiler', 'src/ts', '.github/workflows/build-ifcopenshell-native-wasm.yml' ];
const viewer = [ 'src/ifcviewer', 'src/ifcviewer-web', 'src/helpers', 'nix/sources.lock.json', 'nix/build-all.py', '.github/workflows/build-ifcviewer-web.yml', '.github/scripts/pack-aeco-viewer.py' ];
const gui = [ 'src', 'scripts', 'package.json', 'package-lock.json' ];

const packages = [
	{ key: 'ifcopenshell', manifest: 'IfcOpenShell/src/ts/aeco-ifcopenshell/package.json', repo: 'IfcOpenShell', paths: ifcopenshell },
	{ key: 'viewer', manifest: 'IfcOpenShell/src/ifcviewer-web/npm/package.json', repo: 'IfcOpenShell', paths: viewer },
	{ key: 'gui', manifest: 'drawUI-functions/package.json', repo: 'drawUI-functions', paths: gui },
	{ key: 'bonsaiweb', manifest: 'IfcOpenShell/src/bonsaiweb/package.json', repo: 'IfcOpenShell', paths: [ 'src/bonsaiweb', ...ifcopenshell, ...viewer ] },
];

const output = [];
const errors = [];

for ( const { key, manifest, repo, paths } of packages ) {

	const { name, version } = JSON.parse( readFileSync( manifest, 'utf8' ) );
	const spec = `${ name }@${ version }`;
	// npm view prints nothing for a version that is not on npm, and fails for a package that is not
	const view = spawnSync( `npm view ${ spec } version gitHead --json`, { shell: true, encoding: 'utf8' } );
	const release = view.status === 0 && view.stdout.trim() ? JSON.parse( view.stdout ) : null;
	const build = release === null;

	if ( ! build ) {

		const gitHead = release.gitHead ?? 'none';
		const diff = spawnSync( 'git', [ '-C', repo, 'diff', '--quiet', gitHead, 'HEAD', '--', ...paths ] );
		// the bundled gui is a file of Bonsai Web too
		const changed = diff.status !== 0 || ( key === 'bonsaiweb' && output.some( ( line ) => line === 'gui=true' ) );
		if ( changed ) errors.push( `${ spec } is on npm, and its files changed since ${ gitHead }. Set a new version in ${ manifest }.` );

	}

	console.log( `${ spec }: ${ build ? 'build' : 'from npm' }` );
	output.push( `${ key }=${ build }` );

}

for ( const error of errors ) console.log( `::error::${ error }` );
if ( errors.length ) process.exit( 1 );

output.push( `any=${ output.some( ( line ) => line.endsWith( '=true' ) ) }` );
output.push( `gui_sha=${ execSync( 'git -C drawUI-functions rev-parse HEAD', { encoding: 'utf8' } ).trim() }` );
appendFileSync( process.env.GITHUB_OUTPUT, output.join( '\n' ) + '\n' );
