# preferences

The preferences of the page, which the project does not save.

## Variables

### set

```ts
readonly set: Operation<Preferences, {
  navPreset: string | null;
  snapshot: {
     size: string;
     transparent: boolean;
  };
}>;
```

Changes the preferences. Only the keys given change.
