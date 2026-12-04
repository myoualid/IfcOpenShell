<!-- This file was generated with the assistance of an AI coding tool. -->

# `shell`

The GUI around a project: the layout, the ribbon, the panels and the plugins.

```js
import { … } from '@aeco-dev/bonsaiweb/shell';
```

Written by `npm run docs` from the code. Do not edit it by hand: change the comment or the code and run it again.

## Functions

| Function | |
| --- | --- |
| [`BUILT_IN_PANELS`](#builtinpanels) |  |
| [`collectDrop`](#collectdrop) | What a drop carries, or null. |
| [`confirmDiscard`](#confirmdiscard) | Asks before a change that would drop unsaved work. |
| [`createShell`](#createshell) | Draws the layout in `container`. |
| [`definePanel`](#definepanel) |  |
| [`definePlugin`](#defineplugin) |  |
| [`destroyShell`](#destroyshell) | Removes the shell from the page. |
| [`panelVisible`](#panelvisible) |  |
| [`pluginCurrent`](#plugincurrent) | The working state of a plugin, or `initial` when it has none. |
| [`pluginSaved`](#pluginsaved) | The saved data of a plugin; its initial data when none was saved by this version. |
| [`reportFailure`](#reportfailure) |  |
| [`requestPanel`](#requestpanel) | Shows a panel ({ show: false } hides it) and hands it the data. |
| [`runAction`](#runaction) | Runs an action. |
| [`runFromUi`](#runfromui) | Runs an operation for the GUI: resolves with its result, or with undefined once a failure is reported. |
| [`saveOperation`](#saveoperation) |  |
| [`setPluginCurrent`](#setplugincurrent) |  |
| [`setPluginSaved`](#setpluginsaved) |  |
| [`setWorkMode`](#setworkmode) |  |
| [`showProject`](#showproject) | Shows a project in the shell: the ribbon runs its operations, the panels follow it, a drop opens into it. |
| [`togglePanel`](#togglepanel) | true shows, false hides, nothing flips. |

### `BUILT_IN_PANELS`

```ts
BUILT_IN_PANELS: readonly PanelDefinition[]
```

### `collectDrop`

```ts
collectDrop(transfer: DataTransfer | null, types?: readonly DropType[]): Promise<DropPayload | null>
```

What a drop carries, or null.

### `confirmDiscard`

```ts
confirmDiscard(project: Project): boolean
```

Asks before a change that would drop unsaved work.

### `createShell`

```ts
createShell(container: HTMLElement, options: ShellOptions): Shell
```

Draws the layout in `container`. The viewer goes in shell.canvas.

### `definePanel`

```ts
definePanel(definition: PanelDefinition): PanelDefinition
```

### `definePlugin`

```ts
definePlugin<S = unknown>(definition: PluginDefinition<S>): PluginDefinition<S>
```

### `destroyShell`

```ts
destroyShell(shell: Shell): void
```

Removes the shell from the page. The project and the engine stay.

### `panelVisible`

```ts
panelVisible(shell: Shell, id: string): boolean
```

### `pluginCurrent`

```ts
pluginCurrent<C>(project: Project, plugin: PluginDefinition<unknown>, initial: C): C
```

The working state of a plugin, or `initial` when it has none.

### `pluginSaved`

```ts
pluginSaved<S>(project: Project, plugin: PluginDefinition<S>): S
```

The saved data of a plugin; its initial data when none was saved by this version.

### `reportFailure`

```ts
reportFailure(project: Project, source: string, error: unknown): void
```

### `requestPanel`

```ts
requestPanel(shell: Shell, id: string, data?: Record<string, unknown>): boolean
```

Shows a panel ({ show: false } hides it) and hands it the data.

### `runAction`

```ts
runAction(shell: Shell, name: string, args?: Record<string, unknown> | undefined): Promise<unknown>
```

Runs an action. A failure is reported, not thrown; an unknown name rejects.

### `runFromUi`

```ts
runFromUi(project: Project, id: string, args?: Record<string, unknown>): Promise<unknown>
```

Runs an operation for the GUI: resolves with its result, or with undefined once a failure is reported.

### `saveOperation`

```ts
saveOperation(storage: Storage | null): Operation<Record<string, never>, { filename: string; warnings: string[]; } | null>
```

### `setPluginCurrent`

```ts
setPluginCurrent<C>(project: Project, plugin: PluginDefinition<unknown>, data: C): void
```

### `setPluginSaved`

```ts
setPluginSaved<S>(project: Project, plugin: PluginDefinition<S>, data: S): void
```

### `setWorkMode`

```ts
setWorkMode(shell: Shell, id: string): void
```

### `showProject`

```ts
showProject(shell: Shell, project: Project, { plugins, storage, panels }?: ShowOptions): Promise<void>
```

Shows a project in the shell: the ribbon runs its operations, the panels follow it, a drop opens into it. Resolves once the plugins' panels are up.

### `togglePanel`

```ts
togglePanel(shell: Shell, id: string, show?: boolean | undefined): boolean
```

true shows, false hides, nothing flips. Returns false when there is no such panel.

## Types

`Action`, `DialogSpec`, `DropPayload`, `DropType`, `MountedPanel`, `PanelContext`, `PanelDefinition`, `PanelEntry`, `PanelHost`, `PanelSpec`, `PluginDefinition`, `PluginRibbon`, `PluginRibbonButton`, `Progress`, `RibbonConfig`, `RibbonControl`, `RibbonGroup`, `Shell`, `ShellOptions`, `ShowOptions`, `UiConfig`, `WorkMode`, `WorldNode`
