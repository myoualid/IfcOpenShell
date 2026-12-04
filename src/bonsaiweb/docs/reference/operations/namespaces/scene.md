# scene

The operations on the settings that the project saves: background, unit, false origin.

## Variables

### setBackground

```ts
readonly setBackground: Operation<Background, {
  background: string | null;
  fog: Record<string, unknown> | null;
}>;
```

Sets the background and the fog; the fog changes only the keys given.

***

### setGeoreference

```ts
readonly setGeoreference: Operation<Partial<FalseOrigin>, void>;
```

Moves the false origin that large coordinates are drawn relative to.

***

### setUnits

```ts
readonly setUnits: Operation<Partial<Unit>, void>;
```

Sets the length unit of the federation.
