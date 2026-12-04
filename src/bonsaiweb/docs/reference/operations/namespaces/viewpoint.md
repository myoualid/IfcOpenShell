# viewpoint

The operations on the named views of the project.

## Variables

### remove

```ts
readonly remove: Operation<{
  id: string;
}, void>;
```

Forgets a named view.

***

### restore

```ts
readonly restore: Operation<{
  id: string;
}, void>;
```

Moves the camera to a named view, or to the home view with `home`.

***

### save

```ts
readonly save: Operation<
  | {
  name?: string;
}
| undefined, View>;
```

Remembers the camera as a named view in the project.

***

### setHome

```ts
readonly setHome: Operation<void, void>;
```

Makes the camera the home view of the project, the one it opens with.
