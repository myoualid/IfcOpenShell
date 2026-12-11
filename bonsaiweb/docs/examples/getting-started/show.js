import { createContext, createEngine, loadModel } from "@aeco-dev/bonsaiweb";
const engine = await createEngine(document.getElementById("viewer"), { assets: "/bonsai/" });
const context = createContext(engine);
await loadModel(context, "/model.ifc");
import { check } from "../check.js";
check(context.models.length === 1, "one model is open");
check(document.querySelector("#viewer canvas"), "the viewer draws in a canvas");
