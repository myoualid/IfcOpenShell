import { createContext, createEngine, loadModel, opfsViewCache } from "@aeco-dev/bonsaiweb";
const engine = await createEngine(document.getElementById("viewer"), { assets: "/bonsai/", viewCache: opfsViewCache() });
await loadModel(createContext(engine), "/model.ifc");
import { check } from "../check.js";
check(engine.viewCache, "the engine keeps the geometry");
