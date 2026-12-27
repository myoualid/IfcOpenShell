<!-- This file was generated with the assistance of an AI coding tool. -->

# ui-kit

> **This is part of HorsePower, a community build of IfcOpenShell.** It is not an official release, and parts of it are experimental. v0.9.0 does not have these components, and there is no PR for them yet.
>
> [All parts, and all that is different](https://github.com/myoualid/IfcOpenShell/tree/faster-horsepower#horsepower).

Web components for apps that show a building model. They know nothing about IFC: they take plain data and send events.

| Element | What it is | Give it | It sends |
| --- | --- | --- | --- |
| `ui-bar` | A bar of buttons | `items` | `ui-action` |
| `ui-fields` | Names with values to edit | `fields` | `ui-change` |
| `ui-table` | A table, also with bars in time | `data` | `ui-row`, `ui-change` |
| `ui-tree` | A list with branches | `items` | `ui-select` |
| `ui-view` | The 3D view | `draw( ids, shapes )`, `selection` | `ui-select`, `ui-point`, `ui-view` |

```ts
import 'ui-kit';
import 'ui-kit/style.css';

const bar = document.createElement( 'ui-bar' );
bar.items = [ { id: 'save', label: 'Save', icon: 'save' } ];
bar.addEventListener( 'ui-action', ( { detail } ) => console.log( detail ) );
```

The types of all data and events are in `src/index.ts`.

## Licence

LGPL-3.0-or-later.
