<!-- This file was generated with the assistance of an AI coding tool. -->

# Build an app with the shell

The shell is a complete BIM application around a context: a ribbon, docked panels, a progress bar, drops, keyboard shortcuts and an unsaved-changes prompt. It is optional: it calls the same functions and operations as a script does. Its code, the gui and the layout load the first time a page calls `createShell`, and each panel loads when it mounts.

```ts
import { attachUndo, createEngine, createContext, createShell, fileSystemStorage, showContext } from '@aeco-dev/bonsaiweb';

const shell = await createShell( document.body, configuration );
const engine = await createEngine( shell.canvas );
const app = createContext( engine );
attachUndo( app );
await showContext( shell, app, { storage: fileSystemStorage() } );
```

`createShell` draws the page before the viewer loads, so the page shows at once, and adds the styles of the gui, the layout and the shell to the page. The engine draws in `shell.canvas`. `showContext` connects the ribbon, the panels, drops, the keyboard and the prompt to the context.

## The configuration

`createShell` takes `{ ui, ribbon, title, keyboard, confirmUnload }`. `app/configuration/` is a complete one to copy:

| File | Export | What it gives |
| --- | --- | --- |
| `config.ui.js` | `WorldComponent`, `layoutConfig` | The widget tree of the page and the sizes of its regions |
| `config.ribbon.js` | `workModes`, `ribbonButtons`, `defaultWorkMode` | The tabs of the header and the buttons of the ribbon |

`WorldComponent` is a widget tree. Its ids are the contract with the layout:

```text
World
  RibbonMenu
    HeaderBar
      Logo
      WorkModeBar          the work-mode tabs go here
      HeaderMenu
        LayoutToggleBar
    RibbonBar              one node for each ribbon group
  WorkspaceBottom
  WorkspaceLeft            context, spatial tree
  WorkspaceRight           properties
  Viewport                 shell.canvas goes here
  Footer                   progress and status
```

## The ribbon

A work mode is a tab of the header; a group with a `workMode` shows only in that mode. A button is data:

<!-- docs-check:skip: JavaScript of app/configuration/config.ribbon.js -->
```ts
button( 'RB_ViewFront', 'Front', 'filter_center_focus', { operation: lookFrom, args: [ 'FRONT' ] } )
```

That is the DOM id, the label, a Material icon, and what the button does. It does one of these:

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
