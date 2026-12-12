import { addUndo, attachUndo, clearUndo, createContext, redo, step, undo, undoHistory, update } from "@aeco-dev/bonsaiweb";
const context = createContext();
const detach = attachUndo(context, { limit: 100 });
const rename = (name) => update(context, (draft) => {
  draft.federation.name = name;
});
rename("A");
undo(context);
redo(context);
await step(context, "Rename twice", () => {
  rename("B");
  rename("C");
});
undo(context);
const { redos } = undoHistory(context);
let count = 0;
await step(context, "Count", () => {
  count += 1;
  addUndo(context, { undo: () => void (count -= 1), redo: () => void (count += 1) });
});
undo(context);
clearUndo(context);
detach();
import { check } from "../check.js";
check(context.federation.name === "A", "undo reverts the step as one");
check(redos.length === 1 && redos[0] === "Rename twice", "undoHistory gives the labels");
check(count === 0, "undo calls the undo of addUndo");
check(context.undo.undo === 0 && context.undo.redo === 0, "clearUndo removes the history");
