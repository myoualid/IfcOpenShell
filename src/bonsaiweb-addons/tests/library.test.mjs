// This file was generated with the assistance of an AI coding tool.
//
// The IFC Library Editor core (src/library) end to end in node: a new
// library, types, materials and sets, profiles, geometry composition,
// parameters and catalogues, sandbox edit and commit, assets between files,
// validation, diff and merge, and the window_wall.ifc sample.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';

import { LibraryDocument, openIfc, run } from '../library/core/index.js';

const sample = await readFile( new URL( '../../bonsaiweb/tests/window_wall.ifc', import.meta.url ), 'utf8' );

async function library() {

	return LibraryDocument.create( { name: 'Test library' } );

}

test( 'a new library has a project library and Body context', async () => {

	const doc = await library();
	const overview = await doc.run( 'overview' );
	assert.equal( overview.schema, 'IFC4' );
	assert.equal( overview.libraries.length, 1 );
	const contexts = await doc.run( 'contexts.list' );
	assert.ok( contexts.some( ( c ) => c.key === 'Body' ) );

} );

test( 'types: create, rename, duplicate, psets, reassign, remove', async () => {

	const doc = await library();
	const wall = await doc.run( 'type.create', { ifcClass: 'IfcWallType', name: 'Wall 200', predefinedType: 'STANDARD' } );
	await doc.run( 'type.rename', { type: wall.id, name: 'Wall 250' } );
	await doc.run( 'pset.set', { entity: wall.id, name: 'Pset_WallCommon', properties: { IsExternal: true, FireRating: 'REI60' } } );
	const copy = await doc.run( 'type.duplicate', { type: wall.id, name: 'Wall 300' } );
	const described = await doc.run( 'type.describe', { type: copy.id } );
	assert.equal( described.name, 'Wall 300' );
	assert.equal( described.psets.find( ( p ) => p.name === 'Pset_WallCommon' ).properties.FireRating, 'REI60' );
	const libraries = await doc.run( 'libraries.list' );
	assert.equal( libraries[ 0 ].assets.length, 2 );
	const member = await doc.run( 'type.reassign', { type: copy.id, ifcClass: 'IfcSlabType' } );
	assert.equal( member.type, 'IfcSlabType' );
	await doc.run( 'type.remove', { type: member.id } );
	assert.equal( ( await doc.run( 'types.list' ) ).length, 1 );

} );

test( 'materials, colours and layer sets', async () => {

	const doc = await library();
	const concrete = await doc.run( 'material.create', { name: 'Concrete', category: 'concrete', colour: [ 0.6, 0.6, 0.6 ] } );
	const insulation = await doc.run( 'material.create', { name: 'Insulation', category: 'insulation' } );
	await doc.run( 'material.colour', { material: insulation.id, colour: [ 1, 0.9, 0.2 ], transparency: 0.1 } );
	const set = await doc.run( 'set.create', { setType: 'IfcMaterialLayerSet', name: 'Cavity wall' } );
	const inner = await doc.run( 'layer.add', { set: set.id, material: concrete.id, thickness: 0.2, name: 'Structure' } );
	const outer = await doc.run( 'layer.add', { set: set.id, material: insulation.id, thickness: 0.1 } );
	await doc.run( 'setItem.move', { set: set.id, item: outer.id, delta: - 1 } );
	await doc.run( 'layer.edit', { layer: inner.id, thickness: 0.25 } );
	const wall = await doc.run( 'type.create', { ifcClass: 'IfcWallType', name: 'Cavity' } );
	await doc.run( 'material.assign', { products: [ wall.id ], material: set.id } );
	const type = await doc.run( 'type.describe', { type: wall.id } );
	assert.equal( type.material.kind, 'set' );
	assert.equal( type.material.items[ 0 ].material.name, 'Insulation' );
	assert.ok( Math.abs( type.material.totalThickness - 0.35 ) < 1e-9 );
	const materials = await doc.run( 'materials.list' );
	assert.deepEqual( materials.find( ( m ) => m.name === 'Insulation' ).colour.colour, [ 1, 0.9, 0.2 ] );

} );

test( 'profile sets and constituent sets', async () => {

	const doc = await library();
	const steel = await doc.run( 'material.create', { name: 'S355' } );
	const ipe = await doc.run( 'profile.fromCatalogue', { key: 'IPE300' } );
	const set = await doc.run( 'set.create', { setType: 'IfcMaterialProfileSet', name: 'IPE300 S355' } );
	await doc.run( 'setProfile.add', { set: set.id, material: steel.id, profile: ipe.id } );
	const glass = await doc.run( 'material.create', { name: 'Glass' } );
	const frame = await doc.run( 'material.create', { name: 'Aluminium' } );
	const window = await doc.run( 'set.create', { setType: 'IfcMaterialConstituentSet', name: 'Window' } );
	await doc.run( 'constituent.add', { set: window.id, material: glass.id, name: 'Glazing', fraction: 0.8 } );
	await doc.run( 'constituent.add', { set: window.id, material: frame.id, name: 'Frame', fraction: 0.2 } );
	const sets = await doc.run( 'sets.list' );
	assert.equal( sets.find( ( s ) => s.name === 'IPE300 S355' ).items[ 0 ].profile.name, 'IPE300' );
	assert.equal( sets.find( ( s ) => s.name === 'Window' ).items.length, 2 );

} );

test( 'profiles: parameterized, catalogue, sketched, derived, composite, swap', async () => {

	const doc = await library();
	const rect = await doc.run( 'profile.create', { ifcClass: 'IfcRectangleProfileDef', name: 'R300x500', values: { XDim: 0.3, YDim: 0.5 } } );
	const hea = await doc.run( 'profile.fromCatalogue', { key: 'HEA200' } );
	const described = await doc.run( 'profile.describe', { profile: hea.id } );
	assert.ok( Math.abs( described.parameters.OverallDepth - 0.19 ) < 1e-9 );
	assert.equal( described.outline.outer.length, 12 );
	const sketch = await doc.run( 'profile.arbitrary', { name: 'L', points: [ [ 0, 0 ], [ 0.4, 0 ], [ 0.4, 0.1 ], [ 0.1, 0.1 ], [ 0.1, 0.4 ], [ 0, 0.4 ] ] } );
	const holed = await doc.run( 'profile.arbitrary', { name: 'Plate', points: [ [ 0, 0 ], [ 1, 0 ], [ 1, 1 ], [ 0, 1 ] ], voids: [ [ [ 0.4, 0.4 ], [ 0.6, 0.4 ], [ 0.6, 0.6 ], [ 0.4, 0.6 ] ] ] } );
	assert.equal( holed.type, 'IfcArbitraryProfileDefWithVoids' );
	const mirrored = await doc.run( 'profile.derived', { parent: sketch.id, name: 'L mirrored', mirror: true } );
	const outline = ( await doc.run( 'profile.describe', { profile: mirrored.id } ) ).outline.outer;
	assert.ok( outline.some( ( [ , y ] ) => y < 0 ) );
	const composite = await doc.run( 'profile.composite', { name: 'Two', profiles: [ rect.id, sketch.id ] } );
	assert.equal( composite.type, 'IfcCompositeProfileDef' );
	const beam = await doc.run( 'type.create', { ifcClass: 'IfcBeamType', name: 'Beam' } );
	const item = await doc.run( 'item.add', { type: beam.id, kind: 'extrusion', profile: rect.id, depth: 6 } );
	const swapped = await doc.run( 'profile.replace', { from: rect.id, to: hea.id } );
	assert.ok( swapped >= 1 );
	const geometry = await doc.run( 'geometry.describe', { type: beam.id } );
	assert.equal( geometry[ 0 ].items.find( ( i ) => i.id === item.id ).profile.name, 'HEA200' );

} );

test( 'geometry composition: items, booleans, nesting, styles, detail levels, plan symbols, meshes', async () => {

	const doc = await library();
	const oak = await doc.run( 'material.create', { name: 'Oak', colour: [ 0.6, 0.4, 0.2 ] } );
	const table = await doc.run( 'type.create', { ifcClass: 'IfcFurnitureType', name: 'Table' } );
	const top = await doc.run( 'item.add', { type: table.id, kind: 'box', min: [ - 0.8, - 0.4, 0.72 ], size: [ 1.6, 0.8, 0.04 ], material: oak.id } );
	for ( const [ x, y ] of [ [ - 0.7, - 0.3 ], [ 0.7, - 0.3 ], [ 0.7, 0.3 ], [ - 0.7, 0.3 ] ] ) {

		await doc.run( 'item.add', { type: table.id, kind: 'cylinder', at: [ x, y, 0 ], radius: 0.03, height: 0.72, material: oak.id } );

	}

	const hole = await doc.run( 'boolean.add', { type: table.id, first: top.id, second: { kind: 'cylinder', at: [ 0, 0, 0.7 ], radius: 0.05, height: 0.1 } } );
	assert.equal( hole.type, 'IfcBooleanResult' );
	await doc.run( 'item.add', { type: table.id, kind: 'revolution', profile: { ifcClass: 'IfcRectangleProfileDef', values: { XDim: 0.02, YDim: 0.02 } }, angle: 180, position: { origin: [ 0, 0, 0.8 ] }, axis: { origin: [ 0.2, 0, 0 ], direction: [ 0, 1, 0 ] } } );
	await doc.run( 'item.add', { type: table.id, kind: 'sweptDisk', path: [ [ - 0.7, - 0.3, 0.2 ], [ 0.7, - 0.3, 0.2 ] ], radius: 0.01 } );
	await doc.run( 'item.add', { type: table.id, kind: 'sweep', profile: { ifcClass: 'IfcCircleProfileDef', values: { Radius: 0.01 } }, path: [ [ - 0.7, 0.3, 0.2 ], [ 0.7, 0.3, 0.2 ] ] } );
	await doc.run( 'item.add', { type: table.id, kind: 'curve', points: [ [ - 0.8, - 0.4 ], [ 0.8, - 0.4 ], [ 0.8, 0.4 ], [ - 0.8, 0.4 ] ] } );
	await doc.run( 'item.add', { type: table.id, kind: 'mesh', obj: 'v 0 0 1\nv 0.1 0 1\nv 0 0.1 1\nv 0.1 0.1 1\nf 1 2 4 3\n' } );
	await doc.run( 'context.copy', { type: table.id, from: 'Body', to: 'Body@coarse' } );
	await doc.run( 'item.transform', { item: top.id, translate: [ 0, 0, 0.01 ] } );
	const geometry = await doc.run( 'geometry.describe', { type: table.id } );
	const contexts = geometry.map( ( g ) => g.context ).sort();
	assert.deepEqual( contexts, [ 'Body', 'Body@coarse', 'Plan' ] );
	const body = geometry.find( ( g ) => g.context === 'Body' );
	assert.equal( body.items.filter( ( i ) => i.kind === 'extrusion' ).length, 4 );
	assert.ok( body.items.some( ( i ) => i.kind === 'boolean' ) );
	assert.ok( body.items.some( ( i ) => i.kind === 'mesh' ) );
	assert.ok( body.items.find( ( i ) => i.kind === 'extrusion' ).style );
	const removed = body.items.find( ( i ) => i.kind === 'mesh' );
	await doc.run( 'item.remove', { type: table.id, item: removed.id } );
	assert.equal( ( await doc.run( 'geometry.describe', { type: table.id } ) ).find( ( g ) => g.context === 'Body' ).items.length, body.items.length - 1 );

} );

test( 'nested families: one type maps another', async () => {

	const doc = await library();
	const chair = await doc.run( 'type.create', { ifcClass: 'IfcFurnitureType', name: 'Chair' } );
	await doc.run( 'item.add', { type: chair.id, kind: 'box', min: [ - 0.2, - 0.2, 0 ], size: [ 0.4, 0.4, 0.45 ] } );
	const set = await doc.run( 'type.create', { ifcClass: 'IfcFurnitureType', name: 'Dining set' } );
	await assert.rejects( doc.run( 'item.add', { type: set.id, kind: 'mapped', source: set.id } ), /no Body geometry/ );
	await doc.run( 'item.add', { type: set.id, kind: 'mapped', source: chair.id, origin: [ 1, 0, 0 ] } );
	await doc.run( 'item.add', { type: set.id, kind: 'mapped', source: chair.id, origin: [ - 1, 0, 0 ], rotation: 180 } );
	const geometry = await doc.run( 'geometry.describe', { type: set.id } );
	assert.equal( geometry[ 0 ].items.filter( ( i ) => i.kind === 'mapped' ).length, 2 );
	assert.equal( geometry[ 0 ].representationType, 'MappedRepresentation' );
	// Copying the set into another file brings the chair with it.
	const other = await library();
	await other.run( 'assets.import', { library: doc.toString(), guids: [ ( await doc.run( 'type.describe', { type: set.id } ) ).globalId ] } );
	assert.deepEqual( ( await other.run( 'types.list' ) ).map( ( t ) => t.name ).sort(), [ 'Chair', 'Dining set' ] );

} );

const DOOR = {
	parameters: {
		width: { type: 'length', default: 0.9, min: 0.6, max: 1.5 },
		height: { type: 'length', default: 2.1, min: 1.8, max: 2.6 },
		frame: { type: 'length', default: 0.05, min: 0.03, max: 0.1 },
		leaves: { type: 'integer', default: 1, min: 1, max: 2 },
		glazed: { type: 'boolean', default: false },
		fireRating: { type: 'enum', enum: [ 'EI30', 'EI60' ], default: 'EI30' },
	},
	derived: { leafWidth: '=(width - 2 * frame) / leaves' },
	profiles: { jamb: { ifcClass: 'IfcRectangleProfileDef', values: { XDim: '=frame', YDim: 0.1 } } },
	items: [
		{ kind: 'extrusion', profile: 'jamb', depth: '=height', for: { side: '=[-1, 1]' }, placement: [ { translate: '=[side * (width / 2 - frame / 2), 0, 0]' } ], material: 'Timber' },
		{ kind: 'box', min: '=[-width / 2, -0.05, height - frame]', size: '=[width, 0.1, frame]', material: 'Timber' },
		{ kind: 'box', for: { i: '=range(leaves)' }, min: '=[-width / 2 + frame + i * leafWidth, -0.02, 0]', size: '=[leafWidth, 0.04, height - frame]', material: 'Door leaf' },
		{ kind: 'box', if: '=glazed', min: '=[-0.1, -0.025, 1.2]', size: '=[0.2, 0.05, 0.5]', material: 'Glass' },
	],
	psets: { Pset_DoorCommon: { FireRating: '=fireRating' } },
	catalogue: { 'Door 800': { width: 0.8 }, 'Door 1200 double': { width: 1.2, leaves: 2 }, 'Door 900 glazed': { glazed: true } },
};

test( 'parameters: definition, regenerate, catalogue, CSV, flex, instance values', async () => {

	const doc = await library();
	const door = await doc.run( 'type.create', { ifcClass: 'IfcDoorType', name: 'Door 900', predefinedType: 'DOOR' } );
	const built = await doc.run( 'parametric.set', { type: door.id, definition: DOOR } );
	assert.equal( built.items.length, 4 );
	const again = await doc.run( 'parametric.regenerate', { type: door.id, values: { leaves: 2, glazed: true } } );
	assert.equal( again.items.length, 6 );
	const geometry = await doc.run( 'geometry.describe', { type: door.id } );
	assert.equal( geometry[ 0 ].items.length, 6, 'the old build was replaced, not added to' );
	const described = await doc.run( 'type.describe', { type: door.id } );
	assert.equal( described.psets.find( ( p ) => p.name === 'Pset_DoorCommon' ).properties.FireRating, 'EI30' );
	assert.equal( described.psets.find( ( p ) => p.name === 'ACG_Parameters' ).properties.leaves, 2 );
	await assert.rejects( doc.run( 'parametric.regenerate', { type: door.id, values: { width: 3 } } ), /above/ );
	const catalogue = await doc.run( 'catalogue.apply', { type: door.id } );
	assert.equal( catalogue.length, 3 );
	assert.ok( catalogue.every( ( c ) => c.created ) );
	const double = ( await doc.run( 'types.list' ) ).find( ( t ) => t.name === 'Door 1200 double' );
	assert.equal( ( await doc.run( 'geometry.describe', { type: double.id } ) )[ 0 ].items.length, 5 );
	const csv = await doc.run( 'catalogue.csv', { type: door.id } );
	assert.match( csv, /^Type,width,height/ );
	const imported = await doc.run( 'catalogue.importCsv', { type: door.id, csv: 'Type,width,leaves\nDoor 700,0.7,1\nDoor 1400,1.4,2' } );
	assert.deepEqual( imported[ 'Door 1400' ], { width: 1.4, leaves: 2 } );
	const flex = await doc.run( 'parametric.flex', { type: door.id } );
	assert.ok( flex.ok, JSON.stringify( flex.runs.filter( ( r ) => ! r.ok ) ) );
	const broken = await doc.run( 'type.create', { ifcClass: 'IfcDoorType', name: 'Broken' } );
	await doc.run( 'parametric.set', { type: broken.id, definition: { parameters: { w: { type: 'length', default: 1, min: 0, max: 2 } }, items: [ { kind: 'box', size: '=[w, 1, 1]' } ] } } );
	const flexBroken = await doc.run( 'parametric.flex', { type: broken.id } );
	assert.equal( flexBroken.ok, false );

} );

test( 'lifting an existing type into parameters', async () => {

	const doc = await library();
	const column = await doc.run( 'type.create', { ifcClass: 'IfcColumnType', name: 'C300' } );
	await doc.run( 'item.add', { type: column.id, kind: 'extrusion', profile: { ifcClass: 'IfcRectangleProfileDef', values: { XDim: 0.3, YDim: 0.3 } }, depth: 3 } );
	const lifted = await doc.run( 'parametric.lift', { type: column.id } );
	assert.deepEqual( Object.keys( lifted.definition.parameters ).sort(), [ 'i0_XDim', 'i0_YDim', 'i0_depth' ] );
	await doc.run( 'parametric.regenerate', { type: column.id, values: { i0_depth: 4.5, i0_XDim: 0.4 } } );
	const geometry = await doc.run( 'geometry.describe', { type: column.id } );
	assert.equal( geometry[ 0 ].items.length, 1 );
	assert.equal( geometry[ 0 ].items[ 0 ].depth, 4.5 );

} );

test( 'layer thickness parameters drive the layer set', async () => {

	const doc = await library();
	const wall = await doc.run( 'type.create', { ifcClass: 'IfcWallType', name: 'Param wall' } );
	await doc.run( 'parametric.set', { type: wall.id, definition: {
		parameters: { core: { type: 'length', default: 0.2 }, insulation: { type: 'length', default: 0.1 } },
		layers: [ { material: 'Concrete', thickness: '=core' }, { material: 'Mineral wool', thickness: '=insulation' } ],
	} } );
	await doc.run( 'parametric.regenerate', { type: wall.id, values: { insulation: 0.15 } } );
	const type = await doc.run( 'type.describe', { type: wall.id } );
	assert.ok( Math.abs( type.material.totalThickness - 0.35 ) < 1e-9 );
	assert.equal( ( await doc.run( 'sets.list' ) ).length, 1, 'regeneration edits the set in place' );

} );

test( 'undo and redo restore the file', async () => {

	const doc = await library();
	const a = await doc.run( 'type.create', { ifcClass: 'IfcWallType', name: 'A' } );
	await doc.run( 'type.rename', { type: a.id, name: 'B' } );
	await doc.undo();
	assert.equal( ( await doc.run( 'type.describe', { type: a.id } ) ).name, 'A' );
	await doc.redo();
	assert.equal( ( await doc.run( 'type.describe', { type: a.id } ) ).name, 'B' );
	await assert.rejects( doc.run( 'layer.add', { set: 99999 } ) );
	assert.equal( ( await doc.run( 'type.describe', { type: a.id } ) ).name, 'B', 'a failed operation leaves the file as it was' );

} );

test( 'sandbox: edit a type alone, then load it back over the original', async () => {

	const project = await LibraryDocument.open( sample, 'window_wall.ifc' );
	const types = await project.run( 'types.list' );
	const target = types.find( ( t ) => t.occurrences > 0 && t.hasGeometry ) ?? types[ 0 ];
	assert.ok( target, 'the sample has a type' );
	const before = await project.run( 'type.describe', { type: target.id } );
	const sandbox = await project.editType( target.id );
	const sbTypes = await sandbox.run( 'types.list' );
	assert.equal( sbTypes.filter( ( t ) => t.name === target.name ).length, 1 );
	await sandbox.run( 'type.rename', { type: sandbox.typeId, name: `${ target.name } edited` } );
	await sandbox.run( 'item.add', { type: sandbox.typeId, kind: 'box', size: [ 0.1, 0.1, 0.1 ] } );
	const result = await sandbox.commit();
	assert.equal( result.occurrences, before.occurrences.length );
	const after = ( await project.run( 'types.list' ) ).find( ( t ) => t.name === `${ target.name } edited` );
	assert.ok( after );
	const described = await project.run( 'type.describe', { type: after.id } );
	assert.equal( described.globalId, before.globalId, 'the type keeps its GlobalId' );
	assert.equal( described.occurrences.length, before.occurrences.length );
	assert.equal( ( await project.run( 'types.list' ) ).filter( ( t ) => t.name === target.name ).length, 0 );
	// The project still opens.
	await openIfc( project.toString() );
	await project.undo();
	assert.ok( ( await project.run( 'types.list' ) ).some( ( t ) => t.name === target.name ) );

} );

test( 'assets: import from a library file, reuse contexts and materials', async () => {

	const lib = await library();
	const concrete = await lib.run( 'material.create', { name: 'Concrete', colour: [ 0.5, 0.5, 0.5 ] } );
	const column = await lib.run( 'type.create', { ifcClass: 'IfcColumnType', name: 'Column 400' } );
	await lib.run( 'item.add', { type: column.id, kind: 'extrusion', profile: { ifcClass: 'IfcRectangleProfileDef', values: { XDim: 0.4, YDim: 0.4 } }, depth: 3, material: concrete.id } );
	await lib.run( 'material.assign', { products: [ column.id ], material: concrete.id } );
	await lib.run( 'pset.set', { entity: column.id, name: 'Pset_ColumnCommon', properties: { LoadBearing: true } } );
	const project = await library();
	await project.run( 'material.create', { name: 'Concrete' } );
	const offered = await project.run( 'assets.browse', { library: lib.toString() } );
	assert.equal( offered.length, 1 );
	const imported = await project.run( 'assets.import', { library: lib.toString(), all: true } );
	assert.equal( imported.length, 1 );
	const contexts = await project.run( 'contexts.list' );
	assert.equal( contexts.filter( ( c ) => c.key === 'Body' ).length, 1, 'Body context reused' );
	assert.equal( ( await project.run( 'materials.list' ) ).filter( ( m ) => m.name === 'Concrete' ).length, 1, 'material reused by name' );
	const type = await project.run( 'type.describe', { type: imported[ 0 ].id } );
	assert.equal( type.material.name, 'Concrete' );
	assert.equal( type.psets[ 0 ].properties.LoadBearing, true );
	assert.equal( type.geometry[ 0 ].items.length, 1 );
	// Importing the same library again gives a second copy with a new GlobalId.
	const again = await project.run( 'assets.import', { library: lib.toString(), all: true } );
	assert.notEqual( ( await project.run( 'type.describe', { type: again[ 0 ].id } ) ).globalId, type.globalId );
	await openIfc( project.toString() );

} );

test( 'validation, purge, diff and merge', async () => {

	const doc = await library();
	await doc.run( 'material.create', { name: 'Unused' } );
	const empty = await doc.run( 'type.create', { ifcClass: 'IfcWallType', name: 'Empty' } );
	const set = await doc.run( 'set.create', { setType: 'IfcMaterialLayerSet', name: 'Bad' } );
	const m = await doc.run( 'material.create', { name: 'M' } );
	await doc.run( 'layer.add', { set: set.id, material: m.id, thickness: 0.1 } );
	const layers = ( await doc.run( 'set.describe', { set: set.id } ) ).items;
	doc.file.byId( layers[ 0 ].id ).LayerThickness = 0;
	const report = await doc.run( 'validate' );
	assert.ok( report.issues.some( ( i ) => i.code === 'layer.thickness' ) );
	assert.ok( report.issues.some( ( i ) => i.code === 'type.geometry' && i.entity.id === empty.id ) );
	assert.ok( report.issues.some( ( i ) => i.code === 'unused.materials' ) );
	const purged = await doc.run( 'purge', { kinds: [ 'materials' ] } );
	assert.ok( purged.materials.some( ( x ) => x.name === 'Unused' ) );

	const ours = await library();
	const wall = await ours.run( 'type.create', { ifcClass: 'IfcWallType', name: 'W' } );
	const theirsCopy = await LibraryDocument.open( ours.toString() );
	await theirsCopy.run( 'pset.set', { entity: wall.id, name: 'Pset_WallCommon', properties: { FireRating: 'REI90' } } );
	await theirsCopy.run( 'type.create', { ifcClass: 'IfcSlabType', name: 'S' } );
	const diff = await ours.run( 'library.diff', { library: theirsCopy.toString() } );
	assert.equal( diff.added.length, 1 );
	assert.equal( diff.changed.length, 1 );
	assert.ok( diff.changed[ 0 ].changes.includes( 'psets' ) );
	const merged = await ours.run( 'library.merge', { library: theirsCopy.toString() } );
	assert.equal( merged.length, 2 );
	const after = await ours.run( 'library.diff', { library: theirsCopy.toString() } );
	assert.equal( after.added.length + after.changed.length, 0, JSON.stringify( after ) );

} );

test( 'ConstructionProtocol equipment imports as a parametric type', async () => {

	const doc = await library();
	const skip = {
		id: 'skip', name: 'Skip', group: 'waste',
		parameters: { length: { type: 'length', default: 3.6, min: 2, max: 5 }, width: { type: 'length', default: 1.8 }, height: { type: 'length', default: 1.5 } },
		variants: { SKIP_8: { name: 'Skip 8 yd', values: {} }, SKIP_4: { name: 'Skip 4 yd', values: { length: 2.6, height: 1.2 } } },
		derived: { wall: '=0.05' },
		parts: [
			{ name: 'BODY', placement: [ { translate: [ 0, 0, 0.1 ] } ], items: [ { block: { at: [ 0, 0, 0 ], size: '=[length, width, 0.05]' } }, { prism: { points: '=[[-length/2, -width/2], [length/2, -width/2], [length/2, width/2], [-length/2, width/2]]', z: 0, height: '=height' } } ] },
			{ name: 'RAILS', items: [ { member: { from: '=[-length/2, 0, 0.05]', to: '=[length/2, 0, 0.05]', profile: { rect: [ 0.1, 0.1 ] } } }, { sphere: { radius: 1 } } ] },
			{ use: 'wheel-set' },
		],
	};
	const result = await doc.run( 'equipment.import', { equipment: skip, catalogue: true } );
	assert.equal( result.type.name, 'Skip' );
	assert.equal( result.skipped.length, 2 );
	assert.equal( result.catalogue.length, 2 );
	const types = await doc.run( 'types.list' );
	assert.ok( types.some( ( t ) => t.name === 'Skip 4 yd' && t.parametric ) );
	const geometry = await doc.run( 'geometry.describe', { type: result.type.id } );
	assert.equal( geometry[ 0 ].items.length, 3 );
	await openIfc( doc.toString() );

} );

test( 'the sample model: overview, describe every type, JSON export', async () => {

	const doc = await LibraryDocument.open( sample, 'window_wall.ifc' );
	const overview = await doc.run( 'overview' );
	assert.ok( overview.types.length > 0 );
	for ( const t of overview.types ) await doc.run( 'type.describe', { type: t.id } );
	const json = await doc.run( 'export.json' );
	assert.equal( json.types.length, overview.types.length );
	assert.equal( typeof run, 'function' );

} );

test( 'regenerating in a sandbox replaces the built parts and keeps their paint', async () => {

	const { makeStarterLibrary } = await import( '../library/core/starter.js' );
	const doc = await makeStarterLibrary( LibraryDocument );
	const box = ( await doc.run( 'types.list' ) ).find( ( t ) => t.name === 'My box' );
	const sandbox = await doc.editType( box.id );
	await sandbox.run( 'parametric.regenerate', { type: sandbox.typeId, values: { width: 2 } } );
	const items = ( await sandbox.run( 'geometry.describe', { type: sandbox.typeId } ) )[ 0 ].items;
	assert.equal( items.length, 1, 'the old box went' );
	assert.equal( items[ 0 ].style.name, 'Orange' );
	assert.deepEqual( items[ 0 ].style.colour, [ 0.98, 0.58, 0.18 ] );
	await sandbox.commit();
	const again = await doc.editType( ( await doc.run( 'types.list' ) ).find( ( t ) => t.name === 'My box' ).id );
	await again.run( 'parametric.regenerate', { type: again.typeId, values: { width: 3 } } );
	assert.equal( ( await again.run( 'geometry.describe', { type: again.typeId } ) )[ 0 ].items.length, 1 );

} );

test( 'showroom, item copy, catalogue rows and the starter things', async () => {

	const { makeStarterLibrary, BLOCKS } = await import( '../library/core/starter.js' );
	const doc = await makeStarterLibrary( LibraryDocument );
	const types = await doc.run( 'types.list' );
	assert.equal( types.length, 9 );
	assert.ok( types.every( ( t ) => t.parametric ) );
	const shown = await openIfc( await doc.run( 'library.showroom' ) );
	assert.equal( [ ...shown.byType( 'IfcProduct' ) ].filter( ( p ) => p.ObjectPlacement && ! p.isA( 'IfcSite' ) ).length, types.filter( ( t ) => t.hasGeometry ).length );
	assert.ok( ( await doc.run( 'types.list' ) ).every( ( t ) => t.occurrences === 0 ), 'the library itself has no occurrences' );
	const table = types.find( ( t ) => t.name === 'Table' );
	await doc.run( 'parametric.regenerate', { type: table.id, values: { width: 1.8 } } );
	const rows = await doc.run( 'catalogue.row', { type: table.id, name: 'Long table' } );
	assert.equal( rows[ 'Long table' ].width, 1.8 );
	const thing = await doc.run( 'type.create', { ifcClass: 'IfcFurnitureType', name: 'Blocks' } );
	for ( const block of BLOCKS ) await doc.run( 'item.add', { type: thing.id, ...block.spec( 1, [ 0, 0, 0 ] ) } );
	const first = ( await doc.run( 'geometry.describe', { type: thing.id } ) )[ 0 ].items[ 0 ];
	const copy = await doc.run( 'item.copy', { type: thing.id, item: first.id, offset: [ 2, 0, 0 ] } );
	const after = ( await doc.run( 'geometry.describe', { type: thing.id } ) )[ 0 ].items;
	assert.equal( after.length, BLOCKS.length + 1 );
	assert.equal( after.find( ( i ) => i.id === copy.id ).position.origin[ 0 ], first.position.origin[ 0 ] + 2 );

} );

test( 'ConstructionProtocol components, cones and rings', async () => {

	const wheels = {
		id: 'wheels', parameters: { axles: { type: 'array', default: [ 1, - 1 ] }, radius: { type: 'length', default: 0.4 } },
		items: [ { for: { i: '=range(len(axles))', s: [ - 1, 1 ] }, cylinder: { at: '=[axles[i], s, radius]', radius: '=radius', height: 0.3, axis: [ 0, 1, 0 ] } } ],
	};
	const cart = {
		id: 'cart', name: 'Cart', parameters: { length: { type: 'length', default: 3 } },
		parts: [ { use: 'wheels', with: { axles: '=[length / 3, -length / 3]' } }, { items: [ { cone: { at: [ 0, 0, 1 ], bottom: 0.5, top: 0.2, height: 1, steps: 3 } }, { annulus: { at: [ 0, 0, 2 ], inner: 0.3, outer: 0.5, height: 0.1 } } ] } ],
	};
	const doc = await library();
	const result = await doc.run( 'equipment.import', { equipment: cart, components: { wheels } } );
	assert.deepEqual( result.skipped, [] );
	const items = ( await doc.run( 'geometry.describe', { type: result.type.id } ) )[ 0 ].items;
	assert.equal( items.length, 4 + 3 + 1 );
	assert.ok( items.some( ( i ) => i.profile?.type === 'IfcCircleHollowProfileDef' ) );

} );
