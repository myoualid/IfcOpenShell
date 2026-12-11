import { createContext, createEngine, loadModel } from "@aeco-dev/bonsaiweb";
const engine = await createEngine(document.getElementById("viewer"), { assets: "/bonsai/", kernels: ["opencascade"] });
await loadModel(createContext(engine), "/model.ifc");
import { whenSettled } from "@aeco-dev/bonsaiweb";
import { check } from "../check.js";
await whenSettled(engine);
check(engine.alive, "the model opens with OpenCASCADE");
