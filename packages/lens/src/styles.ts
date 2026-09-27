export const styles = /* css */ `
:host { all: initial; }
* { box-sizing: border-box; }
.root {
  --bg: #111113; --bg-2: #1b1b1f; --line: #2c2c33; --text: #ececf1; --muted: #8b8b98;
  --accent: #8e61e3; --ok: #3ecf8e; --warn: #f5a524; --bad: #f04438;
  font: 12px/1.45 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  color: var(--text);
}
canvas { position: fixed; inset: 0; pointer-events: none; z-index: 2147483600; }
.toolbar {
  position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%);
  display: flex; align-items: center; gap: 4px; padding: 4px;
  background: var(--bg); border: 1px solid var(--line); border-radius: 10px;
  box-shadow: 0 8px 30px rgb(0 0 0 / .35); z-index: 2147483601; user-select: none;
}
.toolbar .brand { padding: 0 8px 0 6px; font-weight: 600; letter-spacing: .02em; }
.toolbar .brand b { color: var(--accent); }
button {
  all: unset; cursor: pointer; height: 28px; padding: 0 10px; border-radius: 7px;
  color: var(--muted); font: inherit; display: inline-flex; align-items: center; gap: 6px;
}
button:hover { background: var(--bg-2); color: var(--text); }
button[aria-pressed="true"] { background: var(--accent); color: #fff; }
button kbd { font: 10px ui-monospace, monospace; opacity: .7; }
.sep { width: 1px; height: 18px; background: var(--line); margin: 0 2px; }
.counter { font: 11px ui-monospace, monospace; color: var(--muted); padding: 0 8px; min-width: 88px; text-align: right; }

.panel {
  position: fixed; top: 16px; right: 16px; width: 320px; max-height: calc(100vh - 88px);
  overflow: auto; background: var(--bg); border: 1px solid var(--line); border-radius: 12px;
  box-shadow: 0 12px 40px rgb(0 0 0 / .4); z-index: 2147483601;
}
.panel[hidden] { display: none; }
.panel header { display: flex; align-items: start; gap: 8px; padding: 12px 12px 10px; border-bottom: 1px solid var(--line); }
.panel header .title { flex: 1; min-width: 0; }
.panel h2 { all: unset; display: block; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.panel .chain { color: var(--muted); font-size: 11px; overflow-wrap: anywhere; }
.panel header button { height: 24px; padding: 0 7px; }
.panel section { padding: 10px 12px; border-bottom: 1px solid var(--line); }
.panel section:last-child { border-bottom: 0; }
.panel h3 { all: unset; display: block; font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: .08em; color: var(--muted); margin-bottom: 6px; }
.grid { display: grid; grid-template-columns: auto 1fr; gap: 3px 12px; font: 11px/1.5 ui-monospace, monospace; }
.grid dt { color: var(--muted); }
.grid dd { margin: 0; text-align: right; overflow-wrap: anywhere; }
.big { display: flex; gap: 16px; margin-bottom: 6px; }
.big div { display: flex; flex-direction: column; }
.big strong { font-size: 18px; font-variant-numeric: tabular-nums; }
.big span { color: var(--muted); font-size: 10px; }
.reason { font: 11px ui-monospace, monospace; color: var(--warn); }
.top { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.top li { display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; font-size: 11px; }
.top li small { grid-column: 1 / -1; color: var(--muted); font: 10px ui-monospace, monospace; }
.top li b { font-variant-numeric: tabular-nums; }
.hint { color: var(--muted); font-size: 11px; }
.tip { margin-top: 8px; padding: 6px 8px; border-radius: 6px; background: rgb(245 165 36 / .12); color: var(--warn); font-size: 11px; }
.row { display: flex; gap: 6px; flex-wrap: wrap; }
.row button { background: var(--bg-2); color: var(--text); height: 26px; }
.good { color: var(--ok); } .mid { color: var(--warn); } .bad { color: var(--bad); }

.hud {
  position: fixed; pointer-events: none; z-index: 2147483602; padding: 4px 8px; border-radius: 6px;
  background: var(--bg); border: 1px solid var(--line); font: 11px ui-monospace, monospace; white-space: nowrap;
}
.hud[hidden] { display: none; }
.toast {
  position: fixed; left: 50%; bottom: 64px; transform: translateX(-50%); z-index: 2147483602;
  padding: 6px 12px; border-radius: 8px; background: var(--bg); border: 1px solid var(--line);
  opacity: 0; transition: opacity .2s; pointer-events: none;
}
.toast.show { opacity: 1; }
`;
