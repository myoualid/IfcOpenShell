# shell

The optional app around the viewer: the ribbon and the panels. Make your
own panels and plugins.

Import it from `@aeco-dev/bonsaiweb`. The gui code loads in the first
createShell(), each panel when it mounts.

## Functions

### createShell()

```ts
function createShell(container, options?): Promise<Shell>;
```

Draws the layout, the ribbon and the progress bar in `container`, before
the viewer loads, so the page shows at once. The viewer goes in
shell.canvas: `createEngine( shell.canvas )`. With no options, the ribbon
is [defaultRibbon](#defaultribbon).

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `container` | `HTMLElement` |
| `options?` | [`ShellOptions`](#shelloptions) |

#### Returns

`Promise`\<[`Shell`](#shell)\>

#### Example

```ts
import { attachUndo, createContext, createEngine, createShell, showContext } from '@aeco-dev/bonsaiweb';

const shell = await createShell( document.body, { title: 'My viewer' } );   // the ribbon, the docks, the footer
const engine = await createEngine( shell.canvas, { assets: '/bonsai/' } );   // the viewer goes in the middle
const context = createContext( engine );
attachUndo( context );
await showContext( shell, context );
```

***

### definePanel()

```ts
function definePanel(definition): PanelDefinition;
```

Returns the panel definition as it is, with its TypeScript type. A panel
module exports one as its default export.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `definition` | [`PanelDefinition`](#paneldefinition) |

#### Returns

[`PanelDefinition`](#paneldefinition)

#### Example

```ts
import { createContext, createEngine, createShell, definePanel, showContext, BUILT_IN_PANELS } from '@aeco-dev/bonsaiweb';

const countPanel = definePanel( {
	id: 'count',
	spec: { position: 'right', label: 'Count', icon: 'tag' },
	mount( { watch } ) {

		const root = document.createElement( 'p' );
		watch( ( context ) => context.selection.length, ( count ) => {

			root.textContent = `${ count } selected`;

		}, { immediate: true } );
		return { root };

	},
} );

const shell = await createShell( document.body );
const context = createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) );
await showContext( shell, context, { panels: [ ...BUILT_IN_PANELS, async () => ( { default: countPanel } ) ] } );
```

***

### definePlugin()

```ts
function definePlugin<S>(definition): PluginDefinition<S>;
```

Returns the plugin definition as it is, with its TypeScript type. Give the
plugin an id in lowercase-with-dashes.

#### Type Parameters

| Type Parameter | Default type |
| ------ | ------ |
| <a id="type-parameter-s-1"></a> `S` | `unknown` |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `definition` | [`PluginDefinition`](#plugindefinition)\<`S`\> |

#### Returns

[`PluginDefinition`](#plugindefinition)\<`S`\>

#### Example

```ts
import { createContext, createEngine, createShell, definePanel, definePlugin, pluginData, showContext } from '@aeco-dev/bonsaiweb';

const notesPanel = definePanel( {
	id: 'notes',
	spec: { position: 'right', label: 'Notes', icon: 'notes' },
	mount( { watch } ) {

		const root = document.createElement( 'pre' );
		watch( ( context ) => pluginData( context, notes ).text, ( text ) => void ( root.textContent = text ), { immediate: true } );
		return { root };

	},
} );

// the data is in the context: a save writes it, undo covers it
const notes = definePlugin( {
	id: 'notes',
	data: { version: 1, initial: { text: '' } },
	panels: [ async () => ( { default: notesPanel } ) ],
	ribbon: { tab: 'Review', group: 'Notes', buttons: [ { panel: 'notes', icon: 'notes', label: 'Notes' } ] },
} );

const shell = await createShell( document.body );
await showContext( shell, createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) ), { plugins: [ notes ] } );
```

***

### destroyShell()

```ts
function destroyShell(shell): void;
```

Removes the shell from the page. The context and the engine stay.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `shell` | [`Shell`](#shell) |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, createShell, destroyEngine, destroyShell, showContext } from '@aeco-dev/bonsaiweb';

const shell = await createShell( document.body );
const engine = await createEngine( shell.canvas, { assets: '/bonsai/' } );
await showContext( shell, createContext( engine ) );

destroyShell( shell );    // removes the panels, the ribbon and the listeners
destroyEngine( engine );
```

***

### panelVisible()

```ts
function panelVisible(shell, id): boolean;
```

true when the panel `id` is mounted and shows.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `shell` | [`Shell`](#shell) |
| `id` | `string` |

#### Returns

`boolean`

#### Example

```ts
import { createContext, createEngine, createShell, panelVisible, showContext } from '@aeco-dev/bonsaiweb';

const shell = await createShell( document.body );
await showContext( shell, createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) ) );

console.log( panelVisible( shell, 'properties' ) );   // true
```

***

### pluginData()

```ts
function pluginData<S>(context, plugin): S;
```

Returns the data of a plugin. When the context has no data from this version
of the plugin, returns `data.initial`.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-s-2"></a> `S` |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `plugin` | [`PluginDefinition`](#plugindefinition)\<`S`\> |

#### Returns

`S`

#### Example

```ts
import { createContext, definePlugin, pluginData } from '@aeco-dev/bonsaiweb';

const notes = definePlugin( { id: 'notes', data: { version: 1, initial: { text: '' } } } );

const context = createContext();
console.log( pluginData( context, notes ) );   // { text: '' }: the initial data until a change
```

***

### requestPanel()

```ts
function requestPanel(
   shell, 
   id, 
   data?
): boolean;
```

Shows a panel ({ show: false } hides it) and hands it the data. Returns false when there is no such panel.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `shell` | [`Shell`](#shell) |
| `id` | `string` |
| `data?` | `Record`\<`string`, `unknown`\> |

#### Returns

`boolean`

#### Example

```ts
import { createContext, createEngine, createShell, definePanel, requestPanel, showContext, BUILT_IN_PANELS } from '@aeco-dev/bonsaiweb';

const notePanel = definePanel( {
	id: 'note',
	spec: { position: 'right', label: 'Note', icon: 'notes' },
	mount() {

		const root = document.createElement( 'p' );
		return { root, request: ( data ) => void ( root.textContent = String( data.text ) ) };

	},
} );

const shell = await createShell( document.body );
const context = createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) );
await showContext( shell, context, { panels: [ ...BUILT_IN_PANELS, async () => ( { default: notePanel } ) ] } );

requestPanel( shell, 'note', { text: 'Check the stair' } );   // shows the panel and calls its request()
requestPanel( shell, 'properties', { show: false } );          // hides a panel
```

***

### runAction()

```ts
function runAction(
   shell, 
   name, 
   args?
): Promise<unknown>;
```

Runs a shell action by name. When the action fails, the shell shows the error
and the promise does not reject. An unknown name rejects.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `shell` | [`Shell`](#shell) |
| `name` | `string` |
| `args?` | `Record`\<`string`, `unknown`\> |

#### Returns

`Promise`\<`unknown`\>

#### Example

```ts
import { createContext, createEngine, createShell, runAction, showContext } from '@aeco-dev/bonsaiweb';

const shell = await createShell( document.body );
await showContext( shell, createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) ) );

// the commands of the ribbon: open, save, saveAs, new, snapshot, exportModel, undo, redo, panels
await runAction( shell, 'snapshot' );
```

***

### setPluginData()

```ts
function setPluginData<S>(
   context, 
   plugin, 
   data
): void;
```

Sets the data of a plugin. A save writes it in the .bonsaiweb.json. It is one
undo step.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-s-3"></a> `S` |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`Context`](context.md#context) |
| `plugin` | [`PluginDefinition`](#plugindefinition)\<`S`\> |
| `data` | `S` |

#### Returns

`void`

#### Example

```ts
import { attachUndo, createContext, definePlugin, pluginData, setPluginData, undo } from '@aeco-dev/bonsaiweb';

const notes = definePlugin( { id: 'notes', data: { version: 1, initial: { text: '' } } } );

const context = createContext();
attachUndo( context );
setPluginData( context, notes, { text: 'Check the stair' } );   // one undo step; a save writes it
undo( context );
console.log( pluginData( context, notes ).text );               // ''
```

***

### setWorkMode()

```ts
function setWorkMode(shell, id): void;
```

Shows the ribbon groups of the work mode `id` and hides the others.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `shell` | [`Shell`](#shell) |
| `id` | `string` |

#### Returns

`void`

#### Example

```ts
import { createContext, createEngine, createShell, setWorkMode, showContext } from '@aeco-dev/bonsaiweb';

const shell = await createShell( document.body );
await showContext( shell, createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) ) );

setWorkMode( shell, 'View' );   // the ribbon tab: Federation, Navigate or View
```

***

### showContext()

```ts
function showContext(
   shell, 
   context, 
   options?
): Promise<void>;
```

Shows a context in the shell: the ribbon changes it, the panels follow
it, a drop opens into it. Resolves once the panels and the plugins' panels
are up.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `shell` | [`Shell`](#shell) |
| `context` | [`Context`](context.md#context) |
| `options?` | [`ShowOptions`](#showoptions) |

#### Returns

`Promise`\<`void`\>

#### Example

```ts
import { createContext, createEngine, createShell, fileSystemStorage, showContext } from '@aeco-dev/bonsaiweb';

const shell = await createShell( document.body );
const context = createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) );

// connect the ribbon and the panels to the context; Save writes to a file on the disk
await showContext( shell, context, { storage: fileSystemStorage() } );
```

***

### togglePanel()

```ts
function togglePanel(
   shell, 
   id, 
   show?
): boolean;
```

true shows, false hides, nothing flips. Returns false when there is no such panel.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `shell` | [`Shell`](#shell) |
| `id` | `string` |
| `show?` | `boolean` |

#### Returns

`boolean`

#### Example

```ts
import { createContext, createEngine, createShell, showContext, togglePanel } from '@aeco-dev/bonsaiweb';

const shell = await createShell( document.body );
await showContext( shell, createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) ) );

togglePanel( shell, 'spatial' );          // hide it when it is shown, show it when it is hidden
togglePanel( shell, 'settings', true );   // show
```

## Variables

### BUILT\_IN\_PANELS

```ts
const BUILT_IN_PANELS: readonly PanelLoader[];
```

The panels of the shell, in the order they mount: context, settings,
display, survey, spatial tree, properties, viewer tools, shading. Give
showContext() a list of your own to leave some out.

#### Example

```ts
import { createContext, createEngine, createShell, showContext, BUILT_IN_PANELS } from '@aeco-dev/bonsaiweb';

// the default panels: federation, settings, display, georeferencing, spatial, properties, viewer tools, shading
const shell = await createShell( document.body );
await showContext( shell, createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) ), { panels: BUILT_IN_PANELS } );
```

***

### defaultRibbon

```ts
const defaultRibbon: RibbonConfig;
```

The ribbon of createShell() when its options give none.

#### Example

```ts
import { createContext, createEngine, createShell, defaultRibbon, showContext } from '@aeco-dev/bonsaiweb';

// keep only some groups of the default ribbon
const groups = new Set( [ 'RG_File', 'RG_Views', 'RG_Camera', 'RG_Visibility' ] );
const ribbon = { ...defaultRibbon, buttons: defaultRibbon.buttons.filter( ( group ) => groups.has( group.id ) ) };

const shell = await createShell( document.body, { ribbon } );
await showContext( shell, createContext( await createEngine( shell.canvas, { assets: '/bonsai/' } ) ) );
```

## Interfaces

### DialogSpec

A panel in a floating dialog. A ribbon button with `panel: id` opens and
closes the dialog, and shows pressed while it is open.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-icon"></a> `icon` | `string` |
| <a id="property-maxheight"></a> `maxHeight?` | `string` |
| <a id="property-title"></a> `title` | `string` |
| <a id="property-width"></a> `width?` | `string` |

***

### DropPayload

What a drop gives: the files, the entries of a dropped folder, or what a
drop type parsed.

#### Indexable

```ts
[key: string]: unknown
```

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-entries"></a> `entries?` | [`FileEntry`](context.md#fileentry)[] |
| <a id="property-file"></a> `file?` | `File` |
| <a id="property-files"></a> `files?` | `File`[] |
| <a id="property-label"></a> `label?` | `string` |

***

### MountedPanel

What mount() returns. `root` is the element that the shell docks or puts in a
dialog. With no root, the panel adds its own elements to the page, for
example over the viewport or in the footer.

#### Methods

##### destroy()?

```ts
destroy?(): void;
```

called when the panel is removed: remove here what the panel added
outside its root

###### Returns

`void`

##### request()?

```ts
request?(data): void;
```

requestPanel( shell, id, data ) calls it with the data

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `data` | `Record`\<`string`, `unknown`\> |

###### Returns

`void`

##### shown()?

```ts
shown?(): void;
```

called when its dialog opens

###### Returns

`void`

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-root"></a> `root?` | `HTMLElement` \| `null` |

***

### PanelDefinition

A panel: its id, where it shows, and mount(), which draws it. definePanel()
gives it its type.

#### Methods

##### mount()

```ts
mount(tools): void | MountedPanel;
```

draws the panel. The watches and the cleanups of `tools` end with the
panel.

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `tools` | [`PanelTools`](#paneltools) |

###### Returns

`void` \| [`MountedPanel`](#mountedpanel)

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-dialog"></a> `dialog?` | [`DialogSpec`](#dialogspec) |
| <a id="property-id"></a> `id` | `string` |
| <a id="property-spec"></a> `spec?` | [`PanelSpec`](#panelspec) |

***

### PanelSpec

Where a docked panel goes.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-autoshow"></a> `autoShow?` | `boolean` | false: the panel starts hidden, and the user shows it from the Panels dialog |
| <a id="property-icon-1"></a> `icon` | `string` | - |
| <a id="property-label-1"></a> `label` | `string` | - |
| <a id="property-position"></a> `position` | `Dock` | - |
| <a id="property-title-1"></a> `title?` | `string` | - |

***

### PanelTools

What a panel's mount() gets. watch() and onCleanup() end with the panel.

#### Methods

##### onCleanup()

```ts
onCleanup(fn): void;
```

runs fn when the panel is destroyed

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `fn` | () => `void` |

###### Returns

`void`

##### run()

```ts
run<A, R>(operation, ...args): Promise<Awaited<R> | undefined>;
```

runs an operation on the context. A failure shows in the footer, and the
promise resolves with undefined.

###### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-a"></a> `A` *extends* `unknown`[] |
| <a id="type-parameter-r"></a> `R` |

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `operation` | ((`context`, ...`args`) => `R`) & [`OperationInfo`](context.md#operationinfo) |
| ...`args` | `A` |

###### Returns

`Promise`\<`Awaited`\<`R`\> \| `undefined`\>

##### watch()

```ts
watch<T>(
   selector, 
   fn, 
   options?
): void;
```

subscribe() for the life of the panel: calls `fn` when the value that
`selector` returns changes

###### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-t"></a> `T` |

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `selector` | (`context`) => `T` |
| `fn` | (`next`, `previous`) => `void` |
| `options?` | [`SubscribeOptions`](context.md#subscribeoptions)\<`T`\> |

###### Returns

`void`

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-context"></a> `context` | [`Context`](context.md#context) |
| <a id="property-shell"></a> `shell` | [`Shell`](#shell) |

***

### PluginDefinition

A plugin: what it saves, its panels, its ribbon buttons, the drops it takes,
and setup(). definePlugin() gives it its type; showContext() mounts it.

#### Type Parameters

| Type Parameter | Default type |
| ------ | ------ |
| <a id="type-parameter-s"></a> `S` | `unknown` |

#### Methods

##### setup()?

```ts
setup?(args): void | (() => void);
```

called after its panels are mounted. It can return a function that undoes
what it did.

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `args` | \{ `context`: [`Context`](context.md#context); `shell`: [`Shell`](#shell); \} |
| `args.context` | [`Context`](context.md#context) |
| `args.shell` | [`Shell`](#shell) |

###### Returns

`void` \| (() => `void`)

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-data"></a> `data?` | `object` | the data that the plugin keeps in context.plugins[ id ]: the version of its format, and the data to start with |
| `data.initial` | `S` | - |
| `data.version` | `number` | - |
| <a id="property-drop"></a> `drop?` | `object` | the drops it takes |
| `drop.types?` | [`DropType`](#droptype)[] | the drag types it reads besides files |
| `drop.handle?` | (`payload`, `context`) => `boolean` | takes a drop; true when it did, so the shell does not open it |
| <a id="property-id-1"></a> `id` | `string` | - |
| <a id="property-name"></a> `name?` | `string` | - |
| <a id="property-panels"></a> `panels?` | [`PanelLoader`](#panelloader)[] | - |
| <a id="property-ribbon"></a> `ribbon?` | [`PluginRibbon`](#pluginribbon) | - |

***

### PluginRibbon

`{ tab, group, buttons }` is one group; `{ tab, tabName, groups }` is
several, and a group may go to another work mode.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-buttons"></a> `buttons?` | [`PluginRibbonButton`](#pluginribbonbutton)[] |
| <a id="property-group"></a> `group?` | `string` |
| <a id="property-groups"></a> `groups?` | `object`[] |
| <a id="property-tab"></a> `tab` | `string` |
| <a id="property-tabname"></a> `tabName?` | `string` |

***

### PluginRibbonButton

The ribbon buttons of a plugin. `{ tab, group, buttons }` adds one group to
the work mode `tab`. `{ tab, tabName, groups }` adds several groups; a group
can give its own `tab`. `tabName` is the name of the work mode `tab`.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-action"></a> `action?` | `string` |
| <a id="property-args"></a> `args?` | `unknown` |
| <a id="property-icon-2"></a> `icon?` | `string` |
| <a id="property-id-2"></a> `id?` | `string` |
| <a id="property-label-2"></a> `label?` | `string` |
| <a id="property-operation"></a> `operation?` | [`Operation`](context.md#operation) |
| <a id="property-panel"></a> `panel?` | `string` |
| <a id="property-type"></a> `type?` | `"Button"` \| `"Checkbox"` \| `"Search"` |

***

### Progress

The progress bar in the footer.

#### Methods

##### settle()

```ts
settle(message, delay?): void;
```

shows a last message, then hides the bar after `delay` ms

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `message` | `string` |
| `delay?` | `number` |

###### Returns

`void`

##### show()

```ts
show(message, ratio?): void;
```

ratio 0 to 1, or null while the end is not known

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `message` | `string` |
| `ratio?` | `number` \| `null` |

###### Returns

`void`

***

### RibbonConfig

The ribbon: its work modes, the one it opens on, and its groups.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-buttons-1"></a> `buttons` | [`RibbonGroup`](#ribbongroup)[] |
| <a id="property-defaultworkmode"></a> `defaultWorkMode` | `string` |
| <a id="property-workmodes"></a> `workModes` | [`WorkMode`](#workmode)[] |

***

### RibbonControl

A ribbon control does one of these:

- `operation: fitAll, args: [ … ]` runs an operation with these arguments
- `action: 'save'` runs a shell action
- `panel: 'settings'` shows or hides a panel

A Checkbox or a Search gives its value to `value()`, which returns the
arguments of the operation. A control with `pressed()` shows pressed when it
returns true. When the user clicks such a button, `value()` gets the opposite
of `pressed()`. A failure shows in the footer.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-action-1"></a> `action?` | `string` | - |
| <a id="property-args-1"></a> `args?` | `unknown` | the arguments of the operation (a list), or of the action |
| <a id="property-icon-3"></a> `icon?` | `string` | - |
| <a id="property-id-3"></a> `id` | `string` | - |
| <a id="property-name-1"></a> `name?` | `string` | - |
| <a id="property-operation-1"></a> `operation?` | [`Operation`](context.md#operation) | - |
| <a id="property-panel-1"></a> `panel?` | `string` | - |
| <a id="property-placeholder"></a> `placeholder?` | `string` | - |
| <a id="property-pressed"></a> `pressed?` | (`context`) => `boolean` | returns true when the control shows pressed |
| <a id="property-title-2"></a> `title?` | `string` | - |
| <a id="property-type-1"></a> `type` | `"Button"` \| `"Checkbox"` \| `"Search"` | - |
| <a id="property-value"></a> `value?` | (`value`) => `unknown`[] | makes the arguments of the operation (a list) from the value of the control |

***

### RibbonGroup

A group of controls in the ribbon; `name` is the label under it. It shows in
the work mode `workMode`, or in all work modes when `workMode` is not given.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-children"></a> `children` | [`RibbonControl`](#ribboncontrol)[] |
| <a id="property-id-4"></a> `id` | `string` |
| <a id="property-name-2"></a> `name` | `string` |
| <a id="property-type-2"></a> `type` | `"RibbonGroup"` |
| <a id="property-workmode"></a> `workMode?` | `string` |

***

### Shell

The GUI around a context, as createShell() made it. Pass it to the shell
functions; its fields are for reading.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-canvas"></a> `canvas` | `HTMLElement` | where the viewer draws: createEngine( shell.canvas ) |
| <a id="property-context-1"></a> `context` | [`Context`](context.md#context) \| `null` | the context showContext() shows, and where it saves |
| <a id="property-options"></a> `options` | [`ShellOptions`](#shelloptions) | - |
| <a id="property-plugins"></a> `plugins` | [`PluginDefinition`](#plugindefinition)\<`unknown`\>[] | - |
| <a id="property-progress"></a> `progress` | [`Progress`](#progress) | - |
| <a id="property-ribbon-1"></a> `ribbon` | [`RibbonConfig`](#ribbonconfig) | the ribbon with the plugins' groups |
| <a id="property-storage"></a> `storage` | [`Storage`](storage.md#storage) \| `null` | - |
| <a id="property-workspace"></a> `workspace` | `Workspace` | the page: its ribbon, docks, viewport and footer |

***

### ShellOptions

What createShell() takes: the ribbon, the sizes of the docks, and the
behaviour of the page. Each one has a default.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-confirmunload"></a> `confirmUnload?` | `boolean` | ask before leaving with unsaved changes; on by default |
| <a id="property-keeplive"></a> `keepLive?` | `boolean` | one model stays live, for viewing and editing: when no model is live, the first model with an .ifc opens its live file, and the Federation panel does not close the last one. Off by default. |
| <a id="property-keyboard"></a> `keyboard?` | `boolean` | Ctrl+Z / Y / S / O; on by default |
| <a id="property-layout"></a> `layout?` | `WorkspaceOptions` | the sizes of the docks, and the panel that a small screen shows first. The default shows the properties first. |
| <a id="property-logo"></a> `logo?` | `string` | the URL of an image for the footer |
| <a id="property-ribbon-2"></a> `ribbon?` | [`RibbonConfig`](#ribbonconfig) | the default is defaultRibbon |
| <a id="property-title-3"></a> `title?` | `string` | the page title; a • marks unsaved changes |

***

### ShowOptions

What showContext() takes besides the shell and the context.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-panels-1"></a> `panels?` | readonly [`PanelLoader`](#panelloader)[] | the panels besides the plugins'; BUILT_IN_PANELS by default |
| <a id="property-plugins-1"></a> `plugins?` | [`PluginDefinition`](#plugindefinition)\<`unknown`\>[] | - |
| <a id="property-storage-1"></a> `storage?` | [`Storage`](storage.md#storage) \| `null` | where Save writes and Open reads; with none, Save downloads a zip |

***

### WorkMode

A tab of the ribbon. When the user selects it, the ribbon shows the groups of
this work mode.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-id-5"></a> `id` | `string` |
| <a id="property-name-3"></a> `name` | `string` |

## Type Aliases

### Action

```ts
type Action = (args?) => unknown;
```

A command of the shell, by name in shell.actions: open, save, undo… runAction()
runs one.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `args?` | `Record`\<`string`, `unknown`\> |

#### Returns

`unknown`

***

### DropType

```ts
type DropType = [string, (text) => DropPayload | null];
```

A drop that is not a file: the drag data type, and a function that parses its
text.

***

### PanelLoader

```ts
type PanelLoader = () => Promise<{
  default: PanelDefinition;
}>;
```

Loads a panel module: `() => import( './panel.js' )`. A panel's code
loads only when the shell mounts it.

#### Returns

`Promise`\<\{
  `default`: [`PanelDefinition`](#paneldefinition);
\}\>
