// This file was generated with the assistance of an AI coding tool.

import type { BarItem, UiBar } from './parts/bar.js';
import type { Field, UiFields } from './parts/fields.js';
import type { TableData, UiTable } from './parts/table.js';
import type { Item, UiTree } from './parts/tree.js';
import type { Point2 } from './view/point-at.js';
import type { UiView } from './view/view.js';
import './parts/bar.js';
import './parts/fields.js';
import './parts/table.js';
import './parts/tree.js';
import './view/view.js';

export { bendGlass } from './parts/glass.js';
export type { BarItem, UiBar } from './parts/bar.js';
export type { Field, UiFields } from './parts/fields.js';
export type { Column, Row, TableData, UiTable } from './parts/table.js';
export type { Item, UiTree } from './parts/tree.js';
export type { Point2 } from './view/point-at.js';
export type { Eye, Shape } from './view/viewer.js';
export type { UiView, ViewState } from './view/view.js';

/** What goes into the parts of a panel, as plain data. */
export interface UiParts {
	'ui-bar': { items: readonly BarItem[] };
	'ui-fields': { fields: readonly Field[] };
	'ui-table': { data: TableData };
	'ui-tree': { items: readonly Item[] };
}

/** What the parts send. Each one bubbles, so one listener on the page is enough. */
export interface UiEvents {
	/** A button of a bar. */
	'ui-action': { id: string };
	/** A new value of a field, or of a cell: then `id` is the row and `column` the column. */
	'ui-change': { id: Field[ 'id' ], value: string | number | boolean, column?: string };
	/** A click or a move on the plane that the view picks on, and the thing that a click hits. */
	'ui-point': { type: 'move' | 'click', at: Point2, on: { id: string, at: Point2 } | null };
	/** A click on a row of a table. */
	'ui-row': { id: string };
	/** What a click in the view or in a tree selects. */
	'ui-select': { ids: string[] };
	/** The view has another style, cut or way to move now. */
	'ui-view': null;
}

type Events = { [ Name in keyof UiEvents ]: CustomEvent<UiEvents[ Name ]> };
declare global {

	interface HTMLElementEventMap extends Events {}
	interface DocumentEventMap extends Events {}
	interface HTMLElementTagNameMap { 'ui-bar': UiBar; 'ui-fields': UiFields; 'ui-table': UiTable; 'ui-tree': UiTree; 'ui-view': UiView }

}
