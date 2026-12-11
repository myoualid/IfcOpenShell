import { attachUndo, createContext, createEngine, createShell, fileSystemStorage, showContext } from "@aeco-dev/bonsaiweb";
const shell = await createShell(document.body);
const engine = await createEngine(shell.canvas, { assets: "/bonsai/" });
const context = createContext(engine);
attachUndo(context);
await showContext(shell, context, { storage: fileSystemStorage() });
import { check } from "../check.js";
check(shell.canvas.querySelector("canvas"), "the viewer is in the shell");
