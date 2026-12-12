// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
// Tells which @aeco-dev package the publish workflow builds. Run from the folder that
// holds the IfcOpenShell and aeco-dev-gui checkouts.
//
// A package is built when npm has no release of the version in its package.json.
// Otherwise it comes from npm, and its files must be the same as at the commit of that
// release (the gitHead field npm keeps): a change with no new version stops the run.
// Bonsai Web bundles the three others, so their files are also files of Bonsai Web.
//
// Writes `<key>=true|false` for each package, `any` (one package is built) and `gui_sha`
// (the aeco-dev-gui commit) to GITHUB_OUTPUT.
//
// The wasm build takes about 30 minutes. It depends only on the C++ sources and the build
// files, so a package build takes the wasm of an earlier run when those files are the same
// (`wasm_run`, the id of that run; empty when the wasm must be built). The same for the
// viewer (`viewer_run`). GitHub keeps the artifacts of a run for 14 to 30 days.
import { execSync, spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';

// the files that the wasm and the viewer are built from
const wasmSources = [ 'VERSION', 'cmake', 'nix', 'src/plugin', 'src/ifcparse', 'src/helpers', 'src/wrappergen', 'src/ifcgeom', 'src/serializers', 'src/svgfill', 'src/ifcwrap', '.github/workflows/build-ifcopenshell-native-wasm.yml' ];
const viewerSources = [ 'src/ifcviewer', 'src/ifcviewer-web', 'src/helpers', 'nix/sources.lock.json', 'nix/build-all.py', '.github/workflows/build-ifcviewer-web.yml' ];

const ifcopenshell = [ ...wasmSources, 'src/ifcopenshell-python/ifcopenshell', 'src/transpiler', 'src/ts' ];
const viewer = [ ...viewerSources, '.github/scripts/pack-aeco-viewer.py' ];
const gui = [ 'src', 'scripts', 'package.json', 'package-lock.json' ];

const packages = [
	{ key: 'ifcopenshell', manifest: 'IfcOpenShell/src/ts/aeco-ifcopenshell/package.json', repo: 'IfcOpenShell', paths: ifcopenshell },
	{ key: 'viewer', manifest: 'IfcOpenShell/src/ifcviewer-web/npm/package.json', repo: 'IfcOpenShell', paths: viewer },
	{ key: 'gui', manifest: 'aeco-dev-gui/package.json', repo: 'aeco-dev-gui', paths: gui },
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
output.push( `gui_sha=${ execSync( 'git -C aeco-dev-gui rev-parse HEAD', { encoding: 'utf8' } ).trim() }` );
output.push( `wasm_run=${ earlierBuild( 'ifcopenshell-native-wasm', wasmSources ) }` );
output.push( `viewer_run=${ earlierBuild( 'ifcviewer-web', viewerSources ) }` );
appendFileSync( process.env.GITHUB_OUTPUT, output.join( '\n' ) + '\n' );

// The id of the newest run whose artifact `name` was built from the same `sources` as
// HEAD, or '' when there is none. Needs GH_TOKEN with actions: read.
function earlierBuild( name, sources ) {

	const tree = ( commit ) => execSync( `git -C IfcOpenShell ls-tree ${ commit } -- ${ sources.join( ' ' ) }`, { encoding: 'utf8' } );
	const head = tree( 'HEAD' );
	const list = spawnSync( 'gh', [ 'api', `repos/${ process.env.GITHUB_REPOSITORY }/actions/artifacts?name=${ name }&per_page=30`, '--jq', '.artifacts[] | select(.expired | not) | "\\(.workflow_run.id) \\(.workflow_run.head_sha)"' ], { encoding: 'utf8' } );
	if ( list.status !== 0 ) {

		console.log( `::warning::The artifacts named ${ name } could not be listed: ${ list.stderr.trim() }` );
		return '';

	}
	for ( const line of list.stdout.trim().split( '\n' ).filter( Boolean ) ) {

		const [ run, commit ] = line.split( ' ' );
		// a commit that this checkout does not have cannot be compared
		if ( spawnSync( 'git', [ '-C', 'IfcOpenShell', 'cat-file', '-e', `${ commit }^{commit}` ] ).status !== 0 ) continue;
		if ( tree( commit ) === head ) {

			console.log( `${ name }: the build of run ${ run } (commit ${ commit.slice( 0, 10 ) }) has the same sources` );
			return run;

		}

	}
	console.log( `${ name }: no earlier build of these sources, it is built` );
	return '';

}
