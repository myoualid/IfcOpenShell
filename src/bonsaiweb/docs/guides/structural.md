<!-- This file was generated with the assistance of an AI coding tool. -->

# Structural analysis model

The structural functions read the structural analysis model of an IFC file (`IfcStructuralAnalysisModel`), and edit its load cases, combinations, loads and supports. They analyse the model, check the members and make a calculation report. They use `api/structural` and `util/structural` of IfcOpenShell. They work on any IFC file, also in Node, with no viewer.

The app **Structural** (`apps/structural`) shows the analysis model over the 3D view. It is also an example of an app with its own layout and no shell: read `apps/structural/src/main.ts`. On a small screen it uses `sheetBar()` of `@aeco-dev/bonsaiweb/gui`: the view fills the page, and a bar at the foot opens one panel at a time.

## The app

1. Select an example, or click **Open IFC file** and open an IFC file with a structural analysis model. The examples:
   - **Office building**: a steel frame of three storeys. The columns, beams, braces and slabs are building elements, and each one has its member in the analysis model. Click a building element to select its member.
   - **Truss footbridge**: two trusses of 30 m on two concrete abutments. It has the members of the trusses, the deck and their analysis model. The crowd is on all of the span in one load case, and on half of it in another.
   - **Portal frame**: two columns and a beam.

   The office building and the footbridge each have six load cases and eight combinations of EN 1990 (ultimate and serviceability), with results for each case and each combination.
2. The app analyses the model when it opens it, and again after each edit. **Model** shows the time and what the analysis left out. When the file has results, **Results** selects the analysis in the page or the results of the file. After an edit, the results of the file are out of date: the app tells you. **Write results to the file** puts the results of the analysis into the file, in one undo step.
3. In the toolbar over the view, select a load case, a combination or an envelope. An envelope shows the largest and the smallest values of the ULS or the SLS combinations. The view shows the loads of a case or a combination. For a combination, each load has the factor of its case.
4. In the toolbar, select a result: **My**, **Mz** (bending moments), **Vz**, **Vy** (shear forces), **N** (axial force), **T** (torsion), **δ** (deformed shape), **R** (support reactions) or **U** (utilisation). Move **Scale** to make the diagrams larger or smaller.
   A diagram has one colour for positive values and one for negative values, with a line at each place of a result. The box at the bottom of the view shows the largest and the smallest value, where, and for an envelope the combination. In **Legend**, click a colour to change it. The browser keeps your colours.
5. Click a member, a node or a load in the view or in the tables. The panel at the right shows it. For a member, it shows its check and a chart of the result along it: move the pointer on the chart to read a value.
6. The tables: **Results** has the forces and displacements at each place along each member, **Reactions** the reaction of each support, **Checks** the check of each member, the worst first.
5. Edit:
   - A node: click **Free**, **Pinned** or **Fixed**, or set each degree of freedom.
   - A node or a member: type the X, Y and Z values, then click **Add point load** or **Add line load**. The load goes into the selected load case.
   - A load: change its values, or click **Remove load**.
   - Load cases: select a type, then click **Add**. Select a case, then click **Remove**. Double-click a name to change it.
   - Combinations: click **EN 1990 combinations**. They replace the combinations of the model (see `combinationsEN1990` below).
7. Click the report button at the top of the sidebar: the calculation report opens in a new tab. Print it, or save it as PDF.
8. Click the save button at the top of the sidebar: it writes the IFC file with the edits.

Each edit is one undo step: **Ctrl+Z** and **Ctrl+Y**. **F** puts the camera on the model. **H** hides the panels.

The app shows forces in kN and moments in kN·m when the file is in newtons and metres. Other files show the units of the file.

## The data

`readStructural( file )` gives one `StructuralModel` for each analysis model of the file:

| Field | What it has |
| --- | --- |
| `nodes` | Each `IfcStructuralPointConnection`: its position, and its support. A support has six values: X, Y, Z, then the rotations. `true` holds, `false` frees, and a number is a spring stiffness |
| `members` | Each curve or surface member: its points, its length or area, its nodes, its profile and material, the direction of its local z axis, and the building elements that it stands for. Also what the analysis needs: `sectionProperties` (area, second moments, moduli, from the profile dimensions), `materialProperties` (Young's modulus, shear modulus, weight, yield stress, from the material property sets) and `releases` (a moment hinge at each end) |
| `cases` | The load cases and load groups of the model. The self weight of a case is in `selfWeight`: a factor along X, Y and Z |
| `combinations` | Each load combination, with the factor of each load case, and its purpose (`ULS`, `SLS`) |
| `loads` | Each action: point, line or area load, the item it acts on, its load cases, and its values by their IFC names (`ForceZ`, `LinearForceZ`) |
| `results` | Each result group: the forces and the displacements of each node and member. Along a member, the values are at places in metres from its start |
| `units` | The force and length units of the file |

Each item has the GlobalId of its IFC entity. Points and lengths are in metres. Forces and moments are in the units of the file.

## Edit

The edits change the IFC file. In an app, put each edit in a `step()`: it is one undo step, and a save writes the file.

| Function | What it does |
| --- | --- |
| `addLoadCase( file, modelId, spec )` | Adds a load case to the model |
| `editLoadCase( file, caseId, changes )` | Changes the name, the action type or the action source |
| `removeLoadCase( file, caseId )` | Removes the case, and the loads that are only in it. A combination loses its factor |
| `addLoad( file, { caseId, on, values } )` | Adds a point load to a node, a line load to a curve member, or an area load to a surface member |
| `editLoad( file, loadId, values )` | Changes the values of a load |
| `removeLoad( file, loadId )` | Removes a load |
| `setSupport( file, nodeId, fixity )` | Sets the support of a node. `null` removes it |
| `addLoadCombination( file, modelId, { name, purpose, factors } )` | Adds a combination: the factor of each load case |
| `removeLoadCombination( file, combinationId )` | Removes a combination. Its load cases stay |
| `writeResults( file, modelId, results )` | Puts results into the model, in place of the results that it has |

## Analyse

`analyse( model )` is a linear static analysis, first order, in the page or in Node. It gives the results of each load case and each combination, in the shape of `results`, and a sentence for each item that it leaves out.

- One element for each curve member, exact for a uniform load. A `PIN_JOINED_MEMBER`, or a connection that frees the rotations, is a moment hinge.
- The loads: point loads on nodes, line loads on members, the self weight of a case (from the area of the profile and the weight of the material), and area loads on surface members. An area load goes to the members in the plane of the surface that bend: each part of the surface goes to the nearest member, as a uniform load (the tributary area).
- The supports: held, free or springs.
- The signs are those of the results of the file: a positive `MomentY` puts the bottom (local -z) in tension, a positive `ForceX` is tension. `memberAxes( member )` gives the local axes.

### Another solver

The app has a **Solver** field: Bonsai Web, or Frame3DD. Frame3DD is an open-source frame solver in C. The library `@aeco-dev/frame3dd-wasm` (GPL-3, built in the fork [myoualid/frame3dd](https://github.com/myoualid/frame3dd)) runs it as WebAssembly, and the app loads it only when you pick it. `analyseFrame3dd( model, runFrame3dd )` writes the model as a Frame3DD input file, gives it to `runFrame3dd` of the library, and reads the output files back as results. The package `@aeco-dev/bonsaiweb` (GPL-3) does not import the library: a page that uses Frame3DD imports it, and gives `runFrame3dd`. The library is an optional peer dependency: install it only to use Frame3DD.

```sh
npm install @aeco-dev/frame3dd-wasm
```

In the browser, add it to the import map, as the Structural app does: `"@aeco-dev/frame3dd-wasm": "…/node_modules/@aeco-dev/frame3dd-wasm/index.js"`. A page that serves Frame3DD distributes it under the GPL: serve its `source/` folder too, or link to its source.

Each solver solves the same frame: `analysisFrame( model )` gives the elements and the loads of each case on them (area loads and self weight as uniform loads). `combineResults( model, caseResults )` adds the combinations. The results of Frame3DD and of Bonsai Web agree to 0.1 % on the examples. Frame3DD has no member end releases and no spring supports: a hinge is a short stub with almost no bending stiffness, and a spring a fixed support, with a warning.

`envelope( results, id )` gives the largest and the smallest values of some results, and the combination of each value. `combinationsEN1990( cases )` gives the combinations of EN 1990 for some load cases: 6.10 with each variable case leading, and the characteristic, frequent and quasi-permanent combinations. The ψ factors come from the action source of each case (table A1.1, offices for a live load). The cases of one source (two wind directions) are alternatives.

## Check and report

| Function | What it gives |
| --- | --- |
| `checkMembers( model, results, limits )` | For each curve member: the largest forces of the ULS combinations, the utilisation N/N<sub>pl</sub> + M<sub>y</sub>/M<sub>pl,y</sub> + M<sub>z</sub>/M<sub>pl,z</sub>, the deflection of a beam (span / 250) and the drift of a column (height / 300) in the SLS combinations |
| `reactionSchedule( model, results )` | For each support: the reaction of each case, and the largest and smallest of the ULS and SLS combinations |
| `loadTakedown( model, result )` | For each line of columns: the axial force at each level |
| `takeOff( model )` | For each section and material: the count, the length, the mass and the area to paint |
| `structuralReport( model, results, options )` | The calculation report: one HTML document with all of the above |

The utilisation is that of the cross-section. Buckling, lateral torsional buckling, shear and connections are not checked: it is a preliminary check.

<!-- example: structural/analysis.test -->
```ts
import { readFile } from 'node:fs/promises';
import { runFrame3dd } from '@aeco-dev/frame3dd-wasm';
import { expect, it } from 'vitest';
import {
	addLoadCombination, analyse, analyseFrame3dd, analysisFrame, checkMembers, combinationsEN1990, combineResults, envelope, loadTakedown, memberAxes, openIfc, reactionSchedule, readStructural,
	removeLoadCombination, structuralReport, takeOff, writeResults,
} from '@aeco-dev/bonsaiweb';

// the office building: 102 members, 6 load cases, 8 combinations
const bytes = await readFile( new URL( '../../../apps/files/ifc/office_frame.ifc', import.meta.url ) );
const ifc = await openIfc( new Uint8Array( bytes ), 'office_frame.ifc' );

it( 'analyses the frame, and makes the envelope of the ULS combinations', async () => {

	const [ model ] = await readStructural( ifc );
	const { results, warnings } = await analyse( model! );   // a result for each load case and combination
	expect( warnings ).toEqual( [] );
	const uls = model!.combinations.filter( ( item ) => item.purpose === 'ULS' ).map( ( item ) => item.id );
	const [ max, min ] = await envelope( results.filter( ( result ) => uls.includes( result.for ) ), 'envelope:ULS' );
	expect( max.reactions.length ).toBe( min.reactions.length );
	// the local z axis of a beam is up
	expect( memberAxes( model!.members.find( ( member ) => member.name.startsWith( 'BX' ) )! ).z ).toEqual( [ 0, 0, 1 ] );
	// the results go into the file, in place of the results that it has
	await writeResults( ifc, model!.id, results );

} );

it( 'checks the members, and makes the schedules and the report', async () => {

	const [ model ] = await readStructural( ifc );
	const { results } = await analyse( model! );
	const checks = await checkMembers( model!, results, { deflection: 250, drift: 300 } );
	expect( checks.filter( ( check ) => check.status !== 'ok' ) ).toEqual( [] );
	expect( ( await takeOff( model! ) ).map( ( row ) => row.section ) ).toContain( 'HEB300' );
	expect( await reactionSchedule( model!, results ) ).toHaveLength( 12 );
	expect( await loadTakedown( model!, results[ 0 ]! ) ).toHaveLength( 12 );
	const html = await structuralReport( model!, results, { project: 'Office building' } );
	expect( html ).toContain( 'Load takedown' );

} );

it( 'analyses the frame with Frame3DD', async () => {

	const [ model ] = await readStructural( ifc );
	const { results, warnings } = await analyseFrame3dd( model!, runFrame3dd );   // the library @aeco-dev/frame3dd-wasm runs Frame3DD
	expect( warnings ).toEqual( [] );
	expect( results ).toHaveLength( model!.cases.length + model!.combinations.length );

} );

it( 'gives the frame that a solver solves', async () => {

	const [ model ] = await readStructural( ifc );
	const frame = await analysisFrame( model! );   // the elements, and the loads of each case on them
	expect( frame.cases ).toHaveLength( model!.cases.length );
	// a solver solves the cases; combineResults adds the combinations
	const { results } = await analyse( model! );
	const cases = results.filter( ( result ) => frame.cases.some( ( item ) => item.id === result.for ) );
	expect( await combineResults( model!, cases ) ).toHaveLength( results.length );

} );

it( 'puts the combinations of EN 1990 in place of the combinations', async () => {

	const [ model ] = await readStructural( ifc );
	for ( const combination of model!.combinations ) await removeLoadCombination( ifc, combination.id );
	for ( const plan of await combinationsEN1990( model!.cases ) ) await addLoadCombination( ifc, model!.id, plan );
	const [ read ] = await readStructural( ifc );
	expect( read!.combinations ).toHaveLength( 21 );

} );
```

<!-- example: structural/frame.test -->
```ts
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { addLoad, addLoadCase, editLoad, editLoadCase, openIfc, readStructural, removeLoad, removeLoadCase, setSupport } from '@aeco-dev/bonsaiweb';
import type { StructuralModel } from '@aeco-dev/bonsaiweb';

// a portal frame: two columns, a beam, two fixed supports, two load cases, results
const bytes = await readFile( new URL( '../../../apps/files/ifc/portal_frame.ifc', import.meta.url ) );
const ifc = await openIfc( new Uint8Array( bytes ), 'portal_frame.ifc' );
const model = async (): Promise<StructuralModel> => ( await readStructural( ifc ) )[ 0 ]!;

it( 'reads the frame', async () => {

	const { nodes, members, cases, combinations, results, units } = await model();
	expect( members.map( ( member ) => `${ member.name } ${ member.section } ${ member.size } m` ) ).toEqual( [ 'C1 IPE300 4 m', 'B1 IPE300 6 m', 'C2 IPE300 4 m' ] );
	expect( nodes.filter( ( node ) => node.support ).map( ( node ) => node.name ) ).toEqual( [ 'N1', 'N4' ] );
	expect( cases.map( ( item ) => item.name ) ).toEqual( [ 'Dead', 'Wind' ] );
	expect( Object.values( combinations[ 0 ]!.factors ) ).toEqual( [ 1.35, 1.5 ] );   // ULS = 1.35 Dead + 1.5 Wind
	// the bending moment along the beam under the dead load, in N·m
	const dead = results.find( ( result ) => result.for === cases[ 0 ]!.id )!;
	const beam = members[ 1 ]!.id;
	const moment = dead.reactions.find( ( reaction ) => reaction.on === beam && reaction.kind === 'force' )!;
	expect( moment.values.map( ( values ) => values.MomentY ) ).toEqual( [ - 36000, 18000, - 36000 ] );
	expect( units ).toEqual( { force: 'N', length: 'm' } );

} );

it( 'edits the load cases, the loads and the supports', async () => {

	const { id, members, nodes } = await model();
	const snow = await addLoadCase( ifc, id, { name: 'Snow', actionType: 'VARIABLE_Q', actionSource: 'SNOW_S' } );
	await editLoadCase( ifc, snow, { name: 'Snow on the roof' } );
	const load = await addLoad( ifc, { caseId: snow, on: members[ 1 ]!.id, values: { LinearForceZ: - 4000 } } );   // N/m on the beam
	await editLoad( ifc, load, { LinearForceZ: - 5000 } );
	await setSupport( ifc, nodes[ 0 ]!.id, [ true, true, true, false, false, false ] );   // the column foot is pinned

	const edited = await model();
	expect( edited.loads.find( ( item ) => item.id === load )!.values ).toEqual( { LinearForceZ: - 5000 } );
	expect( edited.nodes[ 0 ]!.support!.name ).toBe( 'Pinned' );

	await removeLoad( ifc, load );
	await removeLoadCase( ifc, snow );
	expect( ( await model() ).cases.map( ( item ) => item.name ) ).toEqual( [ 'Dead', 'Wind' ] );

} );
```

## The examples

`scripts/structural-examples.py` makes the office building and the footbridge with ifcopenshell in Python: the models, the load cases and the combinations. `scripts/structural-results.mjs` adds the results of `analyse()`. Run them again after you change the script:

```sh
python scripts/structural-examples.py
npm run build
node scripts/structural-results.mjs
```

The app shows a picture of each example. `scripts/structural-thumbnails.mjs` makes them again from the app: start `node scripts/serve.mjs 8802`, then run `node scripts/structural-thumbnails.mjs`.

Some functions of `util/structural` and `api/structural` fail in the JavaScript build of IfcOpenShell. Bonsai Web has its own code for them. `src/structural/README.md` lists them.
