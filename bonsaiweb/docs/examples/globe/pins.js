import { addTileset, createContext, createEngine, flyTo, geodeticAt, on, projectGeodetic, setPins, setTileColors, tileInfo } from "@aeco-dev/bonsaiweb";
const context = createContext(await createEngine(document.getElementById("viewer"), { assets: "/bonsai/" }));
await addTileset(context, "/tiles/tileset.json");
await flyTo(context, { lat: 34.02, lon: -6.84, distance: 3e3, tilt: 60 }, 0);
const places = { rabat: { lat: 34.02, lon: -6.84 }, casablanca: { lat: 33.57, lon: -7.59 } };
await setPins(context, [
  { id: "rabat", ...places.rabat, label: "Rabat", priority: 2 },
  { id: "casablanca", ...places.casablanca, label: "Casablanca", maxHeight: 2e6 }
  // hidden above 2,000 km
]);
on(context, "pinClicked", ({ id }) => void flyTo(context, { ...places[id], distance: 9e3, tilt: 55 }));
const rabat = projectGeodetic(context, 34.02, -6.84);
const under = await geodeticAt(context, rabat.x, rabat.y);
await setTileColors(context, { "building.height": "#ff3030" });
const values = await tileInfo(context, "building.height:site/12/1970/1635");
import { check } from "../check.js";
check(rabat.visible, "Rabat is on the canvas");
check(under === null || Math.abs(under.lat - 34.02) < 0.01, "the place under Rabat is Rabat");
check(context.geo?.pins.length === 2, "two pins");
check(values === null || values.name === "Block 12/1970/1635", "the sidecar values, once the tile is loaded");
