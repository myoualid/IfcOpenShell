// This file was generated with the assistance of an AI coding tool.
//
// The family editor's look: big, round, friendly, light. Its own tokens, so
// it does not depend on the Bonsai Web theme.

export const CSS = `
.fe { --fe-bg: #eef4fb; --fe-panel: #ffffff; --fe-ink: #1f2a3c; --fe-soft: #6b7a90; --fe-line: #d9e3ef;
	--fe-accent: #2f7bff; --fe-accent-soft: #e3eeff; --fe-good: #2fae5b; --fe-warn: #f29b23; --fe-bad: #e5484d;
	--fe-radius: 16px; --fe-shadow: 0 6px 20px rgba(31, 42, 60, .10);
	position: absolute; inset: 0; display: grid; grid-template-columns: 250px 1fr 320px; grid-template-rows: 64px 1fr;
	background: var(--fe-bg); color: var(--fe-ink); font: 15px/1.35 "Nunito", "Segoe UI Rounded", "Segoe UI", system-ui, sans-serif; overflow: hidden; }
.fe * { box-sizing: border-box; }
.fe :where(button) { font: inherit; color: inherit; cursor: pointer; border: none; background: none; }
.fe button:disabled { opacity: .4; cursor: default; }
.fe-top { grid-column: 1 / -1; display: flex; align-items: center; gap: 10px; padding: 0 var(--studio-switch-room, 16px) 0 18px; background: var(--fe-panel); box-shadow: var(--fe-shadow); z-index: 2; }
.fe-logo { font-weight: 800; font-size: 20px; display: flex; align-items: center; gap: 8px; margin-right: auto; }
.fe-logo small { font-weight: 600; color: var(--fe-soft); font-size: 13px; }
.fe-pill { white-space: nowrap; display: inline-flex; align-items: center; gap: 6px; padding: 9px 14px; border-radius: 999px; background: var(--fe-accent-soft); color: var(--fe-accent); font-weight: 700; }
.fe-pill:hover:not(:disabled) { filter: brightness(.96); }
.fe-pill.solid { background: var(--fe-accent); color: #fff; }
.fe-pill.quiet { background: transparent; color: var(--fe-soft); }
.fe-shelf { padding: 14px; overflow: auto; display: flex; flex-direction: column; gap: 10px; }
.fe-shelf h3, .fe-side h3 { margin: 6px 4px 2px; font-size: 13px; letter-spacing: .06em; text-transform: uppercase; color: var(--fe-soft); }
.fe-card { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: var(--fe-radius); background: var(--fe-panel); box-shadow: var(--fe-shadow); text-align: left; border: 3px solid transparent !important; transition: transform .1s; }
.fe-card:hover { transform: translateY(-1px); }
.fe-card.on { border-color: var(--fe-accent) !important; }
.fe-card .emoji { font-size: 28px; width: 40px; text-align: center; }
.fe-card .name { font-weight: 700; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fe-card .sub { font-size: 12px; color: var(--fe-soft); }
.fe-new { padding: 14px; border-radius: var(--fe-radius); border: 3px dashed var(--fe-line) !important; color: var(--fe-accent); font-weight: 800; font-size: 16px; }
.fe-stage { position: relative; min-width: 0; min-height: 0; }
.fe-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; }
.fe-hint { position: absolute; top: 14px; left: 50%; transform: translateX(-50%); background: rgba(255,255,255,.92); padding: 8px 16px; border-radius: 999px; box-shadow: var(--fe-shadow); font-weight: 700; pointer-events: none; white-space: nowrap; }
.fe-hint.cut { background: var(--fe-warn); color: #fff; }
.fe-blocks { position: absolute; bottom: 18px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; padding: 8px; background: var(--fe-panel); border-radius: 999px; box-shadow: var(--fe-shadow); }
.fe-block { display: flex; flex-direction: column; align-items: center; width: 70px; padding: 6px 0; border-radius: 18px; font-size: 12px; font-weight: 700; }
.fe-block span { font-size: 28px; line-height: 1.1; }
.fe-block:hover { background: var(--fe-accent-soft); }
.fe-busy { position: absolute; top: 14px; right: 14px; padding: 6px 12px; border-radius: 999px; background: var(--fe-panel); box-shadow: var(--fe-shadow); font-weight: 700; color: var(--fe-soft); }
.fe-side { padding: 14px; overflow: auto; display: flex; flex-direction: column; gap: 12px; }
.fe-box { background: var(--fe-panel); border-radius: var(--fe-radius); box-shadow: var(--fe-shadow); padding: 12px; display: flex; flex-direction: column; gap: 10px; }
.fe-title { font: inherit; font-size: 22px; font-weight: 800; border: none; border-bottom: 2px dashed var(--fe-line); background: none; padding: 2px 0; width: 100%; color: inherit; }
.fe-title:focus { outline: none; border-bottom-color: var(--fe-accent); }
.fe-row { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.fe-paints { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; }
.fe-paint { aspect-ratio: 1; border-radius: 50%; border: 3px solid #fff !important; box-shadow: 0 0 0 1px var(--fe-line); }
.fe-paint:hover { transform: scale(1.12); }
.fe-paint.on { box-shadow: 0 0 0 3px var(--fe-accent); }
.fe-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.fe-grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.fe-btn { padding: 10px 6px; border-radius: 12px; background: var(--fe-accent-soft); color: var(--fe-ink); font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 6px; }
.fe-btn:hover:not(:disabled) { background: #d4e5ff; }
.fe-btn.bad { background: #ffe6e6; color: var(--fe-bad); }
.fe-btn.go { background: var(--fe-accent); color: #fff; }
.fe-btn.empty { visibility: hidden; }
.fe-slider { display: grid; grid-template-columns: 96px 1fr 54px; gap: 8px; align-items: center; font-weight: 700; }
.fe-slider input[type=range] { width: 100%; accent-color: var(--fe-accent); }
.fe-slider output { text-align: right; color: var(--fe-soft); font-size: 13px; font-variant-numeric: tabular-nums; }
.fe-toggle { display: flex; align-items: center; justify-content: space-between; font-weight: 700; }
.fe-toggle input { width: 22px; height: 22px; accent-color: var(--fe-accent); }
.fe-chip { padding: 7px 12px; border-radius: 999px; background: var(--fe-bg); font-weight: 700; font-size: 13px; }
.fe-chip:hover { background: var(--fe-accent-soft); }
.fe-chip.add { color: var(--fe-accent); }
.fe-parts { display: flex; flex-wrap: wrap; gap: 6px; }
.fe-part { width: 34px; height: 34px; border-radius: 10px; border: 3px solid transparent !important; font-weight: 800; font-size: 13px; color: #fff; text-shadow: 0 1px 2px rgba(0,0,0,.35); }
.fe-part.on { border-color: var(--fe-ink) !important; }
.fe-sandwich { display: flex; flex-direction: column; gap: 6px; }
.fe-layer { display: grid; grid-template-columns: 22px 1fr auto; gap: 8px; align-items: center; padding: 6px 8px; border-radius: 12px; background: var(--fe-bg); font-weight: 700; }
.fe-layer .sw { width: 22px; height: 22px; border-radius: 6px; }
.fe-layer.on { outline: 3px solid var(--fe-accent); }
.fe-mini { padding: 4px 9px; border-radius: 8px; background: var(--fe-panel); font-weight: 800; }
.fe-muted { color: var(--fe-soft); font-size: 13px; }
.fe-toast { position: absolute; bottom: 110px; left: 50%; transform: translateX(-50%); background: var(--fe-ink); color: #fff; padding: 10px 18px; border-radius: 999px; font-weight: 700; box-shadow: var(--fe-shadow); max-width: 80%; text-align: center; }
.fe-toast.bad { background: var(--fe-bad); }
.fe-modal { position: absolute; inset: 0; background: rgba(31,42,60,.35); display: flex; align-items: center; justify-content: center; z-index: 5; }
.fe-sheet { background: var(--fe-panel); border-radius: 24px; padding: 22px; width: min(720px, 92vw); max-height: 86vh; overflow: auto; box-shadow: var(--fe-shadow); display: flex; flex-direction: column; gap: 14px; }
.fe-sheet h2 { margin: 0; font-size: 24px; }
.fe-pick { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 10px; }
.fe-pick button { padding: 16px 8px; border-radius: 18px; background: var(--fe-bg); font-weight: 800; display: flex; flex-direction: column; align-items: center; gap: 6px; }
.fe-pick button span { font-size: 40px; }
.fe-pick button:hover { background: var(--fe-accent-soft); }
.fe-start { grid-column: 1 / -1; display: flex; align-items: center; justify-content: center; }
.fe-start .fe-sheet { text-align: center; }
@media (max-width: 1150px) { .fe-pill .lbl { display: none; } .fe-logo small { display: none; } }
@media (max-width: 900px) { .fe { grid-template-columns: 1fr; grid-template-rows: 64px 140px 1fr 320px; } .fe-shelf { flex-direction: row; overflow-x: auto; } .fe-card { min-width: 180px; } }
`;
