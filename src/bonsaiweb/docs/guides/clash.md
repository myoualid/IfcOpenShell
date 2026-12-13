<!-- This file was generated with the assistance of an AI coding tool. -->

# Clash coordination

The clash operations find the elements that clash, in one model or between models. They use the clash tree of IfcOpenShell, as IfcClash and Bonsai do. The tests run in the convert worker: the page stays responsive.

The app **Coordinate** (`apps/coordinate`) is the clash review. It is also an example of an app with its own layout and no shell: read `apps/coordinate/src/main.ts`. On a small screen it uses `sheetBar()` of `@aeco-dev/bonsaiweb/gui`: the view fills the page, and a bar at the foot opens one panel at a time.

This module is the review: find the clashes, decide on each one, and keep the decision from run to run. To send a clash to other people as an issue (BCF) is a different task. Bonsai Web does not have it yet.

## The app

The 3D view fills the page. Four panels float on it:

| Panel | What it has |
| --- | --- |
| Sidebar, at the left | The models and their open clashes, the clash sets, **Run clash set**, **Run all**, and the rules of the set |
| Numbers, at the top | Total, Open (new and active), Reviewed, Approved, Resolved, and the part that is closed. A click on a number shows only those clashes |
| Clash, at the right | The clash on screen: its two elements with their type, storey and model, the depth, the status, the assignee, the comment and the viewpoint |
| Review, at the bottom | The clashes in a spreadsheet |

Each panel collapses with its arrow; the sidebar collapses to a column of buttons. **H** hides all the panels, and shows them again. The page keeps which panels are open.

1. **Models**: open one or more IFC files, or the example.
2. **Clash sets**: click **+**. Select the type, then the elements of group A and group B. Make one set for each pair of disciplines: structure against architecture, ducts against beams.
3. **Run**: click **Run clash set**, or **Run all** for every set. The view shows the first clash.
4. **Review**: select a clash. Set its status, the person who fixes it, and a comment.

In the view, element A is orange, element B is blue, and a yellow line joins the two points of the clash. The camera puts the clash point in the middle of the view.

| Key | What it does |
| --- | --- |
| ↑ ↓ in the spreadsheet, J, K | The next and the previous clash |
| 1 to 5 | The status: New, Active, Reviewed, Approved, Resolved |
| Double-click, Enter | Edit the cell |
| Space | Check the row |
| H | Hide or show the panels |
| Ctrl+Z, Ctrl+Y | Undo and redo |

### Many clashes

A run can find thousands of clashes. To review them:

1. Select a **Group by**: storey, location, element types, models, status or assignee. With more than 150 clashes, the groups start closed.
2. Look at the size of each group. A large group of the same pair of types often has one cause: for example, reinforcing bars in slabs. Change the rule (leave the class out), or decide for the whole group.
3. Check the box of a group (or of some rows). The bar above the spreadsheet then changes all the checked clashes: status, assignee, or the viewpoint of now. It is one undo step.
4. Type in the search box to find elements, storeys, models, people or comments.

The spreadsheet draws 200 rows of a group at first; **Show more** draws the next ones.

### Viewpoints

**Save viewpoint** keeps the camera of now for the clash. The next time the clash shows, the camera goes back to it. Use it to show the clash from the best side to the person who fixes it. A viewpoint is also what an issue (BCF) needs.

The page keeps the work in the private storage of the browser. At the next visit, it opens again.

## A clash set

A clash set is a rule. It has a type and two groups of elements, A and B.

| Type | It finds | Value |
| --- | --- | --- |
| Hard | Elements that go into each other: protrusion and pierce | Tolerance: a depth less than this value is not a clash |
| Touch | Elements that touch or go into each other | Ignore the elements that only touch |
| Clearance | Elements nearer than a distance | The minimum distance |

A group is a list of element types (walls, beams, ducts…). **All elements** is every element. **Same as A** tests the elements of A against each other. **More options** has the models of each group and the IFC classes: separate the classes with commas, and `!IfcWall` leaves the walls out. The openings (`IfcFeatureElement`) are always out.

## The review

| Status | Meaning |
| --- | --- |
| New | Found by a run. Nobody looked at it yet |
| Active | Somebody must change the model |
| Reviewed | Looked at. No decision yet |
| Approved | Accepted as it is. No change |
| Resolved | Fixed. The last run did not find it again |

A next run keeps the status, the assignee and the comment of each clash:

- A clash that the run does not find again becomes Resolved.
- A Resolved clash that the run finds again becomes Active.

**Group by** puts the clashes under headers:

| Group by | One group for |
| --- | --- |
| Storey | The building storey of the two elements. A model that puts its elements in the building, not in a storey, gives "No storey" |
| Location | The clashes less than 3 m apart. Location 1 has the most clashes |
| Element types | A pair of types: Duct / Beam |
| Models | A pair of models |
| Status | A status |
| Assigned to | A person, and the clashes with nobody |

A click on a header closes or opens its group. Previous and Next follow the order of the spreadsheet.

The clash sets and their results are in the context (`context.plugins.clash`): a save keeps them, and each change is one undo step.

## In your own page

The operations need a context with an engine, and no shell. `runClash( context, id )` returns the number of clashes; `clashData( context )` gives the rules and the runs; `showClash( context, id, key )` selects, colours and frames the two elements. `editClashes( context, id, keys, changes )` changes many clashes in one undo step, and `saveClashViewpoint( context, id, keys )` keeps the camera for them. `toIfcClashJson( context )` gives the text of a `clashes.json` in the format of IfcClash: Bonsai and the `ifcclash` command read it.

<!-- example: clash/review -->
```ts
import { CLASH_COLOR_A, CLASH_COLOR_B, CLASH_STATUSES, addClashRule, attachUndo, clash, clashData, clashKey, clashPointInViewer, createContext, createEngine, editClash, editClashes, editClashRule, findClash, loadModel, mergeRun, removeClashRule, runClash, saveClashViewpoint, setClashStatus, showClash, smartGroups, toIfcClashJson, toIfcClashSets, undo, undoHistory } from '@aeco-dev/bonsaiweb';

const engine = await createEngine( document.getElementById( 'viewer' )!, { assets: '/bonsai/' } );
const context = createContext( engine );
attachUndo( context );
await loadModel( context, '/model.ifc' );

// a clash set: the walls against each other, where they touch or go into each other
const id = addClashRule( context, { name: 'Walls', mode: 'collision', a: { models: [], classes: 'IfcWall' }, b: null } );
editClashRule( context, id, { allowTouching: false } );
console.log( await runClash( context, id ) );                 // the number of clashes, found in the worker

const clashes = clashData( context ).runs[ id ]!.clashes;
const keys = clashes.map( clashKey );                          // `guidA-guidB`: the same pair has the same key in each run
console.log( smartGroups( clashes ), CLASH_STATUSES );         // the group of each clash; the statuses in their order
if ( keys[ 0 ] ) {

	// the two elements in CLASH_COLOR_A and CLASH_COLOR_B, and the camera on them
	await showClash( context, id, keys[ 0 ] );
	console.log( CLASH_COLOR_A, CLASH_COLOR_B, clashPointInViewer( context, clashes[ 0 ]!.p1 ) );
	setClashStatus( context, id, keys[ 0 ], 'active' );
	editClash( context, id, keys[ 0 ], { assignee: 'Structure', comment: 'Cut the wall back' } );
	saveClashViewpoint( context, id, [ keys[ 0 ] ] );          // showClash uses this camera next time
	console.log( findClash( context, id, keys[ 0 ] )?.status ); // 'active'

}

editClashes( context, id, keys, { status: 'reviewed' } );      // many clashes in one undo step
console.log( undoHistory( context ).undos );                   // the labels of the steps, oldest first
undo( context );

// a run that finds none of them again: each clash becomes resolved
console.log( mergeRun( [], clashes, new Date().toISOString() ).map( ( item ) => item.status ) );
console.log( toIfcClashSets( context ).length, toIfcClashJson( context ).length );   // the IfcClash format
console.log( context.plugins[ clash.id ] );                     // what a save writes
removeClashRule( context, id );
```

`spreadsheet()` of `@aeco-dev/bonsaiweb/gui` shows rows in columns, with groups, check boxes (`checks`) and pages of rows (`limit`). A page with no shell adds `@aeco-dev/bonsaiweb/gui.css` and `fonts.css` for the styles of the widgets.

## Limits

- A federation transform (a model moved in the Federation panel) does not apply to the test. The run gives a note.
- The test reads the IFC data of each model again in the worker. A big model needs some seconds and memory for its tree.
