import { createContext, isDirty, markSaved, same, subscribe, update } from "@aeco-dev/bonsaiweb";
const context = createContext();
const names = [];
const stop = subscribe(context, (data) => data.federation.name, (name) => names.push(name));
update(context, (draft) => {
  draft.federation.name = "Site A";
});
console.log(names);
console.log(isDirty(context));
markSaved(context);
console.log(isDirty(context));
console.log(same(["a", "b"], ["a", "b"]));
stop();
import { check } from "../check.js";
check(same(names, ["Site A"]), "subscribe sees the change");
check(!isDirty(context), "markSaved makes the context clean");
