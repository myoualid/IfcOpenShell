<!-- This file was generated with the assistance of an AI coding tool. -->

# Build an app with the shell

The shell is a complete BIM application around a context: a ribbon, docked panels, a progress bar, drops, keyboard shortcuts and an unsaved-changes prompt. It is optional: it calls the same functions and operations as a script does. Its code and the gui load the first time a page calls `createShell`, and each panel loads when it mounts.

```ts
import { attachUndo, createEngine, createContext, createShell, fileSystemStorage, showContext } from '@aeco-dev/bonsaiweb';

const shell = await createShell( document.body );
const engine = await createEngine( shell.canvas );
const app = createContext( engine );
attachUndo( app );
await showContext( shell, app, { storage: fileSystemStorage() } );
```

`createShell` draws the page before the viewer loads, so the page shows at once, and adds the styles of the gui and the shell to the page. The engine draws in `shell.canvas`. `showContext` connects the ribbon, the panels, drops, the keyboard and the prompt to the context.

## The configuration

`createShell` takes `{ ribbon, layout, logo, title, keyboard, confirmUnload }`. Each one has a default: with none, the ribbon is `defaultRibbon` (the work modes Federation, Navigate and View), and a small screen shows the properties first. An app with fewer groups filters `defaultRibbon.buttons`; an app with more appends its own groups:

```ts
import { createShell, defaultRibbon } from '@aeco-dev/bonsaiweb';

const viewer = new Set( [ 'RG_File', 'RG_Views', 'RG_Camera', 'RG_Visibility' ] );
const shell = await createShell( document.body, {
	title: 'My viewer',
	ribbon: { ...defaultRibbon, buttons: defaultRibbon.buttons.filter( ( group ) => viewer.has( group.id ) ) },
} );
```

The three apps of `apps/` do so ([apps/README.md](../../apps/README.md)).

The page is the workspace of the gui. It has no widget tree to configure:

```text
ribbon                     the work-mode tabs, and the groups of the selected one
left dock                  federation, spatial tree
viewport                   shell.canvas is here
right dock                 properties
bottom dock                closed until a panel shows there
footer                     the logo, progress and status
```

`layout` is `{ left, right, bottom, compactPanel }`: the sizes of the docks in pixels, and the id of the panel that a phone or a tablet shows first. The user moves a panel to another dock by its header, and undocks it into a dialog. `shell.workspace` is the page: `shell.workspace.footer` is where a page adds its own status.

## The ribbon

A work mode is a tab of the header; a group with a `workMode` shows only in that mode. A button is data:

```ts
import { lookFrom } from '@aeco-dev/bonsaiweb';
import type { RibbonControl } from '@aeco-dev/bonsaiweb';

const front: RibbonControl = { id: 'RB_ViewFront', type: 'Button', name: 'Front', icon: 'filter_center_focus', operation: lookFrom, args: [ 'FRONT' ] };
```

That is the DOM id, the type, the label, a Material icon, and what the button does. It does one of these:

| Key | Effect |
| --- | --- |
| `operation`, `args` | Runs the operation with the list of arguments. A failure shows in the footer |
| `action` | Runs a command of the shell: `open`, `save`, `saveAs`, `new`, `snapshot`, `exportModel`, `undo`, `redo`, `panels` |
| `panel` | Shows or hides a panel |

A checkbox gives its value to the operation. `pressed( context )` keeps a checkbox or a button in step with the context, and a button with `pressed` gives the operation the opposite value: the Fly and Measure buttons are `setPointer` with `pressed: ( context ) => pointerOf( context ) === mode`. A plugin adds its own groups ([Write a plugin](plugins.md)).

## The panels

`BUILT_IN_PANELS` mount unless the page gives its own list (`showContext( shell, context, { panels } )`):

| Panel | Where | What it does |
| --- | --- | --- |
| Context | Left | One row for each model: visibility, the live file (open or close), placement, export of its `.ifc`, `.ifcview` or both |
| Spatial | Left | The spatial tree of the live IFC files. A row selects its elements; a selection in the viewport opens its row |
| Properties | Right | The active element: class, attributes, type, container, property sets and quantity sets |
| Federation | Dialog | The survey point and the false origin of the context |
| Settings | Dialog | The background, the snapshot size, the mouse preset |
| Shading | Over the viewport | The render mode and its settings |
| Viewer tools | Over the viewport | The hint line and the measure readout |

After `showContext`, a page shows and hides panels by id:

```ts
import { panelVisible, requestPanel, togglePanel } from '@aeco-dev/bonsaiweb';

togglePanel( shell, 'settings' );                 // show or hide
togglePanel( shell, 'properties', true );         // show
requestPanel( shell, 'counts', { guid } );        // show it and hand data to its request()
console.log( panelVisible( shell, 'settings' ) );
```

## A click, end to end

Pressing **Hide** on the View tab:

1. The ribbon calls `runOperation( context, setHidden )`: the button holds the operation itself. With no ids, `setHidden` takes the selection.
2. `runOperation` asks `available`: the viewer must be ready.
3. `setHidden` writes the GlobalIds of the selection into `context.objects`. Undo records the step.
4. The engine sees the change of `context.objects` and hides those elements. The Federation panel and the page title (`•` for unsaved) follow the context.
5. Ctrl+Z puts the earlier data back, and the engine shows the elements again.
