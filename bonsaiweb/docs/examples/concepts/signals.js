import { createContext, createEngine, loadModel, on } from "@aeco-dev/bonsaiweb";
const context = createContext(await createEngine(document.getElementById("viewer"), { assets: "/bonsai/" }));
const drawn = [];
const stop = on(context, "modelLoaded", ({ modelId }) => drawn.push(modelId));
await loadModel(context, "/model.ifc");
console.log(drawn);
stop();
import { check } from "../check.js";
check(drawn.length === 1 && drawn[0] === context.models[0].id, "the signal gives the id of the model");
