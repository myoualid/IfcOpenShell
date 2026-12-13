<!-- This file was generated with the assistance of an AI coding tool. -->

# Drawings and sheets

The drawing functions make plans, sections, elevations and details of an IFC file as SVG. Each line in the SVG has the GlobalId of its element. They also add comments (annotations) such as dimensions and labels, list elements in schedules, and put drawings and schedules on sheets. The IFC file keeps all of them as Bonsai keeps them, so Bonsai opens them too. The lines come from the SVG serializer of IfcOpenShell. The functions work on any IFC file, also in Node, with no viewer.

The app **Drawings** (`apps/drawings`) works as a PDF reader and editor on these functions. Its tools are those of the documentation of Archicad: sections and details that you draw on a plan, markers, dimensions, labels, room stamps, schedules, sheets with drawing titles and revisions, and one PDF for all the sheets.

## The app

1. Click **Open IFC file**, or **Try the sample**. A model with no drawing starts with a plan, cut 1.2 m above its lowest point.
2. The book at the left has the pages in groups: **Plans**, **Sections**, **Elevations**, **Details**, **Schedules**, **3D views** and **Sheets**. A page on a sheet shows its reference, such as 1/A01. **New page** adds a page:
   - **Floor plan, cut at**: type the height of the cut, in metres.
   - **A plan of each storey**: one plan for each storey, cut at that height above the floor of the storey.
   - **A plan of each space**: one plan at 1:50 for each space, with the walls round it.
   - **Section from the 3D cut**: click **3D model**, cut the model with the section tool, then choose this item again.
   - **North, South, East or West elevation**.
   - **3D view**: a snapshot of the 3D model. Above the 3D model, choose its look (shaded, shaded with edges, technical, clay or x-ray), turn the model, then click **Snapshot**.
   - A **schedule** of the doors, the windows, the spaces or the other elements of the model.
   - **Sheet with this page**: an A3 sheet with a title block, and the page on it.
3. Use the tools above the page. A tool with ▾ has more tools of its kind: click ▾ to choose one. The button then keeps it.

   | Tool | Key | What it does |
   | --- | --- | --- |
   | Select | V | Click a line to select its element (also in the 3D model). Drag a comment to move it. Double-click a text to change it, or a marker to open its page |
   | Hand | H | Drag to move the page. Space gives the hand with any tool |
   | Text | T | Click, type, press Enter |
   | Callout | C | Drag from the point to the text, type, press Enter |
   | Label | G | Click an element. The label shows its name. At the right, choose what it shows: its type, a property, a quantity. It follows the model |
   | Dimension ▾ | D | Drag from one point to the other |
   | Chain dimension | J | Click each point. Double-click or press Enter to end. Backspace takes the last point away |
   | Angle dimension | A | Click a point of the first line, the corner, then a point of the second line |
   | Level dimension | E | On a section or an elevation, click a point: the mark shows its height |
   | Line ▾, Rectangle, Pen | L, R, P | Drag, or draw by hand |
   | Fill | F | Click each corner. Click the first corner again, or press Enter, to close it. It shows its area |
   | Cloud | K | Drag round a change |
   | North arrow ▾, Scale bar | N, B | Click where it goes. The north arrow points to the true north of the model. The scale bar follows the scale of the page |
   | Section ▾ | S | On a plan, drag a line across the model. A new section looks to the left of the line |
   | Detail | X | Drag a rectangle round a part of the page. A new detail at 1:20 shows it |

   The dimension tools snap to the corners and the middles of the lines: an orange square shows the snap. Shift keeps a line straight.
4. A plan shows a marker for each section, elevation and detail. Double-click a marker to open its page. Under **Markers** at the right, choose which markers each page shows. A detail is a smaller drawing at a larger scale. A section shows a line for each storey, with its name and its height. A plan shows a stamp in each space: its number, its name and its area.
5. The panel at the right shows the comments of the page, and the properties of the selection or of the page:
   - **Page**: the name, the scale and the view, the room stamps, and **Shows**: the classes of elements on the page. Clear a class to hide it.
   - **Crop**: a dashed frame goes round the drawing. Drag its sides and corners to show more or less of the model, or drag inside it to move it. The comments stay on the model. **Fit model** shows all of the model again.
   - **Schedule**: the class that it lists, the columns (add, move, remove), and **Same rows as one, with a count**.
   - **Sheet**: the paper, the title block, the drawings, the schedules and the 3D views on it, and the **Revisions**. **Add revision** adds a row over the title block. The last revision shows in the title block.
6. To put a page on a sheet, drag its thumbnail from the left onto the sheet. Drag a drawing on the sheet to move it: its title moves with it, and orange lines show when it lines up with another drawing or the frame (hold Alt to move it freely). The same lines help when you move a comment. Click a drawing to show the align bar over it: it puts the drawing to a side or the middle of the frame. Shift-click more drawings to line them up with each other, or to give them the same space between them. **Arrange** puts the drawings in rows again. Each drawing has its title under it: its number, its name and its scale.
7. **Print** (the printer) prints **This page**, or **All sheets as one PDF**: choose **Save as PDF** in the print box. **Download** gives the page as SVG. **Save** writes the IFC file with the drawings, the comments, the schedules and the sheets. **Export folder** writes the IFC file and all its documents to a folder, as Bonsai lays them out: `drawings/`, `layouts/` (the sheets), `schedules/` and `references/` (the 3D views as PNG). A sheet shows its 3D views by their path from `layouts/`, such as `../references/3D view 1.png`.

The browser keeps the PNG of each 3D view in its own storage, in a folder for the model, until you export it. The IFC file keeps only the path of the PNG.

### Large models and several models

- **Open IFC file** takes one file or more. The first file is the model of the drawings. The others are other models of the same site, such as the structure under the services. **Other models** at the top adds more of them later. The 3D model shows all of them.
- Under **Other models** at the right, choose which other models a drawing shows, in **Grey lines**, **Grey, filled cuts** or **Halftone**, and **Under the drawing** or **Over the drawing**. The models must share their georeferencing: the map conversion of each file, or the same map coordinates in their site placements. The IFC file keeps the choices of each drawing.
- **Fit on sheets** at the right shows the size of the drawing on paper and the number of sheets that it needs. Choose the sheet and the overlap, then click **Split into N sheets**:
  - Each part becomes a drawing at the same scale, on a sheet of its own.
  - A part with no element gets no sheet.
  - The whole drawing becomes a key plan, with the box and the reference of each part.
  - Each part shows a match line to each neighbour, with the reference of that neighbour, and the comments of the whole drawing.
- When the grid of the building is turned to world X, **Turn to the grid** turns the plan to the grid and fits it to the model. It then needs less paper. **Fit model** fits a drawing to the elements that it sees.
- **Slow shapes**: an element with an IfcAdvancedBrep, such as a curved pipe fitting, takes seconds to draw. When a model has more than 50 of them, the drawings leave them out and the app tells you. Select **Slow shapes** at the right to draw them.
- **Styles** at the right shows what each class of the page draws with: the fill, the material and the line width, from the stylesheet of Bonsai and the rules of Bonsai Web. Below it are the patterns of the stylesheet: a material named as a pattern takes that pattern. **Stylesheet** downloads the stylesheet, and **Patterns** its patterns, markers and symbols.
- A drawing takes only the elements in the box of its camera. A crop or a split part draws fast, also on a large model.

Each edit is one undo step: **Ctrl+Z** and **Ctrl+Y**. **Ctrl+F** finds elements and text on the page. **Ctrl+0** fits the page, **Ctrl+1** shows it at its printed size, and Ctrl and the mouse wheel zoom. **Page Up** and **Page Down** go to the page before or after. **Delete** removes the selected comment. **Esc** stops a tool.

The places of the drawings on a sheet, the fields of its title block and its revisions stay in the page only. The IFC file keeps the list of the drawings and the schedules of each sheet.

## The data

| Item | In the IFC file | Function |
| --- | --- | --- |
| Drawing | An `IfcAnnotation` with ObjectType `DRAWING`: its placement is the camera, its body is the box that the camera sees (the crop). `EPset_Drawing` has the scale, the target view, the elements to include or hide, and three properties of Bonsai Web: `ShowMarkers` (the markers that it shows, when not all of them), `SplitOf` (for a part, the GlobalId of the whole drawing), and `References` (JSON: the other models that it shows, and how). A group and a document go with it | `listDrawings`, `addDrawing`, `editDrawing`, `removeDrawing` |
| Comment | An `IfcAnnotation` in the group of its drawing, with the ObjectType of Bonsai: `TEXT`, `TEXT_LEADER`, `DIMENSION`, `ANGLE`, `SECTION_LEVEL`, `FILL_AREA`, `LINEWORK`, `REVISION_CLOUD` or `SYMBOL`. A label has a link to its element | `listAnnotations`, `addAnnotation`, `editAnnotation`, `removeAnnotation` |
| Schedule | An `IfcDocumentInformation` with Scope `SCHEDULE`, S01, S02…, with a reference to its .csv. Its Description has the class and the columns | `listSchedules`, `addSchedule`, `editSchedule`, `removeSchedule`, `scheduleTable` |
| Picture | An `IfcDocumentInformation` with Scope `REFERENCE`, R01, R02…, with a reference to its file, such as `references/3D view 1.png`. Its Description has its size on the paper | `listImages`, `addImage`, `removeImage` |
| Sheet | An `IfcDocumentInformation` with Scope `SHEET`, A01, A02… A reference for each drawing, schedule and picture on it: Description `DRAWING`, `SCHEDULE` or `REFERENCE`, as in Bonsai | `listSheets`, `addSheet`, `editSheet`, `removeSheet`, `addDrawingToSheet`, `removeDrawingFromSheet`, `addScheduleToSheet`, `removeScheduleFromSheet`, `addImageToSheet`, `removeImageFromSheet` |

Lengths are in metres. The points of a comment are on the plane of its drawing, from the middle of the camera: x to the right, y up.

`drawLinework` gives the lines in millimetres on the paper, in layers that drawing programs such as Inkscape show: **Rooms**, **Projection** and **Cut**, each with a layer for each IFC class, **In front**, and **Room stamps**. Each layer has `data-layer`, such as `cut IfcWall`. The markers, the annotations, the other models, the frame and title block of a sheet, and each view on a sheet are layers too. Each element `<g>` has `ifc:guid`, `ifc:name`, and the classes of Bonsai: the IFC class, `material-<name>`, and `cut` or `projection`. The cuts of the walls and slabs of one material join into one shape. With `rooms`, a plan also cuts the spaces and stamps each one. `drawMarkers` gives the markers of the other drawings, and `drawAnnotations` gives the comments. `drawingSvg` puts them in one SVG document with the stylesheet of `drawingStyle`: the stylesheet of Bonsai (`default.css`), read from its own files, then the rules of Bonsai Web, with the patterns, markers and symbols of Bonsai. A cut with the class `material-concrete` takes the pattern `concrete`, as in Bonsai; the usual material names (concrete, brick, masonry, steel, timber, glass, insulation…) take theirs too. `scheduleSvg` gives the table of a schedule. `sheetSvg` gives a sheet with a frame, a title block with its revisions, and its drawings with their titles.

A label or a schedule column is a key: `Name` or another attribute, `type`, `storey`, `class`, or a property or a quantity such as `Pset_DoorCommon.FireRating`. `propertyKeys` gives the keys of the elements of a class.

`splitCameras` gives the parts of a drawing that fit a frame, and `splitDrawing` adds them. `drawMarkers` then gives the boxes of the parts on the whole drawing (marker `SPLIT`) and the match lines on each part. `mainAngle` gives the angle of the grid of the building, and `fitCamera` fits a camera to the elements it sees. `drawReference` gives the lines of another model in a drawing, as a layer `<g class="reference …">` to put under or over the linework. `listSlowShapes` gives the elements with an IfcAdvancedBrep. With `slowShapes: false`, `drawLinework` leaves them out and lists them in `skipped`.

`listStoreys` gives the storeys with their heights, for a plan of each one. `modelBounds` with GlobalIds gives the box of some elements, such as one space, for a plan of it.

`planCamera`, `cameraFromSection` and `sectionOfCamera` go from the section planes of the viewer to cameras, and back. `sectionCameraFromLine` gives the camera of a section on a line of a plan, and `detailCamera` the camera of a rectangle of a drawing.

<!-- example: drawings/plan.test -->
```ts
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import {
	PAPERS, addAnnotation, addDrawing, addDrawingToSheet, addSheet, cameraFromSection, drawAnnotations, drawingStyle, drawingSvg, drawLinework, editAnnotation,
	editDrawing, editSheet, listAnnotations, listDrawings, listSheets, modelBounds, openIfc, placeViews, planCamera, removeAnnotation, removeDrawing,
	removeDrawingFromSheet, removeSheet, sectionOfCamera, sheetSvg,
} from '@aeco-dev/bonsaiweb';

// two walls, two doors and two windows
const bytes = await readFile( new URL( '../../../apps/files/ifc/window_wall.ifc', import.meta.url ) );
const ifc = await openIfc( new Uint8Array( bytes ), 'window_wall.ifc' );

it( 'makes a plan and a section as semantic SVG', async () => {

	// the box of the model, in metres: the cameras cover it
	const bounds = ( await modelBounds( ifc ) )!;
	const plan = await addDrawing( ifc, { name: 'GROUND FLOOR', camera: planCamera( bounds, bounds.min[ 2 ] + 1.2 ), scale: 100 } );
	// a section on a plane of the viewer: it cuts away where y > 5
	const section = await addDrawing( ifc, { name: 'SECTION A', camera: cameraFromSection( { normal: [ 0, 1, 0 ], offset: - 5 }, bounds ) } );
	expect( ( await listDrawings( ifc ) ).map( ( item ) => `${ item.name } ${ item.targetView } 1:${ item.scale }` ) ).toEqual( [ 'GROUND FLOOR PLAN_VIEW 1:100', 'SECTION A SECTION_VIEW 1:100' ] );

	// each <g> of the linework has the GlobalId of its element, and the classes of Bonsai
	const linework = await drawLinework( ifc, plan );
	expect( linework.svg ).toMatch( /<g class="IfcWall material-\w+ cut joined" ifc:guid="/ );
	expect( linework.elements ).toContain( String( ifc.byType( 'IfcDoor' )[ 0 ]!.get( 'GlobalId' ) ) );

	// the comments: a dimension, a tag that shows the name of a wall, and a revision cloud. Points are metres on the plane of the drawing
	const wall = String( ifc.byType( 'IfcWall' )[ 0 ]!.get( 'GlobalId' ) );
	await addAnnotation( ifc, plan, { kind: 'DIMENSION', points: [ { x: - 3, y: - 5 }, { x: 3, y: - 5 } ] } );
	const tag = await addAnnotation( ifc, plan, { kind: 'TEXT', points: [ { x: 0, y: 0 } ], text: '{{Name}}', product: wall } );
	const cloud = await addAnnotation( ifc, plan, { kind: 'REVISION_CLOUD', points: [ { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 2, y: 2 }, { x: 1, y: 2 }, { x: 1, y: 1 } ] } );
	await editAnnotation( ifc, tag, { text: 'W: {{Name}}' } );
	await removeAnnotation( ifc, cloud );
	expect( ( await listAnnotations( ifc, plan ) ).map( ( item ) => item.kind ) ).toEqual( [ 'DIMENSION', 'TEXT' ] );

	// the SVG document: the linework, the comments, and the stylesheet of Bonsai with the rules of Bonsai Web
	const svg = await drawingSvg( linework, await drawAnnotations( ifc, plan ) );
	expect( svg ).toContain( '>6000</text>' );
	const style = await drawingStyle();
	expect( svg ).toContain( `<style><![CDATA[\n${ style.css }\n]]></style>` );
	expect( style.css ).toContain( 'This file is part of Bonsai' );
	// the patterns, markers and symbols of Bonsai: a cut of the material "concrete" takes the pattern "concrete"
	expect( svg ).toContain( style.defs );
	expect( style.patterns ).toContain( 'concrete' );

	// the plane of the viewer that shows the cut of the section in 3D
	const [ shown ] = ( await listDrawings( ifc ) ).filter( ( item ) => item.id === section );
	expect( sectionOfCamera( shown!.camera ).offset ).toBeCloseTo( - 5 );
	await editDrawing( ifc, section, { scale: 50, exclude: 'IfcWindow' } );
	await removeDrawing( ifc, section );

} );

it( 'puts a drawing on a sheet', async () => {

	const [ plan ] = await listDrawings( ifc );
	const sheet = await addSheet( ifc, { name: 'PLANS' } );
	await addDrawingToSheet( ifc, sheet, plan!.id );
	await editSheet( ifc, sheet, { name: 'GENERAL' } );
	expect( ( await listSheets( ifc ) )[ 0 ] ).toMatchObject( { id: 'A01', name: 'GENERAL', drawings: [ plan!.id ] } );

	// the sheet SVG: an A3 with the plan at its first place
	const a3 = PAPERS.find( ( paper ) => paper.name === 'A3' )!;
	const drawing = await drawingSvg( await drawLinework( ifc, plan!.id ) );
	const [ place ] = placeViews( a3, [ { drawing: plan!.id, width: 81, height: 121 } ] );
	const svg = sheetSvg( a3, [ { ...place!, svg: drawing } ], { project: 'House', title: 'GENERAL', number: sheet, scale: '1:100', date: '2026-12-12', drawnBy: 'MO' } );
	expect( svg ).toContain( 'width="420mm" height="297mm"' );

	await removeDrawingFromSheet( ifc, sheet, plan!.id );
	await removeSheet( ifc, sheet );

} );
```

## Sections, details, schedules

<!-- example: drawings/documentation.test -->
```ts
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import {
	PAPERS, addAnnotation, addDrawing, addDrawingToSheet, addImage, addImageToSheet, addSchedule, addScheduleToSheet, addSheet, detailCamera, drawAnnotations, drawingSvg, drawLinework,
	drawMarkers, editDrawing, editSchedule, listDrawings, listImages, listSchedules, listSheets, listStoreys, modelBounds, openIfc, planCamera, propertyKeys, removeImage, removeImageFromSheet,
	removeSchedule, removeScheduleFromSheet, scheduleSvg, scheduleTable, sectionCameraFromLine, sheetSvg, splitCameras, splitDrawing, fitCamera, mainAngle, drawReference,
	listSlowShapes,
} from '@aeco-dev/bonsaiweb';

// two walls, two doors and two windows on one storey
const bytes = await readFile( new URL( '../../../apps/files/ifc/window_wall.ifc', import.meta.url ) );
const ifc = await openIfc( new Uint8Array( bytes ), 'window_wall.ifc' );

it( 'draws a section and a detail from the plan, with their markers', async () => {

	const bounds = ( await modelBounds( ifc ) )!;
	const camera = planCamera( bounds, bounds.min[ 2 ] + 1.2 );
	const plan = await addDrawing( ifc, { name: 'GROUND FLOOR', camera } );
	// a line across the plan, as the section tool of Archicad: the section looks to its left
	const section = await addDrawing( ifc, { name: 'SECTION A', camera: sectionCameraFromLine( camera, { x: - 3, y: 0 }, { x: 3, y: 0 }, bounds ) } );
	// a rectangle of the plan, at 1:20
	const detail = await addDrawing( ifc, { name: 'DETAIL 1', camera: detailCamera( camera, { x: - 3, y: - 5 }, { x: - 1, y: - 3 } ), scale: 20 } );

	// the plan shows the line of the section and the box of the detail; their heads have the labels
	const markers = await drawMarkers( ifc, plan, { labels: { [ section ]: 'A', [ detail ]: '1' } } );
	expect( markers ).toContain( `class="marker SECTION" data-drawing="${ section }"` );
	expect( markers ).toContain( `class="marker DETAIL" data-drawing="${ detail }"` );
	// the section shows the level of the storey
	expect( await drawMarkers( ifc, section ) ).toContain( 'class="marker STOREY"' );

	// the dimensions and symbols of a plan
	await addAnnotation( ifc, plan, { kind: 'DIMENSION', points: [ { x: - 3, y: - 5.5 }, { x: 0, y: - 5.5 }, { x: 3, y: - 5.5 } ] } );   // a chain
	await addAnnotation( ifc, plan, { kind: 'ANGLE', points: [ { x: 1, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 } ] } );
	await addAnnotation( ifc, plan, { kind: 'FILL_AREA', points: [ { x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 0, y: 1 } ] } );
	await addAnnotation( ifc, plan, { kind: 'SYMBOL', points: [ { x: 3, y: 5 } ], text: 'NORTH' } );
	await addAnnotation( ifc, section, { kind: 'SECTION_LEVEL', points: [ { x: 0, y: 0 }, { x: 1, y: 0 } ] } );
	const annotations = await drawAnnotations( ifc, plan );
	expect( annotations ).toContain( '>3000</text>' );
	expect( annotations ).toContain( '>90°</text>' );
	expect( annotations ).toContain( '>2.00 m²</text>' );

	// a plan with rooms gives each space a stamp; this model has no space
	const svg = await drawingSvg( await drawLinework( ifc, plan, { rooms: true } ), markers + annotations );
	expect( svg ).not.toContain( '<g class="IfcSpace stamp"' );

} );

it( 'lists the doors in a schedule, and puts it on a sheet', async () => {

	const doors = await addSchedule( ifc, { ifcClass: 'IfcDoor', name: 'Doors', columns: [ 'Name', 'storey' ] } );
	expect( await propertyKeys( ifc, 'IfcDoor' ) ).toContain( 'Name' );
	// the two doors are one row, with a count
	expect( ( await scheduleTable( ifc, doors ) ).rows ).toEqual( [[ '2', 'Door', 'My Storey' ]] );
	await editSchedule( ifc, doors, { group: false } );
	expect( ( await listSchedules( ifc ) )[ 0 ] ).toMatchObject( { id: 'S01', ifcClass: 'IfcDoor', group: false } );

	const sheet = await addSheet( ifc, { name: 'PLANS' } );
	await addScheduleToSheet( ifc, sheet, doors );
	const table = scheduleSvg( await scheduleTable( ifc, doors ) );
	const a3 = PAPERS.find( ( paper ) => paper.name === 'A3' )!;
	const page = sheetSvg( a3, [ { drawing: doors, x: 20, y: 20, svg: table } ], {
		project: 'House', title: 'PLANS', number: sheet, scale: '', date: '2026-12-12', drawnBy: 'MO',
		revisions: [ { id: 'A', date: '2026-12-12', description: 'First issue' } ],
	} );
	expect( page ).toContain( '>First issue</text>' );

	await removeScheduleFromSheet( ifc, sheet, doors );
	await removeSchedule( ifc, doors );
	expect( await listSchedules( ifc ) ).toEqual( [] );
	await addDrawingToSheet( ifc, sheet, ( await addDrawing( ifc, { name: 'ROOF', camera: planCamera( ( await modelBounds( ifc ) )!, 2.9 ) } ) ) );

} );

it( 'makes a plan of each storey, hides its section markers, and puts a picture on a sheet', async () => {

	const bounds = ( await modelBounds( ifc ) )!;
	const plans: string[] = [];
	for ( const storey of await listStoreys( ifc ) ) plans.push( await addDrawing( ifc, { name: storey.name, camera: planCamera( bounds, storey.elevation + 1.2 ) } ) );
	expect( plans ).toHaveLength( 1 );   // My Storey

	// the plan keeps its choice of markers: here no sections
	await editDrawing( ifc, plans[ 0 ]!, { markers: [ 'ELEVATION', 'DETAIL' ] } );
	expect( await drawMarkers( ifc, plans[ 0 ]! ) ).not.toContain( 'marker SECTION' );

	// a snapshot of the 3D model: the IFC file keeps its path; the PNG goes next to the IFC file at that path
	const picture = await addImage( ifc, { name: 'Front view', width: 160, height: 90 } );
	expect( ( await listImages( ifc ) ).find( ( item ) => item.id === picture )?.location ).toBe( 'references/Front view.png' );
	const sheet = await addSheet( ifc, { name: '3D VIEWS' } );
	await addImageToSheet( ifc, sheet, picture );
	expect( ( await listSheets( ifc ) ).find( ( item ) => item.id === sheet )?.images ).toEqual( [ picture ] );
	await removeImageFromSheet( ifc, sheet, picture );
	await removeImage( ifc, picture );
	expect( await listImages( ifc ) ).toEqual( [] );

} );

it( 'splits a plan that is too large for its sheet: one part on each sheet, with match lines', async () => {

	const plan = await addDrawing( ifc, { name: 'SITE', camera: planCamera( ( await modelBounds( ifc ) )!, 1.2 ), scale: 20 } );
	// the room for one part on a sheet, in millimetres: here a small one, so that the plan needs 2 × 2 parts
	const [ whole ] = ( await listDrawings( ifc ) ).filter( ( item ) => item.id === plan );
	const room = { width: whole!.camera.width * 1000 / 20 / 2 + 1, height: whole!.camera.height * 1000 / 20 / 2 + 1 };
	expect( splitCameras( whole!.camera, 20, room ) ).toHaveLength( 4 );

	const parts = await splitDrawing( ifc, plan, room );
	for ( const part of parts ) await addDrawingToSheet( ifc, await addSheet( ifc, { name: 'SITE' } ), part );
	// a part with no element gets no drawing: here the walls make an L, and the bottom right part is empty
	expect( parts ).toHaveLength( 3 );
	// the whole plan shows the box of each part; each part shows a match line to the part at its side and under it
	expect( ( await drawMarkers( ifc, plan ) ).match( /marker SPLIT"/g ) ).toHaveLength( 3 );
	expect( ( await drawMarkers( ifc, parts[ 0 ]! ) ).match( /MATCH LINE/g ) ).toHaveLength( 2 );

} );

it( 'turns a plan to the grid, and shows another model of the same site under it', async () => {

	// the grid of this model is along world X; a turned camera fits the model again
	const angle = await mainAngle( ifc ) * Math.PI / 180;
	const camera = await fitCamera( ifc, { ...planCamera( ( await modelBounds( ifc ) )!, 1.2 ), xAxis: [ Math.cos( angle ), Math.sin( angle ), 0 ] } );
	const plan = await addDrawing( ifc, { name: 'SERVICES', camera } );

	// the other model: here the same file again. The georeferencing of the two files matches them
	const structure = await openIfc( bytes, 'structure.ifc' );
	const under = await drawReference( ifc, plan, structure, { name: 'structure.ifc', style: 'FILLED' } );
	expect( under.svg ).toContain( 'class="reference FILLED" data-model="structure.ifc"' );
	// the drawing keeps the choice: the Drawings app reads it to draw the other model under the plan
	await editDrawing( ifc, plan, { references: [ { model: 'structure.ifc', style: 'FILLED', over: false, visible: true } ] } );
	expect( ( await listDrawings( ifc ) ).find( ( item ) => item.id === plan )?.references[ 0 ]?.style ).toBe( 'FILLED' );

	// elements with an IfcAdvancedBrep take seconds each: a drawing can leave them out
	expect( await listSlowShapes( ifc ) ).toEqual( [] );
	expect( ( await drawLinework( ifc, plan, { slowShapes: false } ) ).skipped ).toEqual( [] );

} );
```

## Sheet templates

A sheet template is a title block for one paper size. It has a frame, centring marks, grid zones and a title block with fields. The IFC file keeps a template as an `IfcTypeProduct` with the ApplicableOccurrence `IfcAnnotation/TITLEBLOCK`.

The file `apps/files/ifc/sheet-templates.ifc` is a library of templates: A0 to A4 landscape, and A3 and A4 portrait. To use a template:

1. Copy it into the model with `appendTitleblock()`. The lengths change to the length unit of the model.
2. Give it to a sheet with `setSheetTitleblock()`.
3. Draw the sheet with `sheetSvg()`. Give it the template from `readTitleblock()`.

A field in braces, such as `{{title}}`, shows the value of the sheet. The fields are `project`, `title`, `number`, `revision`, `scale`, `date`, `drawnBy` and `paper`.

`appendType()` copies any type from another IFC file, such as a door type. The two files can have different schemas and different units.

To make your own library, add templates to a file with `addTitleblock()`. To change the standard templates, edit `src/drawing/templates.ts` and run `node scripts/sheet-templates.mjs`.

<!-- example: drawings/templates.test -->
```ts
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import {
	addSheet, addTitleblock, appendTitleblock, appendType, blankIfc, listTitleblocks, openIfc, placeViews, readTitleblock, setSheetTitleblock, sheetSvg, sheetTitleblock,
	standardTitleblocks,
} from '@aeco-dev/bonsaiweb';

// the model, and the library of sheet templates: A0 to A4 landscape, A3 and A4 portrait
const ifc = await openIfc( new Uint8Array( await readFile( new URL( '../../../apps/files/ifc/window_wall.ifc', import.meta.url ) ) ), 'window_wall.ifc' );
const library = await openIfc( new Uint8Array( await readFile( new URL( '../../../apps/files/ifc/sheet-templates.ifc', import.meta.url ) ) ), 'sheet-templates.ifc' );

it( 'gives a sheet a title block template from the library', async () => {

	const templates = await listTitleblocks( library );
	expect( templates.map( ( template ) => template.name ) ).toContain( 'A3 portrait' );

	// copy the template into the model: its lines, its texts and its paper size
	const a3 = templates.find( ( template ) => template.name === 'A3 portrait' )!;
	const sheet = await addSheet( ifc, { name: 'PLANS' } );
	await setSheetTitleblock( ifc, sheet, await appendTitleblock( ifc, library, a3.id ) );
	expect( await sheetTitleblock( ifc, sheet ) ).toBe( a3.id );

	// the sheet has the paper, the frame and the title block of the template
	const template = await readTitleblock( ifc, a3.id );
	const view = '<svg xmlns="http://www.w3.org/2000/svg" width="100mm" height="80mm" viewBox="0 0 100 80"></svg>';
	const [ place ] = placeViews( template.paper, [ { drawing: 'plan', width: 100, height: 80 } ], template.frame );
	const svg = sheetSvg( template.paper, [ { ...place!, svg: view } ], { project: 'House', title: 'PLANS', number: sheet, scale: '1:100', date: '2026-12-12', drawnBy: 'MO' }, template );
	expect( svg ).toContain( 'width="297mm" height="420mm"' );
	expect( svg ).toContain( 'data-field="title">PLANS</text>' );

} );

it( 'makes a library of templates, and copies any type from it', async () => {

	const own = await blankIfc( 'Our templates' );
	const [ a1 ] = standardTitleblocks();
	await addTitleblock( own, { ...a1!, name: 'A1 office' } );
	expect( ( await listTitleblocks( own ) ).map( ( template ) => template.name ) ).toEqual( [ 'A1 office' ] );

	// appendType() copies any type: here a template, as a type
	const type = own.byType( 'IfcTypeProduct' )[ 0 ]!;
	expect( ( await appendType( ifc, own, String( type.get( 'GlobalId' ) ) ) ).get( 'Name' ) ).toBe( 'A1 office' );

} );
```
