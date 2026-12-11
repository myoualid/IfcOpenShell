<!-- This file was generated with the assistance of an AI coding tool. -->

# File formats

## The files of a context

A save writes these files. A zip holds them with the same paths.

```text
Site.ifcfed               the federation: the models, their groups and placement
Site.bonsaiweb.json       the settings of the page: views, colours, selection, sections, plugin data
ARC.ifc                   a model
ARC.ifcview               its geometry
structure/STR.ifc         a second model, in a folder
structure/STR.ifcview
```

| File | Who reads it |
| --- | --- |
| `.ifcfed` | Bonsai Web and the desktop BonsaiViewer. It is the same format in the two apps |
| `.bonsaiweb.json` | Bonsai Web only. BonsaiViewer does not read it |
| `.ifc` | Any IFC tool. After an edit, the save writes the live file |
| `.ifcview` | Bonsai Web and BonsaiViewer. It is the geometry that the viewer draws. Without it, the worker makes it again from the `.ifc` |

## The `.ifcfed` file

UTF-8 JSON. The schema is `ifcfed/1`.

```json
{
	"schema": "ifcfed/1",
	"name": "Site",
	"created": "2026-10-20T10:00:00Z",
	"modified": "2026-10-20T10:00:00Z",
	"config": { "unit": { "name": "METRE", "prefix": "" } },
	"federated_false_origin": { "xyz": [ 394221, 5812004, 12 ], "rz_deg": 0 },
	"groups": [ { "id": "g1", "display_name": "Architecture", "groups": [] } ],
	"models": [
		{
			"id": "m1",
			"display_name": "ARC.ifc",
			"source": { "connector": "local", "path": "ARC.ifc" },
			"group_id": "g1",
			"model_transformation": { "a_frame": "ModelGlobal", "a": [ 0, 0, 0 ], "b": [ 10, 0, 0 ], "rxyz_deg": [ 0, 0, 90 ], "pivot": [ 0, 0, 0 ] }
		}
	],
	"home_view": { "target": [ 0, 0, 0 ], "distance": 50, "yaw": 45, "pitch": 30 }
}
```

| Field | Meaning |
| --- | --- |
| `config.unit` | The length unit of the federation. The default is the metre |
| `federated_false_origin` | The point that the scene uses as its origin, and the grid north (`rz_deg`). It keeps survey coordinates exact |
| `models[].id` | The `modelId` in Bonsai Web. It does not change between saves |
| `models[].source.path` | The path of the model file, relative to the `.ifcfed`. It uses `/`. It has no leading `/` and no `..` |
| `models[].model_transformation` | Turn the model about `pivot` (degrees, X then Y then Z), then move it so that point `a` goes to point `b`. A save does not write it when it is no change |
| `models[].visible` | `false` when the model is hidden. A save writes it only then |
| `groups` | A tree of groups. A hidden group hides its models |
| `home_view` | The camera that the open applies. `null` when there is none |

## Rules of the open

- `loadModel` opens a `.zip` with an `.ifcfed` as a context: it replaces the models and the settings.
- A `.zip` with no `.ifcfed` adds one model: its `.ifc` and its `.ifcview`.
- An `.ifcfed` alone opens the context. Each model that is not there gives a warning, and stays in the list.
- When a zip has one top folder (`Site/Site.ifcfed`), the open removes that folder from the paths.
- A model with an `.ifcview` draws from it. A model with only an `.ifc` goes to the worker first.
- A model whose `source.connector` is not `"local"` stays in the file, and does not draw.

## A shared link

The apps open a file from the `src` parameter of the page address:

```text
https://<app>/?src=<encoded address of the file>
```

Encode the address with `encodeURIComponent`. An address that is not encoded stops at its first `&`.

For a file on Dropbox:

1. Save the context as a zip.
2. Share the zip file in Dropbox as **anyone with the link**. Do not share a folder: the app cannot read a folder link.
3. Put the encoded link in `src`.

The app changes the host of the link to `dl.dropboxusercontent.com` and sets `dl=1`. That host gives the file to a page from another site. Dropbox does not document this host, so it can change. When the link fails, download the zip and drop it on the viewer.

Anyone with the link can download the zip.
