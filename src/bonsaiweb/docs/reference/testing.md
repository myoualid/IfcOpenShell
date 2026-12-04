# testing

For the tests of a page or an add-on: a project drawn by a fake viewer,
in Node, with no WebGPU and no wasm.

```ts
import { createTestProject } from '@aeco-dev/bonsaiweb/testing';

const { project } = await createTestProject( [ 'g1', 'g2' ] );
await setHidden( project, [ 'g1' ] );
project.saved.objects;              // g1 is hidden
```

Import it from `@aeco-dev/bonsaiweb/testing`.

## Functions

### addTestModel()

```ts
function addTestModel(
   project, 
   name, 
   guids, 
   file?
): Promise<string>;
```

Adds a model to a test project: its elements have these GlobalIds, and
`file` is its live IFC file when a test needs one. Returns its model id.

#### Parameters

| Parameter | Type | Default value |
| ------ | ------ | ------ |
| `project` | [`Project`](project.md#project) | `undefined` |
| `name` | `string` | `undefined` |
| `guids` | `string`[] | `undefined` |
| `file?` | `File` \| `null` | `null` |

#### Returns

`Promise`\<`string`\>

***

### createTestProject()

```ts
function createTestProject(guids?): Promise<{
  engine: Engine;
  modelId: string;
  project: Project;
}>;
```

A project on a fake viewer, with one model, `house.ifcview`, whose
elements have these GlobalIds. The functions that need the viewer work
on it: select, hide, colour, the camera.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `guids?` | `string`[] |

#### Returns

`Promise`\<\{
  `engine`: [`Engine`](engine.md#engine);
  `modelId`: `string`;
  `project`: [`Project`](project.md#project);
\}\>
