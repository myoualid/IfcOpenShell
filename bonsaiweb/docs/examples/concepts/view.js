import {
  createContext,
  createEngine,
  download,
  fitAll,
  fitSelection,
  getCamera,
  loadModel,
  lookFrom,
  removeViewpoint,
  restoreViewpoint,
  saveViewpoint,
  selectByClass,
  setBackground,
  setCamera,
  setClipping,
  setHomeViewpoint,
  setOverlay,
  setPreferences,
  setShading,
  snapshot,
  SNAPSHOT_SIZES
} from "@aeco-dev/bonsaiweb";
const context = createContext(await createEngine(document.getElementById("viewer"), { assets: "/bonsai/" }));
await loadModel(context, "/model.ifc");
fitAll(context);
await selectByClass(context, "IfcDoor");
fitSelection(context);
lookFrom(context, "TOP");
const camera = getCamera(context);
setCamera(context, { distance: camera.distance * 2, ortho: true });
const view = saveViewpoint(context, "Plan");
setHomeViewpoint(context);
restoreViewpoint(context, view.id);
removeViewpoint(context, view.id);
setClipping(context, { enabled: true });
setClipping(context, { enabled: false, planes: [] });
await setShading(context, { mode: "technical" });
await setBackground(context, { background: "#202830" });
setOverlay(context, { grid: true, originAxes: true });
setPreferences(context, { navPreset: "revit", snapshot: { size: "hd" } });
console.log(Object.keys(SNAPSHOT_SIZES));
const image = await snapshot(context);
download(image, "view.png");
import { check } from "../check.js";
check(image.size > 0 && image.type === "image/png", "the snapshot is a PNG");
check(context.views.every((saved) => saved.id !== view.id), "the view is removed");
check(context.navPreset === "revit", "the preference is set");
