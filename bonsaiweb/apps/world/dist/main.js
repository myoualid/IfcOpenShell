// apps/world/src/main.ts
import * as lib from "@aeco-dev/bonsaiweb";
import { addTileset, createContext, createEngine, flyTo, getGeoView, setBackground, setGlobe, setOverlay, setPreferences, setShading, subscribe, tileInfo, tileProgress } from "@aeco-dev/bonsaiweb";
var query = new URLSearchParams(location.search);
var number = (key, fallback) => query.has(key) ? Number(query.get(key)) : fallback;
var tileset = query.get("tileset") ?? new URL("../../tests/fixtures/world/tileset.json", location.href).href;
var $ = (id) => document.getElementById(id);
var engine = await createEngine($("viewer"));
var context = createContext(engine);
setPreferences(context, { navPreset: "map" });
await setShading(context, {
  shading: { smoothNormals: true, ambient: 0.4, key: 0.72, fill: 0.2, sky: "#dfeaf5", ground: "#b9b2a6" },
  edges: { enabled: false },
  ambientOcclusion: { enabled: true, radius: 0, intensity: 1.15 },
  shadows: { enabled: true, strength: 0.6, softness: 2 }
});
await setBackground(context, { background: "#000000", fog: { enabled: false } });
setOverlay(context, { grid: false, originAxes: false });
await setGlobe(context, { sun: { azimuth: 235, elevation: 38 }, unselectable: ["land", "ocean", "ground"] });
await addTileset(context, tileset, { memoryMB: number("memory", 320) });
var first = { lat: number("lat", 34.02), lon: number("lon", -6.84), distance: number("distance", 24e3), tilt: 60, heading: 15 };
await flyTo(context, { ...first, distance: 16e6, tilt: 89.5, heading: 0 }, 0);
void flyTo(context, first);
var metres = (m) => m >= 1e5 ? `${Math.round(m / 1e3).toLocaleString("en")} km` : m >= 1e3 ? `${(m / 1e3).toFixed(1)} km` : `${Math.round(m)} m`;
setInterval(() => {
  const view = getGeoView(context);
  const eye = view.distance * Math.sin(view.tilt * Math.PI / 180) + view.height;
  $("height").textContent = metres(eye);
  $("place").textContent = `${view.lat.toFixed(4)}\xB0, ${view.lon.toFixed(4)}\xB0`;
  const { busy, ratio } = tileProgress(context);
  $("bar").style.opacity = busy ? "1" : "0";
  $("bar").style.width = `${busy ? Math.max(4, ratio * 100) : 100}%`;
}, 200);
var escape = (value) => String(value ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
subscribe(context, (data) => data.active, async (active) => {
  const card = $("card");
  const values = active ? await tileInfo(context, active.guid) : null;
  if (context.active !== active) return;
  card.hidden = !values;
  if (!values) return;
  const rows = Object.entries(values).filter(([key]) => !["name", "cls", "cat", "osm"].includes(key));
  card.innerHTML = `<h3>${escape(values.name ?? active.guid)}</h3><table>${rows.map(([key, value]) => `<tr><td>${escape(key)}</td><td>${escape(value)}</td></tr>`).join("")}</table>`;
});
window.bonsai = { engine, context, lib, ready: true };
