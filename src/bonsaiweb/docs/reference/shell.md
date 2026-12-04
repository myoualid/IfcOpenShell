# shell

The shell: the GUI around a project, and what a plugin defines.

```ts
const shell = await createShell( document.body, { ui, ribbon } );
const engine = await createEngine( shell.canvas );
const project = createProject( engine );
attachUndo( project );
await showProject( shell, project, { plugins: [ counts ] } );
```

Import it from `@aeco-dev/bonsaiweb`. The gui code loads in the first
createShell(), each panel when it mounts.

## Interfaces

### DialogSpec

A panel in a floating dialog. The ribbon button `ribbonButton` shows
whether it is open.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-icon"></a> `icon` | `string` |
| <a id="property-maxheight"></a> `maxHeight?` | `string` |
| <a id="property-ribbonbutton"></a> `ribbonButton?` | `string` |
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
| <a id="property-entries"></a> `entries?` | [`FileEntry`](project.md#fileentry)[] |
| <a id="property-file"></a> `file?` | `File` |
| <a id="property-files"></a> `files?` | `File`[] |
| <a id="property-label"></a> `label?` | `string` |

***

### MountedPanel

What mount() returns. With no root, the panel draws itself (over the
viewport, in the footer).

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-root"></a> `root?` | `Control` \| `null` |

#### Methods

##### destroy()?

```ts
destroy?(): void;
```

the panel is removed; what it made outside its root goes

###### Returns

`void`

##### request()?

```ts
request?(data): void;
```

shell.panels request( id, data ) hands it data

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

the dialog opened

###### Returns

`void`

***

### PanelContext

What a panel's mount() gets. watch() and onCleanup() end with the panel.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-project"></a> `project` | [`Project`](project.md#project) |
| <a id="property-shell"></a> `shell` | [`Shell`](#shell) |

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
run<A, R>(operation, ...args): Promise<R | undefined>;
```

calls fn with the project; a failure is reported and resolves undefined

###### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-a"></a> `A` |
| <a id="type-parameter-r"></a> `R` |

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `operation` | [`Operation`](operations.md#operation)\<`A`, `R`\> |
| ...`args` | [`RunArgs`](operations.md#runargs)\<`A`\> |

###### Returns

`Promise`\<`R` \| `undefined`\>

##### watch()

```ts
watch<T>(
   selector, 
   fn, 
   options?
): void;
```

subscribe() for the life of the panel: calls fn when what selector picks changes

###### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-t"></a> `T` |

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `selector` | (`project`) => `T` |
| `fn` | (`next`, `previous`) => `void` |
| `options?` | [`SubscribeOptions`](project.md#subscribeoptions)\<`T`\> |

###### Returns

`void`

***

### PanelDefinition

A panel: its id, where it shows, and mount(), which draws it. definePanel()
checks one.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-dialog"></a> `dialog?` | [`DialogSpec`](#dialogspec) |
| <a id="property-id"></a> `id` | `string` |
| <a id="property-spec"></a> `spec?` | [`PanelSpec`](#panelspec) |

#### Methods

##### mount()

```ts
mount(context): void | MountedPanel;
```

draws the panel; watch() and onCleanup() of the context end with it

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | [`PanelContext`](#panelcontext) |

###### Returns

`void` \| [`MountedPanel`](#mountedpanel)

***

### PanelSpec

Where a docked panel goes.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-autoshow"></a> `autoShow?` | `boolean` | false: mounted hidden, shown from the Panels dialog |
| <a id="property-group"></a> `group?` | `string` | - |
| <a id="property-icon-1"></a> `icon` | `string` | - |
| <a id="property-label-1"></a> `label` | `string` | - |
| <a id="property-position"></a> `position` | `LayoutPosition` | - |
| <a id="property-title-1"></a> `title?` | `string` | - |

***

### PluginDefinition

A plugin: what it saves, its panels, its ribbon buttons, the drops it takes,
and setup(). definePlugin() checks one; showProject() mounts it.

#### Type Parameters

| Type Parameter | Default type |
| ------ | ------ |
| <a id="type-parameter-s"></a> `S` | `unknown` |

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-drop"></a> `drop?` | `object` | the drops it takes |
| `drop.types?` | [`DropType`](#droptype)[] | the drag types it reads besides files |
| `drop.handle?` | (`payload`, `project`) => `boolean` | takes a drop; true when it did, so the shell does not open it |
| <a id="property-id-1"></a> `id` | `string` | - |
| <a id="property-name"></a> `name?` | `string` | - |
| <a id="property-panels"></a> `panels?` | [`PanelLoader`](#panelloader)[] | - |
| <a id="property-ribbon"></a> `ribbon?` | [`PluginRibbon`](#pluginribbon) | - |
| <a id="property-saved"></a> `saved?` | `object` | what the plugin keeps in the project file: saved.plugins[ id ] |
| `saved.initial` | `S` | - |
| `saved.version` | `number` | - |

#### Methods

##### setup()?

```ts
setup?(context): void | (() => void);
```

once its panels are up; returns what undoes it

###### Parameters

| Parameter | Type |
| ------ | ------ |
| `context` | \{ `project`: [`Project`](project.md#project); `shell`: [`Shell`](#shell); \} |
| `context.project` | [`Project`](project.md#project) |
| `context.shell` | [`Shell`](#shell) |

###### Returns

`void` \| (() => `void`)

***

### PluginRibbon

`{ tab, group, buttons }` is one group; `{ tab, tabName, groups }` is
several, and a group may go to another work mode.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-buttons"></a> `buttons?` | [`PluginRibbonButton`](#pluginribbonbutton)[] |
| <a id="property-group-1"></a> `group?` | `string` |
| <a id="property-groups"></a> `groups?` | `object`[] |
| <a id="property-tab"></a> `tab` | `string` |
| <a id="property-tabname"></a> `tabName?` | `string` |

***

### PluginRibbonButton

A button a plugin adds to the ribbon. It runs `operation` with `args`,
shows or hides `panel`, or runs the shell's `action`.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-action"></a> `action?` | `string` |
| <a id="property-args"></a> `args?` | `unknown` |
| <a id="property-icon-2"></a> `icon?` | `string` |
| <a id="property-id-2"></a> `id?` | `string` |
| <a id="property-label-2"></a> `label?` | `string` |
| <a id="property-operation"></a> `operation?` | [`Operation`](operations.md#operation)\<`unknown`, `unknown`\> |
| <a id="property-panel"></a> `panel?` | `string` |
| <a id="property-type"></a> `type?` | `"Button"` \| `"Checkbox"` \| `"Search"` \| `"Dropdown"` |

***

### Progress

The progress bar in the footer.

#### Methods

##### settle()

```ts
settle(message, delay?): void;
```

a last message, then the bar hides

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

A ribbon control does one thing:

- `operation: view.fitAll, args: { … }` runs an operation
- `pointer: 'measure.length'` sets what a click does, or goes back to select
- `action: 'save'` runs a shell action
- `panel: 'settings'` shows or hides a panel

A Checkbox, Dropdown or Search gives its value to `value`, which returns
the arguments of the operation. A button with `state` shows that viewer
flag and gives `value` its opposite. A failure goes to the footer.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-action-1"></a> `action?` | `string` | - |
| <a id="property-args-1"></a> `args?` | `unknown` | the arguments of the operation or of the action |
| <a id="property-icon-3"></a> `icon?` | `string` | - |
| <a id="property-id-3"></a> `id` | `string` | - |
| <a id="property-name-1"></a> `name?` | `string` | - |
| <a id="property-operation-1"></a> `operation?` | [`Operation`](operations.md#operation)\<`unknown`, `unknown`\> | - |
| <a id="property-panel-1"></a> `panel?` | `string` | - |
| <a id="property-placeholder"></a> `placeholder?` | `string` | - |
| <a id="property-pointer"></a> `pointer?` | `string` | - |
| <a id="property-state"></a> `state?` | `string` | - |
| <a id="property-title-2"></a> `title?` | `string` | - |
| <a id="property-type-1"></a> `type` | `"Button"` \| `"Checkbox"` \| `"Search"` \| `"Dropdown"` | - |
| <a id="property-value"></a> `value?` | (`value`) => `unknown` | the arguments of the operation from the value of the control |
| <a id="property-workmode"></a> `workMode?` | `string` | - |

***

### RibbonGroup

A category of the ribbon; `name` is the label under it.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-children"></a> `children` | [`RibbonControl`](#ribboncontrol)[] |
| <a id="property-id-4"></a> `id` | `string` |
| <a id="property-name-2"></a> `name` | `string` |
| <a id="property-type-2"></a> `type` | `"RibbonGroup"` |
| <a id="property-workmode-1"></a> `workMode?` | `string` |

***

### Shell

The GUI around a project, as createShell() made it. Pass it to the shell
functions; its fields are for reading.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-canvas"></a> `canvas` | `HTMLElement` | where the viewer draws: createEngine( shell.canvas ) |
| <a id="property-footer"></a> `footer` | `HTMLElement` | - |
| <a id="property-layout"></a> `layout` | `Layout` | - |
| <a id="property-options"></a> `options` | [`ShellOptions`](#shelloptions) | - |
| <a id="property-plugins"></a> `plugins` | [`PluginDefinition`](#plugindefinition)\<`unknown`\>[] | - |
| <a id="property-progress"></a> `progress` | [`Progress`](#progress) | - |
| <a id="property-project-1"></a> `project` | [`Project`](project.md#project) \| `null` | the project showProject() shows, and where it saves |
| <a id="property-ribbon-1"></a> `ribbon` | [`RibbonConfig`](#ribbonconfig) | the ribbon with the plugins' groups |
| <a id="property-storage"></a> `storage` | [`Storage`](storage.md#storage) \| `null` | - |
| <a id="property-workmode-2"></a> `workMode` | `string` | - |
| <a id="property-world"></a> `world` | `World` | - |

***

### ShellOptions

What createShell() takes: the layout, the ribbon, and the behaviour of the
page.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-confirmunload"></a> `confirmUnload?` | `boolean` | ask before leaving with unsaved changes; on by default |
| <a id="property-keyboard"></a> `keyboard?` | `boolean` | Ctrl+Z / Y / S / O; on by default |
| <a id="property-ribbon-2"></a> `ribbon` | [`RibbonConfig`](#ribbonconfig) | - |
| <a id="property-title-3"></a> `title?` | `string` | the page title; a • marks unsaved changes |
| <a id="property-ui"></a> `ui` | [`UiConfig`](#uiconfig) | - |

***

### ShowOptions

What showProject() takes besides the shell and the project.

#### Properties

| Property | Type | Description |
| ------ | ------ | ------ |
| <a id="property-panels-1"></a> `panels?` | readonly [`PanelLoader`](#panelloader)[] | the panels besides the plugins'; BUILT_IN_PANELS by default |
| <a id="property-plugins-1"></a> `plugins?` | [`PluginDefinition`](#plugindefinition)\<`unknown`\>[] | - |
| <a id="property-storage-1"></a> `storage?` | [`Storage`](storage.md#storage) \| `null` | where Save writes and Open reads; with none, Save downloads a zip |

***

### UiConfig

The page layout: the World of regions and the layout options of
@aeco-dev/layout.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-layout-1"></a> `layout` | `LayoutOptions` |
| <a id="property-worldcomponent"></a> `WorldComponent` | [`WorldNode`](#worldnode) |

***

### WorkMode

A tab of the ribbon: its groups show when it is the work mode.

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-id-5"></a> `id` | `string` |
| <a id="property-name-3"></a> `name` | `string` |

***

### WorldNode

A node of the layout's World: the regions, the ribbon bar, the footer.

#### Indexable

```ts
[key: string]: unknown
```

#### Properties

| Property | Type |
| ------ | ------ |
| <a id="property-children-1"></a> `children?` | ([`RibbonGroup`](#ribbongroup) \| [`WorldNode`](#worldnode))[] |
| <a id="property-id-6"></a> `id` | `string` |
| <a id="property-name-4"></a> `name?` | `string` |
| <a id="property-type-3"></a> `type?` | `string` |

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

A drop that carries something other than files: [ drag type, parse( text ) ].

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

## Variables

### BUILT\_IN\_PANELS

```ts
const BUILT_IN_PANELS: readonly PanelLoader[];
```

The panels of the shell, in the order they mount: project, settings,
survey, spatial tree, properties, viewer tools, shading. Give
showProject() a list of your own to leave some out.

## Functions

### createShell()

```ts
function createShell(container, options): Promise<Shell>;
```

Draws the layout, the ribbon and the progress bar in `container`, before
the viewer loads, so the page shows at once. The viewer goes in
shell.canvas: `createEngine( shell.canvas )`.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `container` | `HTMLElement` |
| `options` | [`ShellOptions`](#shelloptions) |

#### Returns

`Promise`\<[`Shell`](#shell)\>

***

### definePanel()

```ts
function definePanel(definition): PanelDefinition;
```

Checks a panel and freezes it. A panel module exports one as default.

```ts
export default definePanel( {
	id: 'counts',
	spec: { position: 'right', label: 'Counts', icon: 'tag' },
	mount( { project, watch } ) { … },
} );
```

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `definition` | [`PanelDefinition`](#paneldefinition) |

#### Returns

[`PanelDefinition`](#paneldefinition)

***

### definePlugin()

```ts
function definePlugin<S>(definition): PluginDefinition<S>;
```

Checks a plugin and freezes it. Its id is lowercase-with-dashes.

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

***

### destroyShell()

```ts
function destroyShell(shell): void;
```

Removes the shell from the page. The project and the engine stay.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `shell` | [`Shell`](#shell) |

#### Returns

`void`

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

***

### pluginCurrent()

```ts
function pluginCurrent<C>(
   project, 
   plugin, 
   initial
): C;
```

The working state of a plugin, or `initial` when it has none.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-c"></a> `C` |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `plugin` | [`PluginDefinition`](#plugindefinition) |
| `initial` | `C` |

#### Returns

`C`

***

### pluginSaved()

```ts
function pluginSaved<S>(project, plugin): S;
```

The saved data of a plugin; its initial data when none was saved by this version.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-s-2"></a> `S` |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `plugin` | [`PluginDefinition`](#plugindefinition)\<`S`\> |

#### Returns

`S`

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

***

### runAction()

```ts
function runAction(
   shell, 
   name, 
   args?
): Promise<unknown>;
```

Runs an action. A failure is reported, not thrown; an unknown name rejects.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `shell` | [`Shell`](#shell) |
| `name` | `string` |
| `args?` | `Record`\<`string`, `unknown`\> |

#### Returns

`Promise`\<`unknown`\>

***

### setPluginCurrent()

```ts
function setPluginCurrent<C>(
   project, 
   plugin, 
   data
): void;
```

Sets the working state of a plugin: it is never saved.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-c-1"></a> `C` |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `plugin` | [`PluginDefinition`](#plugindefinition) |
| `data` | `C` |

#### Returns

`void`

***

### setPluginSaved()

```ts
function setPluginSaved<S>(
   project, 
   plugin, 
   data
): void;
```

Sets the saved data of a plugin: it goes in the project file. One revision.

#### Type Parameters

| Type Parameter |
| ------ |
| <a id="type-parameter-s-3"></a> `S` |

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `project` | [`Project`](project.md#project) |
| `plugin` | [`PluginDefinition`](#plugindefinition)\<`S`\> |
| `data` | `S` |

#### Returns

`void`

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

***

### showProject()

```ts
function showProject(
   shell, 
   project, 
   options?
): Promise<void>;
```

Shows a project in the shell: the ribbon changes it, the panels follow
it, a drop opens into it. Resolves once the panels and the plugins' panels
are up.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `shell` | [`Shell`](#shell) |
| `project` | [`Project`](project.md#project) |
| `options?` | [`ShowOptions`](#showoptions) |

#### Returns

`Promise`\<`void`\>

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
