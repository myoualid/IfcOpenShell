# project

The operations on the project as a whole.

## Variables

### clear

```ts
readonly clear: Operation<void, void>;
```

Removes every model and starts an empty, untitled project. Forgets the undo history.

***

### open

```ts
readonly open: Operation<{
  entries: FileEntry[];
  label?: string;
}, Opened>;
```

Opens a project (.ifcfed) from the files of a dropped folder or an archive. Replaces what is there.
