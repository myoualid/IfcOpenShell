<!-- This file was generated with the assistance of an AI coding tool. -->

# Build an app with the shell

The shell is a complete BIM app: a ribbon, docked panels, file drops, keyboard shortcuts and a prompt for unsaved changes. It is optional. It calls the same functions as your code.

## A complete app

<!-- example: shell/app -->
```ts
import { attachUndo, createContext, createEngine, createShell, fileSystemStorage, showContext } from '@aeco-dev/bonsaiweb';

const shell = await createShell( document.body );                            // the page: ribbon, docks, footer
const engine = await createEngine( shell.canvas, { assets: '/bonsai/' } );   // the viewer goes in the middle
const context = createContext( engine );
attachUndo( context );
await showContext( shell, context, { storage: fileSystemStorage() } );       // connect the ribbon and panels to the context
```

The user opens files with **Open** or by a drop on the viewer. **Save** writes to a file on the disk. The shell adds its styles to the page: you link no stylesheet.

## The page

```text
ribbon        the tabs and the buttons
left dock     Context, Spatial
viewport      the viewer (shell.canvas)
right dock    Properties
footer        progress and status
```

The user moves a panel to another dock by its header.

## The built-in panels

| Panel | Where | What it does |
| --- | --- | --- |
| Context | Left | The models: hide, place, export, open the live file |
| Spatial | Left | The spatial tree. A row selects its elements |
| Properties | Right | The active element: attributes and property sets |
| Federation | Dialog | The survey point and the false origin |
| Settings | Dialog | The background, the snapshot size, the mouse |
| Shading | Over the viewer | The render mode |
| Viewer tools | Over the viewer | Hints and the measure result |

The Spatial and Properties panels show IFC data. They fill when the user opens the live file of a model, with the button of its row in the Context panel.

## Your own ribbon

The default ribbon is `defaultRibbon`. Keep only some of its groups:

<!-- example: shell/ribbon -->
```ts
import { createContext, createEngine, createShell, defaultRibbon, showContext } from '@aeco-dev/bonsaiweb';

const groups = new Set( [ 'RG_File', 'RG_Views', 'RG_Camera', 'RG_Visibility' ] );
const shell = await createShell( document.body, {
	title: 'My viewer',
	ribbon: { ...defaultRibbon, buttons: defaultRibbon.buttons.filter( ( group ) => groups.has( group.id ) ) },
} );
const context = createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) );
await showContext( shell, context );
```

Add a group with your own buttons:

<!-- example: shell/buttons -->
```ts
import { createContext, createEngine, createShell, defaultRibbon, lookFrom, showContext } from '@aeco-dev/bonsaiweb';
import type { RibbonGroup } from '@aeco-dev/bonsaiweb';

const sides: RibbonGroup = {
	id: 'RG_Sides',
	type: 'RibbonGroup',
	name: 'Sides',
	workMode: 'Navigate',                     // the tab of the group: Federation, Navigate or View
	children: [
		{ id: 'RB_Front', type: 'Button', name: 'Front', icon: 'filter_center_focus', operation: lookFrom, args: [ 'FRONT' ] },
		{ id: 'RB_Top', type: 'Button', name: 'Top', icon: 'vertical_align_top', operation: lookFrom, args: [ 'TOP' ] },
	],
};

const shell = await createShell( document.body, { ribbon: { ...defaultRibbon, buttons: [ ...defaultRibbon.buttons, sides ] } } );
const context = createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) );
await showContext( shell, context );
```

A button does one of these:

| Key | What the button does |
| --- | --- |
| `operation`, `args` | Runs the operation with these arguments, after the context |
| `action` | Runs a command of the shell: `open`, `save`, `saveAs`, `new`, `snapshot`, `exportModel`, `undo`, `redo`, `panels` |
| `panel` | Shows or hides a panel |

`id` must be unique: it is the id of the button in the page. `icon` is the name of a Material icon.

## Show and hide panels from code

<!-- example: shell/panels -->
```ts
import {
	BUILT_IN_PANELS, createContext, createEngine, createShell, destroyShell, panelVisible, requestPanel, runAction, setWorkMode, showContext, togglePanel,
} from '@aeco-dev/bonsaiweb';

const shell = await createShell( document.body );
const context = createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) );
await showContext( shell, context, { panels: BUILT_IN_PANELS } );   // BUILT_IN_PANELS is the default

setWorkMode( shell, 'View' );                   // the ribbon tab: Federation, Navigate or View
togglePanel( shell, 'settings' );               // show it, or hide it
togglePanel( shell, 'properties', true );       // show it
console.log( panelVisible( shell, 'settings' ) );
requestPanel( shell, 'settings', { show: false } );   // show a panel and give it data; show: false hides it
await runAction( shell, 'undo' );               // a command of the ribbon: open, save, snapshot, undo, ...

destroyShell( shell );                          // remove the shell from the page
```
