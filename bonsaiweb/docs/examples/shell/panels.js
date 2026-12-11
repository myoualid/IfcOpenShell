import {
  BUILT_IN_PANELS,
  createContext,
  createEngine,
  createShell,
  destroyShell,
  panelVisible,
  requestPanel,
  runAction,
  setWorkMode,
  showContext,
  togglePanel
} from "@aeco-dev/bonsaiweb";
const shell = await createShell(document.body);
const context = createContext(await createEngine(shell.canvas, { assets: "/bonsai/" }));
await showContext(shell, context, { panels: BUILT_IN_PANELS });
setWorkMode(shell, "View");
togglePanel(shell, "settings");
togglePanel(shell, "properties", true);
console.log(panelVisible(shell, "settings"));
requestPanel(shell, "settings", { show: false });
await runAction(shell, "undo");
destroyShell(shell);
import { check } from "../check.js";
check(!document.body.contains(shell.canvas), "destroyShell removes the shell");
