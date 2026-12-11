import { createContext, createEngine, loadModel, pickFile } from "@aeco-dev/bonsaiweb";
const context = createContext(await createEngine(document.getElementById("viewer"), { assets: "/bonsai/" }));
const open = document.createElement("button");
open.textContent = "Open";
open.onclick = async () => {
  const file = await pickFile(".ifc,.ifcview,.ifcfed,.zip");
  if (file) await loadModel(context, file);
};
document.body.append(open);
import { fetchFile } from "@aeco-dev/bonsaiweb";
import { check } from "../check.js";
await loadModel(context, await fetchFile("/model.ifc"));
check(context.models.length === 1, "a File opens");
