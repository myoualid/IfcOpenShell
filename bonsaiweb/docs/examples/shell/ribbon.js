import { createContext, createEngine, createShell, defaultRibbon, showContext } from "@aeco-dev/bonsaiweb";
const groups = /* @__PURE__ */ new Set(["RG_File", "RG_Views", "RG_Camera", "RG_Visibility"]);
const shell = await createShell(document.body, {
  title: "My viewer",
  ribbon: { ...defaultRibbon, buttons: defaultRibbon.buttons.filter((group) => groups.has(group.id)) }
});
const context = createContext(await createEngine(shell.canvas, { assets: "/bonsai/" }));
await showContext(shell, context);
import { check } from "../check.js";
check(document.title === "My viewer" || document.body.textContent?.includes("My viewer"), "the shell shows the title");
