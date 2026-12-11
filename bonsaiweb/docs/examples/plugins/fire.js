import { bonsaiError, defineOperation, definePanel, definePlugin, editPset, findEntity, pluginData, setPluginData } from "@aeco-dev/bonsaiweb";
function activeWall(context) {
  const guid = context.active?.guid;
  const found = guid ? findEntity(context, guid) : null;
  return found?.entity.isA("IfcWall") ? found.entity : null;
}
const setFireRating = defineOperation({
  id: "setFireRating",
  label: "Set Fire Rating",
  // the button text, and the name of the undo step
  undoable: true,
  // one undo step, with the IFC edit in it
  available: (context) => activeWall(context) ? true : "select a wall",
  run: async (context) => {
    const wall = activeWall(context);
    if (!wall) throw bonsaiError("NOT_ALLOWED", "select a wall");
    await editPset(wall, "Pset_WallCommon", { FireRating: pluginData(context, fire).rating });
  }
});
const setRating = defineOperation({
  id: "setRating",
  label: "Set Rating",
  undoable: true,
  run: (context, rating) => setPluginData(context, fire, { rating })
});
const firePanel = definePanel({
  id: "fire",
  spec: { position: "right", label: "Fire", icon: "local_fire_department" },
  mount({ run, watch }) {
    const label = document.createElement("p");
    const write = document.createElement("button");
    write.textContent = "Write to the wall";
    write.onclick = () => void run(setFireRating);
    const change = document.createElement("button");
    change.textContent = "Use EI30";
    change.onclick = () => void run(setRating, "EI30");
    watch((context) => pluginData(context, fire).rating, (rating) => {
      label.textContent = `Rating: ${rating}`;
    }, { immediate: true });
    const root = document.createElement("div");
    root.append(label, write, change);
    return { root };
  }
});
const fire = definePlugin({
  id: "fire",
  name: "Fire",
  data: { version: 1, initial: { rating: "REI60" } },
  panels: [async () => ({ default: firePanel })],
  ribbon: { tab: "Review", group: "Fire", buttons: [{ panel: "fire", icon: "local_fire_department", label: "Fire" }] }
});
export {
  fire,
  setFireRating,
  setRating
};
