import { bonsaiError, createContext, createEngine, defineOperation, ERROR_CODES, isBonsaiError, needsEngine, needsViewer, runOperation, update } from "@aeco-dev/bonsaiweb";
const renameFederation = defineOperation({
  id: "renameFederation",
  label: "Rename Federation",
  // the button text, and the name of the undo step
  undoable: true,
  available: needsEngine,
  // true, or the reason; needsViewer also needs the viewer
  run: (context2, name) => {
    if (!name) throw bonsaiError("INVALID_ARGUMENT", "give a name");
    update(context2, (draft) => {
      draft.federation.name = name;
    });
  }
});
const empty = createContext();
try {
  await runOperation(empty, renameFederation, "Site A");
} catch (error) {
  if (isBonsaiError(error)) console.log(error.code, error.message);
}
const context = createContext(await createEngine(null));
await runOperation(context, renameFederation, "Site A");
console.log(context.federation.name);
console.log(needsViewer(context));
console.log(ERROR_CODES);
import { check } from "../check.js";
check(context.federation.name === "Site A", "the operation runs with an engine");
const refused = await runOperation(empty, renameFederation, "Site A").then(() => null, (error) => error);
check(isBonsaiError(refused) && refused.code === "NOT_ALLOWED", "the operation is refused with no engine");
