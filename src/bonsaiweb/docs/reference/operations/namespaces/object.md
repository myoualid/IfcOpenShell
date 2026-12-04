# object

The operations on the elements of the models. Without ids, one acts on the selection.

## Variables

### clearStyle

```ts
readonly clearStyle: Operation<void, void>;
```

Removes every colour set with `setColor`.

***

### hideAll

```ts
readonly hideAll: Operation<void, void>;
```

Hides every object.

***

### isolate

```ts
readonly isolate: Operation<
  | {
  ids?: Ids;
}
| undefined, void>;
```

Hides everything except these objects.

***

### reveal

```ts
readonly reveal: Operation<{
  guid: string;
}, void>;
```

Shows, selects and frames the element with this GlobalId.

***

### select

```ts
readonly select: Operation<{
  ids: Ids;
  mode?: SelectMode;
}, void>;
```

Changes the selection: set replaces it (an empty list clears it), add adds, remove takes out.

***

### selectAll

```ts
readonly selectAll: Operation<
  | {
  on?: boolean;
}
| undefined, void>;
```

Selects every object, or with `on: false` clears the selection.

***

### selectByClass

```ts
readonly selectByClass: Operation<{
  ifcClass: string;
}, {
  class: string;
  matched: number;
  selected: number;
}>;
```

Selects every element of one IFC class, such as IfcWindow, in the live files.

***

### setActive

```ts
readonly setActive: Operation<{
  pick: Pick;
}, void>;
```

Makes an object the active one, as a click does: panels such as Properties follow it. The selection does not change.

***

### setColor

```ts
readonly setColor: Operation<{
  color: string;
  ids?: Ids;
}, void>;
```

Paints objects with one colour, and remembers it in the project.

***

### setHidden

```ts
readonly setHidden: Operation<{
  hidden?: boolean;
  ids?: Ids;
}, void>;
```

Hides or shows objects, and remembers it in the project.

***

### showAll

```ts
readonly showAll: Operation<void, void>;
```

Makes every object visible again. Models hidden in the project stay hidden.
