<!-- This file was generated with the assistance of an AI coding tool. -->

# BonsaiWeb

> **This is part of HorsePower, a community build of IfcOpenShell.** It is not an official release, and parts of it are experimental. v0.9.0 does not have this app, and there is no PR for it yet.
>
> [All parts, and all that is different](https://github.com/myoualid/IfcOpenShell/tree/faster-horsepower#horsepower).

Opens and edits building and infrastructure models in the browser. It is an app on top of `ifcopenshell` (with its `toolkit`) and the parts of `ui-kit`.

## Run it

The app uses the package in `../aeco-ifcopenshell/package`, so put that together first:

```sh
cd ../ifcopenshell-js && npm install && npm run build
cd ../aeco-ifcopenshell && node scripts/assemble.mjs
cd ../bonsaiweb && npm install
```

Put the package together again after a change in the toolkit, and restart `npm run dev`: Vite keeps the old files in memory.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app on your computer |
| `npm test` | Runs the tests, in Node and without a page |
| `npm run build` | Writes the app to `dist` |
| `npm run sync -- house.ifcfed` | Compares the models of a project with each other, without a page |

`src/ts/ifcopenshell-js` needs its generated `api` and `util` before its build: see `src/transpiler/README.md`.

## The folders

| Folder | What is in it |
| --- | --- |
| `src/core` | The app without a page: the project, a session for each model, undo, signals, and what a feature is |
| `src/features` | One folder per feature: its actions and its panel |
| `src/model` | Reads the model for the view |
| `src/tools` | What clicks in the view mean, such as a line or an outline |
| `src/files` | Opens and saves files and projects, and names the wasm files that the app uses |
| `src/ai` | The actions as tools for an AI |
| `src/page.ts` | The page: it gives plain data to the parts of `ui-kit`, and runs actions |

## A feature

A feature adds actions and a panel. A button, a key, a script and an AI all run the same action:

```ts
export const walls: Feature = {
	actions: [ {
		id: 'add-wall',
		about: 'Adds a straight wall on the active storey. Gives its id.',
		input: { from: point( 'Where it starts' ), to: point( 'Where it ends' ) },
		run: ( { session }, { from, to } ) => session.edit( 'Add a wall', ( file ) => { /* one step of undo */ } ),
	} ],
};
```

With a `label` an action gets a button, with a `key` a key, and with an `about` an AI may use it. Add the feature to the list in `src/features.ts`.

## Use it from a script

In the console of the page:

```js
const { app } = bonsaiweb;
const wall = app.run( 'add-wall', { from: [ 0, 0 ], to: [ 5, 0 ] } );
app.run( 'add-door', { wall, offset: 1 } );
app.run( 'undo' );
```

`bonsaiweb.tools( 'what the person asked' )` gives the same actions as tools for an AI. All that one request changes is one step of undo.

## Projects of several models

*Open a project* takes a folder. The `.ifcfed` file in it is the one of Bonsai Viewer, so both apps open the same project, and each keeps what the other wrote. A folder with IFC files only becomes a new project. *Save* writes the models that changed and the `.ifcfed` file into the folder. Chrome and Edge can do that; in Firefox and Safari the files go to your downloads.

You work on one model at a time, the active one, and each model has its own undo.

## Links between models

A relation in IFC cannot reach into another file. So when a cost item or a task in one model takes an element of another model, its file gets a stand-in for that element: the same GlobalId, class, name, place and quantities, and no shape. The stand-ins of one model belong to an `IfcDocumentReference` of an `IfcDocumentInformation` with the scope `LINKED_MODEL`, which is how Bonsai links a file.

The panel *Links to other models* compares the stand-ins with the models as they are now, and brings the quantities, costs and tasks up to date. With the property set `EPset_LinkRule` a cost item or a task also takes in new elements: `Query` says which ones (such as `IfcWall, material=Concrete`), `Property` which quantity counts, and `Model` from which link, when it is only one.

The same from the command line, for one project or as a check in CI:

```sh
npm run sync -- house.ifcfed                      # says what changed, and ends with 1 when a file is behind
npm run sync -- house.ifcfed --write              # updates the files
npm run sync -- house.ifcfed --measure            # calculates the quantities of the linked models first
npm run sync -- house.ifcfed --since last-month   # also finds new shapes and properties, against older files
```

## Licence

GPL-3.0-or-later.
