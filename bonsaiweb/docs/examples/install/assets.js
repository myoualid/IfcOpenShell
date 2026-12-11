import { createEngine } from "@aeco-dev/bonsaiweb";
const engine = await createEngine(document.getElementById("viewer"), { assets: "/bonsai/" });
import { check } from "../check.js";
check(engine.viewer, "the engine has a viewer");
