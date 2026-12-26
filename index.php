<?php require_once __DIR__ . '/config.php'; ?>
<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Мнемосхема ПРРЭС</title>
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="css/panels.css">
<style>
:root {
  --bg:#0b1220; --panel:#121c2a; --panel-2:#182535; --line:#24374a;
  --text:#dbe7f1; --muted:#8aa0b3; --accent:#38bdf8;
  --danger:#ef4444; --ok:#22c55e; --warn:#f59e0b;
  --energ:#22c55e; --dead:#4b5563; --ground:#a16207;
  --switch-default-on:#f59e0b; --switch-default-off:#ef4444;
}
body.light-theme {
  --bg:#f0f4f8; --panel:#ffffff; --panel-2:#f5f7fa; --line:#d1d5db;
  --text:#1f2937; --muted:#6b7280; --accent:#0284c7;
  --danger:#dc2626; --ok:#16a34a; --warn:#d97706;
  --dead:#9ca3af; --ground:#92400e;
}
body.light-theme #canvas-wrap { background: radial-gradient(circle at 1px 1px,#d1d5db 1px,transparent 0) 0 0 / 24px 24px, var(--bg); }
body.light-theme #canvas.snap-on { background: radial-gradient(circle at 1px 1px,#d1d5db 1px,transparent 0) 0 0 / 24px 24px, radial-gradient(circle at 12px 12px,#e5e7eb 1px,transparent 0) 0 0 / 24px 24px, linear-gradient(#f0f4f8,#f0f4f8); }
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: system-ui,-apple-system,"Segoe UI",Roboto,sans-serif; background:var(--bg); color:var(--text); height:100vh; overflow:hidden; display:flex; flex-direction:column; }
header { background:var(--panel); border-bottom:1px solid var(--line); padding:10px 16px; display:flex; align-items:center; gap:10px; flex-wrap:wrap; position:relative; z-index:10; }
header h1 { font-size:15px; font-weight:600; margin-right:auto; display:flex; align-items:center; gap:8px; }
header h1 span { color:var(--accent); }
.btn { background:var(--panel-2); color:var(--text); border:1px solid var(--line); padding:7px 12px; border-radius:8px; font-size:13px; cursor:pointer; transition:.15s; white-space:nowrap; }
.btn:hover { background:#24354a; border-color:#3a5a78; }
body.light-theme .btn:hover { background:#e5e7eb; }
.btn.primary { background:var(--accent); color:#04212f; border-color:transparent; font-weight:600; }
.btn.danger { border-color:#5a2a2a; color:#ff9a9a; }
.btn.danger:hover { background:#3a1c1c; }
.btn.small { padding:4px 8px; font-size:12px; }
.btn:disabled, .btn.disabled { opacity:.45; cursor:not-allowed; pointer-events:none; }
.btn.icon { padding:7px 10px; font-size:15px; line-height:1; }
.btn.toggle.on { background:var(--accent); color:#04212f; border-color:transparent; font-weight:600; }

.room-bar-tabs {
  display: flex;
  gap: 2px;
  flex-wrap: wrap;
  align-items: flex-end;
  flex: 1;
  max-width: 50vw;
  overflow-x: hidden;  /* ✅ Скрываем горизонтальный скролл */
  margin-top: 2px;
}
.room-tab {
  position: relative;
  background: var(--panel-2);
  border: 1px solid var(--line);
  border-bottom: none;
  color: var(--text);
  padding: 6px 14px 8px 14px;
  font-size: 12px;
  cursor: pointer;
  transition: all .2s;
  white-space: nowrap;
  border-top-left-radius: 8px;
  clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 0 100%);
  margin-right: -1px;
  margin-bottom: -1px;
}
.room-tab:hover {
  background: var(--panel);
  border-color: var(--accent);
}
.room-tab.active {
  background: var(--panel);
  border-color: var(--accent);
  z-index: 2;
}
.room-tab.active::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: #fff;
  box-shadow: 0 0 8px #fff, 0 0 12px rgba(255,255,255,0.6);
  animation: tabGlow 2s ease-in-out infinite;
}
@keyframes tabGlow { 0%, 100% { opacity: 0.7; } 50% { opacity: 1; } }
.room-bar-actions { display: flex; gap: 4px; margin-left: 8px; }

.role-bar { display:flex; align-items:center; gap:6px; }
.role-bar select { background:#0e1720; border:1px solid var(--line); color:var(--text); padding:6px 8px; border-radius:8px; font-size:12.5px; outline:none; }
body.light-theme .role-bar select { background:#f9fafb; color:var(--text); }
.role-bar .role-dot { width:8px; height:8px; border-radius:50%; background:var(--ok); }
.role-bar.viewer .role-dot { background:var(--warn); }
.save-status { font-size:12px; color:var(--muted); display:flex; align-items:center; gap:6px; min-width:120px; }
.save-status .dot { width:8px; height:8px; border-radius:50%; background:var(--ok); }
.save-status.saving .dot { background:var(--warn); animation:pulse 1s infinite; }
.save-status.error .dot { background:var(--danger); }
@keyframes pulse { 0%,100% { opacity:1 } 50% { opacity:.35 } }
.stats-bar { display:flex; gap:8px; font-size:11.5px; color:var(--muted); margin-left:8px; flex-wrap:wrap; }
.stats-bar .stat { background:#0e1720; border:1px solid var(--line); padding:4px 8px; border-radius:6px; }
body.light-theme .stats-bar .stat { background:#f9fafb; }
.stats-bar .stat b { color:var(--text); }

.clock-widget {
  position: absolute;
  top: 8px;
  left: 220px;
  background: rgba(11, 18, 32, 0.85);
  border: 1px solid var(--line);
  border-radius: 8px;
  padding: 6px 14px;
  cursor: move;
  user-select: none;
  z-index: 50;
  text-align: center;
  backdrop-filter: blur(4px);
}
.clock-time { font-size: 28px; font-weight: 700; color: #fbbf24; font-family: ui-monospace, monospace; line-height: 1; letter-spacing: 2px; }
.clock-date { font-size: 36px; color: #ff6305; margin-top: 2px; font-family: system-ui, sans-serif; }
.clock-widget:hover { border-color: var(--accent); }
.clock-widget.dragging { opacity: 0.7; }

main { flex:1; display:flex; min-height:0; position:relative; }
#canvas-wrap { flex:1; position:relative; overflow:hidden; background: radial-gradient(circle at 1px 1px,#1a2838 1px,transparent 0) 0 0 / 24px 24px, var(--bg); }
#canvas-wrap.panning { cursor: grabbing !important; }
#canvas { position:relative; width:3200px; height:2000px; transform-origin:0 0; }
#canvas.snap-on { background: radial-gradient(circle at 1px 1px,#1a2838 1px,transparent 0) 0 0 / 24px 24px, radial-gradient(circle at 12px 12px,#1e2d40 1px,transparent 0) 0 0 / 24px 24px, linear-gradient(#0b1220,#0b1220); }
svg#wires { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; overflow:visible; }
svg#wires path { fill:none; }
#selection-rect { position:absolute; border:1px dashed var(--accent); background:rgba(56,189,248,0.1); pointer-events:none; z-index:50; display:none; }

.canvas-border { position: absolute; top: 0; left: 0; width: 3200px; height: 2000px; pointer-events: none; z-index: 1; border: 2px dashed #6b7280; opacity: 0.5; transition: opacity .2s; }
.canvas-border.hidden { display: none; }
.canvas-border-label { position: absolute; top: -24px; left: 4px; background: var(--panel); color: var(--muted); font-size: 10px; padding: 2px 8px; border-radius: 4px; border: 1px solid var(--line); pointer-events: none; white-space: nowrap; font-family: ui-monospace, monospace; }

.right-column { display:flex; flex-direction:column; background:var(--panel); flex-shrink:0; transition:width .3s ease, opacity .3s ease; position:relative; z-index:20; width: 260px; }
.right-column.collapsed { width:0; overflow:hidden; opacity:0; }
.right-column.auto-hidden { width:0; overflow:hidden; opacity:0; }
#info-panel { width:260px; background:var(--panel); border-left:1px solid var(--line); overflow-y:auto; flex:1; display:flex; flex-direction:column; }
#info-panel .ip-head { padding:10px 12px; border-bottom:1px solid var(--line); font-size:12px; font-weight:600; color:var(--warn); display:flex; align-items:center; gap:6px; }
#info-panel .ip-body { flex:1; overflow-y:auto; padding:8px 10px; }

.info-panel-toggle { position: absolute; top: 50%; transform: translateY(-50%); width: 24px; height: 60px; background: var(--panel); border: 1px solid var(--line); border-right: none; border-radius: 8px 0 0 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; color: var(--muted); font-size: 18px; z-index: 30; transition: right .3s ease, background .15s, color .15s; }
.info-panel-toggle:hover { background: var(--panel-2); color: var(--accent); }
.info-panel-toggle.panel-open { right: 260px; }
.info-panel-toggle.panel-closed { right: 0; }

.ip-section { margin-bottom:14px; }
.ip-section-title { font-size:10.5px; text-transform:uppercase; letter-spacing:.6px; color:var(--muted); margin-bottom:6px; padding-bottom:4px; border-bottom:1px dashed var(--line); display:flex; align-items:center; }
.ip-item { background:#0e1720; border:1px solid var(--line); border-radius:6px; padding:6px 8px; margin-bottom:4px; font-size:11.5px; }
body.light-theme .ip-item { background:#f9fafb; }
.ip-item .ip-name { color:var(--text); font-weight:600; margin-bottom:2px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ip-item .ip-meta { color:var(--muted); font-size:10.5px; }
.ip-item.danger { border-color:#5a2a2a; }
.ip-item.danger .ip-name { color:#ff9a9a; }
.ip-item.warn { border-color:#5a4a1a; }
.ip-item.warn .ip-name { color:#fbbf24; }
.ip-item.work { border-color:#92400e; }
body.light-theme .ip-item.work { background:#fef3c7; }
.ip-item.work .ip-name { color:#f59e0b; }
.ip-empty { color:var(--muted); font-size:11.5px; font-style:italic; padding:4px 0; }
.ip-counter { display:inline-flex; align-items:center; justify-content:center; background:var(--danger); color:#fff; font-size:10px; font-weight:700; padding:1px 6px; border-radius:10px; margin-left:6px; min-width:18px; }

#minimap { position:absolute; bottom:16px; right:16px; width:220px; height:140px; background:rgba(11,18,32,0.9); border:1px solid var(--line); border-radius:8px; box-shadow:0 4px 16px rgba(0,0,0,.5); z-index:15; overflow:hidden; }
body.light-theme #minimap { background:rgba(240,244,248,0.9); }
#minimap canvas { width:100%; height:100%; display:block; cursor:pointer; }
#minimap .viewport-rect { position:absolute; border:2px solid var(--accent); background:rgba(56,189,248,0.15); cursor:grab; transition:background .15s; }
#minimap .viewport-rect:hover { background:rgba(56,189,248,0.25); }
#minimap .viewport-rect.dragging { cursor:grabbing; background:rgba(56,189,248,0.35); }
#minimap .mm-label { position:absolute; top:4px; left:6px; font-size:10px; color:var(--muted); text-transform:uppercase; letter-spacing:.5px; pointer-events:none; }
.minimap-close { position: absolute; top: 4px; right: 4px; width: 22px; height: 22px; background: rgba(11, 18, 32, 0.8); border: 1px solid var(--line); border-radius: 4px; color: var(--muted); font-size: 12px; cursor: pointer; display: flex; align-items: center; justify-content: center; z-index: 16; transition: all .15s; padding: 0; line-height: 1; }
body.light-theme .minimap-close { background: rgba(240, 244, 248, 0.9); }
.minimap-close:hover { background: var(--danger); color: #fff; border-color: var(--danger); }
.minimap-restore-btn { position: absolute; bottom: 16px; right: 16px; width: 48px; height: 48px; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; cursor: pointer; display: none; align-items: center; justify-content: center; font-size: 22px; z-index: 15; transition: all .2s ease; box-shadow: 0 2px 8px rgba(0,0,0,.3); padding: 0; color: var(--text); }
.minimap-restore-btn:hover { background: var(--panel-2); transform: scale(1.08); border-color: var(--accent); }
.minimap-restore-btn.visible { display: flex; }
#minimap.hidden { display: none; }

.zoom-controls { position: absolute; top: 76px; left: 16px; display: flex; flex-direction: column; gap: 4px; z-index: 30; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 6px; box-shadow: 0 2px 8px rgba(0,0,0,.3); }
.zoom-btn { width: 36px; height: 36px; background: var(--panel-2); border: 1px solid var(--line); border-radius: 6px; cursor: pointer; font-size: 16px; color: var(--text); transition: .15s; display: flex; align-items: center; justify-content: center; padding: 0; }
.zoom-btn:hover { background: var(--accent); color: #04212f; border-color: var(--accent); }
.zoom-btn:active { transform: scale(0.95); }
.zoom-label { font-size: 10px; color: var(--muted); text-align: center; padding: 2px 0; font-weight: 600; border-top: 1px solid var(--line); margin-top: 2px; padding-top: 4px; }

.palette { display:flex; flex-direction:column; gap:8px; margin-bottom:18px; }
.pal-item { display:flex; align-items:center; gap:10px; background:var(--panel-2); border:1px solid var(--line); border-radius:10px; padding:9px 10px; cursor:grab; font-size:13px; transition:.15s; user-select:none; }
.pal-item:hover { border-color:var(--accent); background:#203040; }
body.light-theme .pal-item:hover { background:#e5e7eb; }
.pal-item.disabled { opacity:.4; cursor:not-allowed; pointer-events:none; }
.pal-item .ico { font-size:18px; width:22px; text-align:center; }

.busbar { position:absolute; min-width:60px; height:62px; background:var(--panel-2); border:2px solid var(--accent); border-radius:6px; box-shadow:0 6px 18px rgba(0,0,0,.4); cursor:move; user-select:none; }
.busbar.selected, .busbar.multi-selected { box-shadow:0 0 0 3px rgba(56,189,248,.35); }
.busbar.dead { border-color:var(--dead); }
.busbar.dead .bus-line { background:var(--dead); }
.busbar.unpowered { border-color:var(--danger); animation:alarmPulse 1s infinite; }
.busbar.unpowered .bus-line { background:var(--danger); }
.busbar .bus-name { position:absolute; top:4px; left:8px; right:8px; color:var(--muted); font-weight:600; text-align:center; }
.busbar .bus-line { display:none; }
.busbar .bus-ports { position:absolute; left:0; right:0; bottom:-18px; display:flex; justify-content:space-around; align-items:flex-start; padding:0 6px; }
.busbar .bus-dot { width:13px; height:13px; border-radius:50%; background:#2c3f52; border:2px solid #4a6b8a; cursor:crosshair; flex-shrink:0; }
.busbar .bus-dot:hover { background:var(--accent); transform:scale(1.3); }
.busbar .bus-dot.connected { background:var(--ok); border-color:#86efac; }
.busbar .bus-dot.pending { background:var(--warn); border-color:#fcd34d; transform:scale(1.3); }
.busbar .resize-handle.e { top:0; right:-4px; width:8px; height:100%; cursor:ew-resize; }
.busbar .resize-handle.s { position:absolute; bottom:-4px; left:0; right:0; height:8px; cursor:ns-resize; background:transparent; }
.busbar .resize-handle.s:hover { background:var(--accent); opacity:0.3; }
.busbar .main-switch-badge { position:absolute; top:-10px; left:-10px; width:22px; height:22px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:12px; border:2px solid var(--warn); background:var(--panel-2); z-index:7; cursor:pointer; }
.busbar .main-switch-badge.open { border-color:var(--danger); background:#3a1c1c; }
.busbar .main-switch-badge:hover { background:var(--warn); color:#000; }

.tp, .ktp, .stp { position:absolute; width:130px; min-height:70px; background:var(--panel-2); border:1.5px solid #35506b; border-radius:10px; box-shadow:0 4px 12px rgba(0,0,0,.35); cursor:move; user-select:none; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:8px 6px; }
.tp.selected, .ktp.selected, .stp.selected, .tp.multi-selected, .ktp.multi-selected, .stp.multi-selected { border-color:var(--accent); box-shadow:0 0 0 3px rgba(56,189,248,.25); }
.tp.dead, .ktp.dead, .stp.dead { border-color:var(--dead); opacity:.85; }
.tp.unpowered, .ktp.unpowered, .stp.unpowered { border-color:var(--danger); animation:alarmPulse 1s infinite; }
.tp .tp-name, .ktp .tp-name, .stp .tp-name { text-align:center; font-weight:700; color:var(--text); line-height:1.2; padding:0 4px; cursor:text; word-break:break-word; }
.tp .tp-name-input, .ktp .tp-name-input, .stp .tp-name-input { background:transparent; border:1px solid transparent; color:var(--text); text-align:center; font:inherit; font-weight:700; width:100%; outline:none; padding:0 2px; border-radius:4px; }
.tp .tp-name-input:focus, .ktp .tp-name-input:focus, .stp .tp-name-input:focus { background:#0e1720; border-color:var(--accent); }
.tp .tp-dot, .ktp .tp-dot, .stp .tp-dot { position:absolute; width:12px; height:12px; border-radius:50%; background:#2c3f52; border:2px solid #4a6b8a; cursor:crosshair; z-index:5; }
.tp .tp-dot:hover, .ktp .tp-dot:hover, .stp .tp-dot:hover { background:var(--accent); transform:scale(1.3); }
.tp .tp-dot.connected, .ktp .tp-dot.connected, .stp .tp-dot.connected { background:var(--ok); border-color:#86efac; }
.tp .tp-dot.pending, .ktp .tp-dot.pending, .stp .tp-dot.pending { background:var(--warn); border-color:#fcd34d; transform:scale(1.3); }
.tp .tp-dot.top, .ktp .tp-dot.top, .stp .tp-dot.top { top:-6px; left:50%; transform:translateX(-50%); }
.tp .tp-dot.right, .ktp .tp-dot.right, .stp .tp-dot.right { right:-6px; top:50%; transform:translateY(-50%); }
.tp .tp-dot.bottom, .ktp .tp-dot.bottom, .stp .tp-dot.bottom { bottom:-6px; left:50%; transform:translateX(-50%); }
.tp .tp-dot.left, .ktp .tp-dot.left, .stp .tp-dot.left { left:-6px; top:50%; transform:translateY(-50%); }
.tp .tp-dot.in::after, .ktp .tp-dot.in::after, .stp .tp-dot.in::after { content:'IN'; position:absolute; top:-14px; left:50%; transform:translateX(-50%); font-size:8px; color:var(--ok); font-weight:700; white-space:nowrap; pointer-events:none; }

.pole-el { position:absolute; width:20px; height:20px; background:#0b1220; border:2px solid var(--accent); border-radius:50%; box-shadow:0 0 0 3px rgba(56,189,248,.15); cursor:move; user-select:none; }
.pole-el.selected, .pole-el.multi-selected { box-shadow:0 0 0 4px rgba(56,189,248,.4); border-color:#bfe9ff; }
.pole-el.dead { border-color:var(--dead); }
.pole-el .pole-dot { position:absolute; top:50%; left:50%; width:10px; height:10px; margin:-5px 0 0 -5px; border-radius:50%; background:#2c3f52; border:2px solid #4a6b8a; cursor:crosshair; z-index:6; }
.pole-el .pole-dot:hover { background:var(--accent); }
.pole-el .pole-dot.connected { background:var(--ok); border-color:#86efac; }
.pole-el .pole-dot.pending { background:var(--warn); border-color:#fcd34d; }

.bend-node { position:absolute; width:14px; height:14px; cursor:move; z-index:6; }
.bend-node.selected, .bend-node.multi-selected { filter:drop-shadow(0 0 4px var(--accent)); }
.bend-dot { width:14px; height:14px; border-radius:50%; background:#0b1220; border:2px solid var(--accent); box-shadow:0 0 0 2px rgba(56,189,248,0.2); transition:.15s; }
.bend-dot:hover { background:var(--accent); transform:scale(1.3); }
.bend-dot.connected { background:var(--ok); border-color:#86efac; }
.bend-dot.pending { background:var(--warn); border-color:#fcd34d; }
.bend-node.dead .bend-dot { border-color:var(--dead); }

.node-el { position:absolute; background:var(--panel-2); border:1.5px solid #35506b; border-radius:10px; box-shadow:0 4px 12px rgba(0,0,0,.35); cursor:move; user-select:none; min-width:70px; }
.node-el.selected, .node-el.multi-selected { border-color:var(--accent); box-shadow:0 0 0 3px rgba(56,189,248,.25); }
.node-el .node-head { display:flex; align-items:center; gap:6px; padding:6px 8px; font-size:12px; font-weight:600; }
.node-el .node-head .ico { font-size:14px; }
.node-el .node-head input { background:transparent; border:none; color:var(--text); font:inherit; font-weight:600; width:100%; outline:none; }
.node-el .node-head input:focus { background:#0e1720; }
.node-el.dead { border-color:var(--dead); opacity:.75; }
.ports { padding:4px 0 6px; }
.port { display:flex; align-items:center; gap:6px; padding:2px 8px; font-size:11px; color:var(--muted); }
.port .dot { width:10px; height:10px; border-radius:50%; background:#2c3f52; border:2px solid #4a6b8a; cursor:crosshair; flex-shrink:0; }
.port .dot:hover { background:var(--accent); transform:scale(1.2); }
.port .dot.connected { background:var(--ok); border-color:#86efac; }
.port .dot.pending { background:var(--warn); border-color:#fcd34d; transform:scale(1.25); }

.text-el { position:absolute; cursor:move; user-select:none; white-space:nowrap; z-index:10; padding:4px 8px; border-radius:4px; border:1px dashed transparent; }
.text-el:hover { border-color:var(--accent); background:rgba(56,189,248,0.1); }
.text-el.selected { border-color:var(--accent); background:rgba(56,189,248,0.15); border-style:solid; }

.node-badge, .note-badge { position:absolute; width:22px; height:22px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:12px; border:2px solid var(--line); background:var(--panel-2); z-index:7; cursor:pointer; }
.node-badge { top:-10px; right:-10px; }
.node-badge.fault { border-color:#ef4444; }
.node-badge.fault.active { background:#3a1c1c; animation:alarmPulse 1s infinite; }
.node-badge.ground { border-color:#a16207; }
.node-badge.ground.active { background:#3a2c07; border-color:#fbbf24; }
.note-badge { top:-10px; left:-10px; border-color:var(--warn); }
.note-badge:hover { background:var(--warn); color:#000; }

.line-badge { cursor:pointer; pointer-events:all; }
.line-badge.switch rect.bg { fill:#0b1220; stroke-width:2; }
.line-badge.switch line.lever { stroke-width:3; stroke-linecap:round; }
.line-badge.fault circle.bg { fill:#0b1220; stroke:#ef4444; stroke-width:2; }
.line-badge.fault.active circle.bg { fill:#3a1c1c; animation:alarmPulse 1s infinite; }
.line-badge.ground circle.bg { fill:#0b1220; stroke:#a16207; stroke-width:2; }
.line-badge.ground.active circle.bg { fill:#3a2c07; stroke:#fbbf24; }
.line-badge text { font-size:10px; fill:#cbd5e1; pointer-events:none; }
.line-badge .switch-label { font-size:10px; fill:#fbbf24; font-weight:600; pointer-events:none; }

.work-badge { cursor:pointer; pointer-events:all; }
.work-badge rect.bg { fill:#7c2d12; stroke:#fbbf24; stroke-width:1.5; }
.work-badge text { pointer-events:none; }
.work-badge.active rect.bg { animation:workPulse 2s ease-in-out infinite; }
@keyframes workPulse { 0%,100% { fill:#7c2d12; } 50% { fill:#9a3412; } }

.field { margin-bottom:10px; }
.field label { display:block; font-size:11.5px; color:var(--muted); margin-bottom:4px; }
.field input, .field select, .field textarea { width:100%; background:#0e1720; border:1px solid var(--line); color:var(--text); padding:7px 8px; border-radius:7px; font-size:12.5px; outline:none; font-family:inherit; }
body.light-theme .field input, body.light-theme .field select, body.light-theme .field textarea { background:#f9fafb; }
.field input:focus, .field select:focus, .field textarea:focus { border-color:var(--accent); }
.field.checkbox { display:flex; align-items:center; gap:8px; padding:6px 8px; background:#0e1720; border:1px solid var(--line); border-radius:7px; font-size:12.5px; color:var(--text); cursor:pointer; }
body.light-theme .field.checkbox { background:#f9fafb; }
.field.checkbox input { width:auto; margin:0; cursor:pointer; }
.field.checkbox:hover { border-color:var(--accent); }
.field.readonly { opacity:.6; }
.field.readonly input, .field.readonly select, .field.readonly textarea { cursor:not-allowed; }
.field .color-row { display:flex; gap:6px; align-items:center; }
.field .color-row input[type=color] { width:50px; height:36px; padding:2px; cursor:pointer; }
.field .color-row .btn { flex:1; }
.muted { color:var(--muted); font-size:12px; line-height:1.5; }

.conn-list { display:flex; flex-direction:column; gap:4px; max-height:200px; overflow-y:auto; }
.conn-item { display:flex; align-items:center; gap:6px; background:#0e1720; border:1px solid var(--line); border-radius:6px; padding:4px 6px; font-size:11.5px; }
body.light-theme .conn-item { background:#f9fafb; }
.conn-text { flex:1; color:var(--text); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.conn-del { padding:2px 6px !important; font-size:11px !important; line-height:1 !important; }

.switches-list, .works-list { display:flex; flex-direction:column; gap:6px; margin-top:6px; }
.switch-item, .work-item { background:#0e1720; border:1px solid var(--line); border-radius:6px; padding:8px; }
body.light-theme .switch-item, body.light-theme .work-item { background:#f9fafb; }
.work-item { border-color:#92400e; }
.switch-item .sw-head, .work-item .work-head { display:flex; align-items:center; gap:6px; margin-bottom:6px; }
.switch-item .sw-head .sw-num { color:var(--warn); font-weight:600; font-size:11px; }
.switch-item .sw-head .sw-del, .work-item .work-head .work-del { margin-left:auto; padding:2px 6px !important; font-size:11px !important; }
.work-item .work-head .work-num { color:#fbbf24; font-weight:600; font-size:11px; }
.switch-item .sw-row, .work-item .work-row { display:flex; align-items:center; gap:6px; font-size:11.5px; margin-bottom:4px; }
.switch-item .sw-row label, .work-item .work-row label { flex:0 0 auto; color:var(--muted); font-size:11px; }
.switch-item .sw-row input[type=range], .work-item .work-row input[type=range] { flex:1; }
.switch-item .sw-row .sw-val, .work-item .work-row .work-val { min-width:30px; text-align:right; color:var(--accent); font-weight:600; font-size:11px; }
.switch-item .sw-row input[type=text], .work-item .work-row input[type=text], .work-item .work-row input[type=datetime-local] { flex:1; padding:4px 6px; font-size:11px; }
.switch-item .sw-row select, .work-item .work-row select { padding:4px 6px; font-size:11px; }
.switch-item .sw-color-row { display:flex; align-items:center; gap:6px; margin-bottom:4px; }
.switch-item .sw-color-row label { flex:0 0 auto; color:var(--muted); font-size:11px; }
.switch-item .sw-color-row input[type=color] { width:40px; height:28px; padding:1px; cursor:pointer; border:1px solid var(--line); border-radius:4px; background:transparent; }
.switch-item .sw-color-row .btn { padding:3px 8px !important; font-size:10px !important; }
.switch-item .sw-color-preview { width:16px; height:16px; border-radius:50%; border:2px solid var(--line); flex-shrink:0; }

.multi-info { background:#0e1720; border:1px solid var(--accent); border-radius:8px; padding:10px; margin-bottom:12px; font-size:12px; }
body.light-theme .multi-info { background:#f9fafb; }
.multi-info .mi-title { color:var(--accent); font-weight:600; margin-bottom:6px; }
.multi-info .mi-list { color:var(--muted); font-size:11px; max-height:100px; overflow-y:auto; }

.dropdown { position:relative; display:inline-block; }
.dropdown-content { display:none; position:absolute; top:100%; left:0; background:var(--panel); border:1px solid var(--line); border-radius:8px; min-width:280px; max-width: 340px; box-shadow:0 8px 24px rgba(0,0,0,.5); z-index:100; margin-top:4px; padding:4px 0; overflow: visible; }
.dropdown-content.show { display:block; }
.dropdown-item { display:flex; align-items:center; gap:10px; width:100%; padding:8px 14px; background:transparent; border:none; color:var(--text); text-align:left; cursor:pointer; font-size:13px; transition:.15s; white-space: nowrap; overflow: hidden; }
.dropdown-item:hover:not(.disabled) { background:var(--panel-2); color:var(--accent); }
body.light-theme .dropdown-item:hover:not(.disabled) { background:#e5e7eb; }
.dropdown-item.disabled { opacity:.4; cursor:not-allowed; pointer-events:none; }
.dropdown-item .dd-ico { width:20px; text-align:center; flex-shrink:0; }
.dropdown-divider, .submenu-divider { height:1px; background:var(--line); margin:4px 0; }

.submenu-group { position: relative; }
.submenu-trigger { display: flex; align-items: center; gap: 10px; width: 100%; padding: 8px 14px; background: transparent; border: none; color: var(--text); text-align: left; cursor: pointer; font-size: 13px; transition: .15s; white-space: nowrap; }
.submenu-trigger:hover { background: var(--panel-2); color: var(--accent); }
body.light-theme .submenu-trigger:hover { background: #e5e7eb; }
.submenu-trigger .dd-ico { width:20px; text-align:center; flex-shrink:0; font-size:14px; }
.submenu-arrow { margin-left: auto; font-size: 10px; color: var(--muted); transition: transform .2s; }
.submenu-content { display: none; position: absolute; left: 100%; top: -4px; min-width: 260px; max-width: 320px; background: var(--panel); border: 1px solid var(--line); border-radius: 8px; box-shadow: 0 8px 24px rgba(0,0,0,.5); padding: 4px 0; z-index: 101; }
.submenu-group.open > .submenu-content { display: block; }
.submenu-group.open > .submenu-trigger .submenu-arrow { transform: rotate(90deg); color: var(--accent); }
.submenu-nested { position: relative; }
.submenu-nested > .submenu-content { left: 100%; top: -4px; }
.submenu-content .layer-row, .submenu-content .setting-row { display: flex; align-items: center; gap: 8px; padding: 6px 14px; font-size: 12px; color: var(--text); white-space: nowrap; }
.submenu-content .layer-row input, .submenu-content .setting-row input { width: auto; margin: 0; flex-shrink: 0; }
.submenu-content .setting-row input[type=range] { flex:1; min-width:60px; max-width:100px; }
.submenu-content .setting-row .setting-value { min-width:30px; text-align:right; color:var(--accent); font-weight:600; flex-shrink:0; }
@media (max-width: 1200px) { .submenu-content { left: auto; right: 100%; } .submenu-nested > .submenu-content { left: auto; right: 100%; } }

.role-badge { display:inline-block; padding:2px 8px; border-radius:10px; font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:.5px; margin-left:6px; }
.role-badge.admin { background:#7c3aed; color:#fff; }
.role-badge.dispatcher { background:#f59e0b; color:#000; }
.role-badge.viewer { background:#6b7280; color:#fff; }

.modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,.6); backdrop-filter:blur(4px); display:none; align-items:center; justify-content:center; z-index:200; }
.modal-overlay.on { display:flex; }
.modal { background:var(--panel); border:1px solid var(--line); border-radius:12px; width:560px; max-width:90vw; max-height:85vh; display:flex; flex-direction:column; box-shadow:0 20px 60px rgba(0,0,0,.6); }
.modal-head { padding:14px 18px; border-bottom:1px solid var(--line); display:flex; align-items:center; gap:10px; font-size:15px; font-weight:600; }
.modal-head .close { margin-left:auto; cursor:pointer; color:var(--muted); font-size:20px; padding:2px 8px; border-radius:6px; }
.modal-head .close:hover { background:var(--panel-2); color:var(--text); }
.modal-body { padding:16px 18px; overflow-y:auto; font-size:13px; line-height:1.6; color:var(--text); }
.modal-body h3 { font-size:13px; color:var(--accent); margin:14px 0 6px; text-transform:uppercase; letter-spacing:.5px; }
.modal-body h3:first-child { margin-top:0; }
.modal-body ul { padding-left:20px; margin:4px 0; }
.modal-body li { margin:3px 0; }
.modal-body kbd { background:#0e1720; border:1px solid var(--line); border-bottom-width:2px; border-radius:4px; padding:1px 6px; font-family:ui-monospace, monospace; font-size:11.5px; color:var(--accent); }
body.light-theme .modal-body kbd { background:#f9fafb; }
.modal-body b { color:var(--text); }
.modal-body .muted { color:var(--muted); font-size:12px; }
.modal-footer { padding:14px 18px; border-top:1px solid var(--line); display:flex; gap:10px; justify-content:flex-end; }

.canvas-presets { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 16px; }
.canvas-preset-btn { padding: 10px 12px !important; text-align: left !important; font-size: 12px !important; white-space: normal !important; line-height: 1.4 !important; height: auto !important; }
.canvas-preset-btn:hover { background: var(--accent) !important; color: #04212f !important; border-color: var(--accent) !important; }
.canvas-preset-btn .muted { display: block; font-size: 10px; margin-top: 2px; }
.canvas-preset-btn:hover .muted { color: rgba(4, 33, 47, 0.7); }
.canvas-preset-btn.active-preset { background: var(--accent); color: #04212f; border-color: var(--accent); font-weight: 600; }
.canvas-size-custom { background: var(--panel-2); border: 1px solid var(--line); border-radius: 8px; padding: 12px; }
.canvas-size-custom .canvas-size-row { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; font-size: 12px; color: var(--text); }
.canvas-size-custom .canvas-size-row:last-child { margin-bottom: 0; }
.canvas-size-custom .canvas-size-row label { flex: 0 0 100px; color: var(--muted); }
.canvas-size-custom .canvas-size-row input[type=number] { flex: 1; background: #0e1720; border: 1px solid var(--line); color: var(--text); padding: 7px 10px; border-radius: 6px; font-size: 13px; outline: none; font-family: inherit; }
body.light-theme .canvas-size-custom .canvas-size-row input[type=number] { background: #f9fafb; }
.canvas-size-custom .canvas-size-row input[type=number]:focus { border-color: var(--accent); }

.search-results { max-height:300px; overflow-y:auto; margin-top:10px; }
.search-result-item { padding:8px 10px; background:#0e1720; border:1px solid var(--line); border-radius:6px; margin-bottom:4px; cursor:pointer; display:flex; align-items:center; gap:10px; transition:.15s; }
body.light-theme .search-result-item { background:#f9fafb; }
.search-result-item:hover { border-color:var(--accent); background:#162232; }
body.light-theme .search-result-item:hover { background:#e5e7eb; }
.search-result-item .sr-ico { font-size:16px; width:24px; text-align:center; }
.search-result-item .sr-info { flex:1; }
.search-result-item .sr-name { color:var(--text); font-weight:600; font-size:13px; }
.search-result-item .sr-meta { color:var(--muted); font-size:11px; }

@keyframes alarmPulse { 0%,100% { box-shadow:0 0 0 3px rgba(239,68,68,.35); } 50% { box-shadow:0 0 0 6px rgba(239,68,68,.15); } }
@keyframes flowDash { to { stroke-dashoffset:-24; } }
.wire-flow { stroke-dasharray:8 14; animation:flowDash 1s linear infinite; pointer-events:none; }

#toast { position:fixed; bottom:20px; left:50%; transform:translateX(-50%) translateY(80px); background:var(--panel-2); border:1px solid var(--accent); color:var(--text); padding:10px 18px; border-radius:10px; font-size:13px; opacity:0; transition:.25s; pointer-events:none; z-index:300; }
#toast.show { opacity:1; transform:translateX(-50%) translateY(0); }
.draw-banner { position:absolute; top:10px; left:50%; transform:translateX(-50%); background:var(--panel-2); border:1px solid var(--accent); border-radius:8px; padding:6px 12px; font-size:12px; color:var(--text); display:none; z-index:10; }
.draw-banner.on { display:block; }

#journal-panel { position:fixed; right:290px; top:60px; width:340px; max-height:60vh; background:var(--panel); border:1px solid var(--line); border-radius:10px; box-shadow:0 12px 40px rgba(0,0,0,.5); display:none; flex-direction:column; z-index:50; }
#journal-panel.on { display:flex; }
#journal-panel .jp-head { padding:10px 12px; border-bottom:1px solid var(--line); display:flex; align-items:center; gap:8px; font-size:13px; font-weight:600; }
#journal-panel .jp-head .close { margin-left:auto; cursor:pointer; color:var(--muted); font-size:16px; line-height:1; }
#journal-panel .jp-body { overflow-y:auto; padding:8px 12px; font-size:12px; }
.jentry { padding:6px 0; border-bottom:1px dashed var(--line); display:flex; gap:8px; }
.jentry .jt { color:var(--muted); font-size:10.5px; white-space:nowrap; }
.jentry .ja { color:var(--text); }
.jentry.kind-fault .ja { color:var(--danger); }
.jentry.kind-ground .ja { color:#fbbf24; }
.jentry.kind-switch .ja { color:var(--warn); }
.jentry.kind-role .ja { color:var(--accent); }
.jentry.kind-work .ja { color:#f59e0b; }

body.viewer .pal-item { opacity:.4; cursor:not-allowed; pointer-events:none; }
body.viewer .btn:not(.allow-viewer) { opacity:.4; cursor:not-allowed; pointer-events:none; }
body.viewer .dropdown-item:not(.allow-viewer) { opacity:.4; cursor:not-allowed; pointer-events:none; }

.login-form { display:flex; flex-direction:column; gap:12px; max-width:300px; margin:0 auto; }
.login-form .field { margin-bottom:0; }
.login-form .btn { width:100%; }
.users-list { display:flex; flex-direction:column; gap:8px; margin-top:12px; }
.user-item { background:#0e1720; border:1px solid var(--line); border-radius:6px; padding:10px; display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
body.light-theme .user-item { background:#f9fafb; }
.user-item .user-info { flex:1; min-width:120px; }
.user-item .user-name { font-weight:600; color:var(--text); }
.user-item .user-role { font-size:11px; color:var(--muted); }
.user-item .user-actions { display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
.perm-list { display:flex; flex-direction:column; gap:6px; }
/* Скрыть скроллбар для вкладок комнат */
.room-bar-tabs::-webkit-scrollbar {
  display: none;
}
.room-bar-tabs {
  -ms-overflow-style: none;  /* IE и Edge */
  scrollbar-width: none;  /* Firefox */
}
</style>
</head>
<body>
<header>
  <h1>⚡ <span>Мнемосхема ПРРЭС</span></h1>
  <div id="clock-widget" class="clock-widget">
    <div class="clock-time" id="clock-time">00:00</div>
    <div class="clock-date" id="clock-date">01.01.2026</div>
  </div>
  <div class="dropdown">
    <button class="btn allow-viewer" id="btn-menu">☰ Меню</button>
    <div class="dropdown-content" id="dropdown-menu">
      <div class="submenu-group">
        <div class="submenu-trigger"><span class="dd-ico">📂</span><span>Импорт и экспорт</span><span class="submenu-arrow">▶</span></div>
        <div class="submenu-content">
          <button class="dropdown-item allow-viewer" id="btn-export"><span class="dd-ico">💾</span>Экспорт JSON</button>
          <button class="dropdown-item allow-viewer" id="btn-import"><span class="dd-ico">📥</span>Импорт JSON</button>
          <button class="dropdown-item allow-viewer" id="btn-png"><span class="dd-ico">🖼</span>Экспорт PNG</button>
          <button class="dropdown-item allow-viewer" id="btn-report"><span class="dd-ico">📄</span>Экспорт отчёта</button>
        </div>
      </div>
      <div class="submenu-divider"></div>
      <div class="submenu-group">
        <div class="submenu-trigger"><span class="dd-ico">📋</span><span>Журналы</span><span class="submenu-arrow">▶</span></div>
        <div class="submenu-content">
          <button class="dropdown-item allow-viewer" id="btn-stats"><span class="dd-ico">📊</span>Статистика схемы</button>
          <button class="dropdown-item allow-viewer" id="btn-journal"><span class="dd-ico">📝</span>Журнал операций</button>
        </div>
      </div>
      <div class="submenu-divider"></div>
      <div class="submenu-group">
        <div class="submenu-trigger"><span class="dd-ico">⚙️</span><span>Настройки и слои</span><span class="submenu-arrow">▶</span></div>
        <div class="submenu-content">
          <button class="dropdown-item allow-viewer" id="btn-theme"><span class="dd-ico" id="theme-icon">🌙</span>Тема: <span id="theme-state">Тёмная</span></button>
          <button class="dropdown-item allow-viewer" id="btn-sound"><span class="dd-ico">🔊</span>Звуки: <span id="sound-state">ВКЛ</span></button>
          <button class="dropdown-item allow-viewer" id="btn-minimap"><span class="dd-ico" id="minimap-icon">🗺️</span>Мини-карта: <span id="minimap-state">ВКЛ</span></button>
          <button class="dropdown-item allow-viewer" id="btn-snap"><span class="dd-ico">⊞</span>Привязка к сетке</button>
          <button class="dropdown-item allow-viewer" id="btn-show-border"><span class="dd-ico">▭</span>Границы карты: <span id="border-state">ВКЛ</span></button>
          <div class="submenu-divider"></div>
          <div class="submenu-group submenu-nested">
            <div class="submenu-trigger"><span class="dd-ico">📑</span><span>Слои</span><span class="submenu-arrow">▶</span></div>
            <div class="submenu-content">
              <div class="layer-row"><input type="checkbox" id="layer-substation" checked><span style="background:var(--accent);width:12px;height:12px;border-radius:3px;"></span><label for="layer-substation">Подстанции</label></div>
              <div class="layer-row"><input type="checkbox" id="layer-tp" checked><span style="background:var(--text);width:12px;height:12px;border-radius:3px;"></span><label for="layer-tp">ТП / КТП / СТП</label></div>
              <div class="layer-row"><input type="checkbox" id="layer-pole" checked><span style="background:var(--accent);width:12px;height:12px;border-radius:3px;"></span><label for="layer-pole">Опоры</label></div>
              <div class="layer-row"><input type="checkbox" id="layer-city" checked><span style="background:var(--text);width:12px;height:12px;border-radius:3px;"></span><label for="layer-city">Потребители</label></div>
              <div class="layer-row"><input type="checkbox" id="layer-lines" checked><span style="background:var(--ok);width:12px;height:12px;border-radius:3px;"></span><label for="layer-lines">Линии</label></div>
              <div class="layer-row"><input type="checkbox" id="layer-text" checked><span style="background:var(--muted);width:12px;height:12px;border-radius:3px;"></span><label for="layer-text">Текст</label></div>
              <div class="layer-row"><input type="checkbox" id="layer-works" checked><span style="background:#fbbf24;width:12px;height:12px;border-radius:3px;"></span><label for="layer-works">Работы на линиях</label></div>
            </div>
          </div>
          <div class="submenu-group submenu-nested">
            <div class="submenu-trigger"><span class="dd-ico">⚡</span><span>Поток</span><span class="submenu-arrow">▶</span></div>
            <div class="submenu-content">
              <button class="dropdown-item allow-viewer" id="btn-flow"><span class="dd-ico">⚡</span>Включить анимацию</button>
              <div class="submenu-divider"></div>
              <div class="setting-row"><span>Скорость:</span><input type="range" id="flow-speed" min="0.3" max="3" step="0.1" value="1"><span class="setting-value" id="flow-speed-val">1.0</span></div>
              <div class="setting-row"><span>Толщина:</span><input type="range" id="flow-width" min="1" max="5" step="0.5" value="2.5"><span class="setting-value" id="flow-width-val">2.5</span></div>
              <div class="setting-row"><span>Яркость:</span><input type="range" id="flow-opacity" min="0.3" max="1" step="0.05" value="0.9"><span class="setting-value" id="flow-opacity-val">0.9</span></div>
            </div>
          </div>
        </div>
      </div>
      <div class="submenu-divider"></div>
      <div class="submenu-group">
        <div class="submenu-trigger"><span class="dd-ico">✏️</span><span>Рисование</span><span class="submenu-arrow">▶</span></div>
        <div class="submenu-content">
          <button class="dropdown-item allow-viewer" id="btn-canvas-size"><span class="dd-ico">📐</span>Размер карты комнаты</button>
          <div class="submenu-divider"></div>
          <button class="dropdown-item allow-viewer" id="btn-chain"><span class="dd-ico">🔗</span>Цепочка</button>
          <button class="dropdown-item allow-viewer" id="btn-draw-line"><span class="dd-ico">✏️</span>Рисование линии</button>
          <button class="dropdown-item allow-viewer" id="btn-demo"><span class="dd-ico">🎯</span>Загрузить демо-схему</button>
        </div>
      </div>
      <div class="submenu-divider"></div>
      <button class="dropdown-item allow-viewer" id="btn-search"><span class="dd-ico">🔍</span>Поиск (Ctrl+F)</button>
      <div class="submenu-divider"></div>
      <button class="dropdown-item allow-viewer" id="btn-admin-panel"><span class="dd-ico">👥</span>Управление пользователями</button>
      <button class="dropdown-item allow-viewer" id="btn-logout"><span class="dd-ico">🚪</span>Выйти</button>
      <div class="submenu-divider"></div>
      <button class="dropdown-item allow-viewer" id="btn-help"><span class="dd-ico">?</span>Подсказки (F1)</button>
    </div>
  </div>
  <div class="room-bar-tabs" id="room-tabs"></div>
  <div class="room-bar-actions">
    <button class="btn small allow-viewer" id="btn-room-new" title="Новая схема">➕</button>
    <button class="btn small allow-viewer" id="btn-room-rename" title="Переименовать">✏️</button>
    <button class="btn small allow-viewer danger" id="btn-room-delete" title="Удалить">🗑</button>
  </div>
  <div class="role-bar" id="role-bar">
    <span class="role-dot"></span>
    <select id="role-select">
      <option value="viewer">👁 Наблюдатель</option>
      <option value="dispatcher">🎛 Диспетчер</option>
      <option value="admin">🔑 Админ</option>
    </select>
    <span class="role-badge viewer" id="role-badge">Наблюдатель</span>
  </div>
  <div class="save-status" id="save-status"><span class="dot"></span><span id="save-text">Готово</span></div>
  <button class="btn icon allow-viewer" id="btn-search-header" title="Поиск (Ctrl+F)">🔍</button>
  <div class="stats-bar" id="stats-bar"></div>
</header>

<main>
  <button id="elements-toggle" class="panel-float-toggle left" title="Элементы">📦</button>
  <div class="zoom-controls">
    <button id="zoom-in" class="zoom-btn" title="Приблизить">🔍+</button>
    <button id="zoom-out" class="zoom-btn" title="Отдалить">🔍−</button>
    <button id="zoom-reset" class="zoom-btn" title="Сбросить масштаб">⊙</button>
    <button id="zoom-fit" class="zoom-btn" title="Вписать в экран (Ctrl+0)">⊡</button>
    <span id="zoom-level" class="zoom-label">100%</span>
  </div>
  <div id="elements-modal" class="floating-panel left">
    <div class="panel-header"><h3>Элементы</h3><button class="panel-close" id="elements-close" title="Закрыть">✕</button></div>
    <div class="panel-content">
      <div class="palette" id="palette"></div>
      <button class="btn allow-viewer" id="btn-add-text" style="width:100%; margin-bottom:12px;">🔤 Добавить текст</button>
    </div>
  </div>
  <div id="canvas-wrap">
    <div id="canvas">
      <svg id="wires"></svg>
      <div class="canvas-border" id="canvas-border"><div class="canvas-border-label" id="canvas-border-label">3200 × 2000 px</div></div>
    </div>
    <div id="selection-rect"></div>
    <div class="draw-banner" id="draw-banner">Режим рисования — кликайте точки, Enter/двойной клик — завершить, Esc — отмена.</div>
    <div id="minimap">
      <div class="mm-label">Мини-карта</div>
      <canvas id="minimap-canvas" width="440" height="280"></canvas>
      <div class="viewport-rect" id="minimap-viewport"></div>
      <button class="minimap-close" id="minimap-close" title="Скрыть мини-карту">✕</button>
    </div>
    <button id="minimap-restore" class="minimap-restore-btn" title="Показать мини-карту">🗺️</button>
  </div>
  <div class="right-column" id="right-column">
    <div id="info-panel">
      <div class="ip-head">⚠ Состояние сети</div>
      <div class="ip-body" id="ip-body"><div class="ip-empty">Загрузка…</div></div>
    </div>
  </div>
  <div class="info-panel-toggle panel-open" id="info-panel-toggle" title="Свернуть инфопанель" style="right: 260px;">›</div>
  <div id="inspector-modal" class="floating-panel bottom">
    <div class="panel-header"><h3 id="inspector-title">Свойства</h3><button class="panel-close" id="inspector-close" title="Закрыть">✕</button></div>
    <div class="panel-content"><div id="inspector-body" class="muted">Выберите элемент или линию.</div></div>
  </div>
</main>

<div id="journal-panel"><div class="jp-head">📋 Журнал операций <span class="close" id="jp-close">✕</span></div><div class="jp-body" id="jp-body"></div></div>

<div class="modal-overlay" id="login-modal">
  <div class="modal" style="width:400px">
    <div class="modal-head"><span>🔐 Вход в систему</span></div>
    <div class="modal-body">
      <form class="login-form" autocomplete="off" onsubmit="return false;">
        <div class="field"><label>Пользователь</label><select id="login-username" autocomplete="off"><option value="">— выберите —</option></select></div>
        <div class="field"><label>Пароль</label><input type="password" id="login-password" placeholder="Введите пароль..." autocomplete="new-password"></div>
        <div id="login-error" style="color:var(--danger); font-size:12px; display:none; margin-top:8px;">❌ Неверное имя пользователя или пароль</div>
        <button class="btn primary" id="login-submit" type="button">Войти</button>
        <div class="muted" style="font-size:11px; text-align:center; margin-top:8px;">Админ по умолчанию: <b>admin</b> / <b>admin123</b></div>
      </form>
    </div>
  </div>
</div>

<div class="modal-overlay" id="admin-modal">
  <div class="modal" style="width:600px">
    <div class="modal-head"><span>👥 Управление пользователями</span><span class="close" id="admin-close">✕</span></div>
    <div class="modal-body">
      <h3>Добавить пользователя</h3>
      <div class="login-form" style="max-width:100%;">
        <div class="field"><label>Имя пользователя</label><input type="text" id="new-username" placeholder="ivanov" autocomplete="off"></div>
        <div class="field"><label>Пароль</label><input type="password" id="new-password" placeholder="Введите пароль..." autocomplete="new-password"></div>
        <div class="field"><label>Роль</label><select id="new-role"><option value="viewer">👁 Наблюдатель</option><option value="dispatcher">🎛 Диспетчер</option><option value="admin">🔑 Админ</option></select></div>
        <button class="btn primary" id="btn-create-user">Создать пользователя</button>
      </div>
      <h3>Список пользователей</h3>
      <div class="users-list" id="users-list"></div>
    </div>
  </div>
</div>

<div class="modal-overlay" id="help-modal">
  <div class="modal">
    <div class="modal-head"><span>📘 Подсказки</span><span class="close" id="help-close">✕</span></div>
    <div class="modal-body">
      <h3>Панели</h3>
      <ul><li><b>📦 Ярлычок слева</b> — открыть меню элементов</li><li><b>Кнопка › справа</b> — свернуть или развернуть инфопанель</li><li>Инфопанель автоматически открывается при появлении событий</li></ul>
      <h3>Навигация</h3>
      <ul><li><b>Колесо мыши</b> — зум к курсору</li><li><b>ПКМ + движение</b> — перемещение поля схемы</li><li><b>Мини-карта</b> — клик по пустому месту = переход; перетаскивание рамки = навигация</li></ul>
      <h3>Размер карты</h3>
      <ul><li><b>☰ Меню → ✏️ Рисование → 📐 Размер карты</b> — открыть диалог настройки</li><li>Размер сохраняется для каждой комнаты отдельно</li><li>Диапазон: от 1000×1000 до 10000×10000 px</li></ul>
      <h3>Роли и права</h3>
      <ul><li><b>🔑 Админ</b> — полное редактирование + управление пользователями (сессия 5 мин)</li><li><b>🎛 Диспетчер</b> — рубильники и примечания (бесконечная сессия)</li><li><b>👁 Наблюдатель</b> — только просмотр (бесконечная сессия)</li></ul>
      <h3>Горячие клавиши</h3>
      <ul><li><kbd>Ctrl</kbd>+<kbd>0</kbd> — вписать схему в экран</li><li><kbd>Ctrl</kbd>+<kbd>1..5</kbd> — выделить все элементы типа (ПС/ТП/Опоры/Потребители/Шины)</li><li><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> — центрировать вид на выделении</li><li><kbd>Ctrl</kbd>+<kbd>D</kbd> — дублировать вправо</li><li><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> — дублировать влево</li><li><kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>D</kbd> — дублировать вверх</li></ul>
    </div>
  </div>
</div>

<div class="modal-overlay" id="confirm-modal">
  <div class="modal" style="width:440px">
    <div class="modal-head"><span id="confirm-title">Подтверждение</span></div>
    <div class="modal-body" style="padding:24px;">
      <p id="confirm-message" style="margin-bottom:16px; font-size:14px; text-align:center;"></p>
      <div id="confirm-options" style="margin-bottom:16px;"></div>
      <div style="display:flex; gap:12px; justify-content:center;"><button class="btn primary" id="confirm-ok">Подтвердить</button><button class="btn" id="confirm-cancel">Отмена</button></div>
    </div>
  </div>
</div>

<div class="modal-overlay" id="password-modal">
  <div class="modal" style="width:400px">
    <div class="modal-head"><span>🔑 Вход в режим администратора</span></div>
    <div class="modal-body">
      <p class="muted" style="margin-bottom:12px;">Введите пароль администратора.</p>
      <div class="field"><label>Пароль</label><input type="password" id="admin-password" placeholder="Введите пароль..." autocomplete="off"></div>
      <div id="password-error" style="color:var(--danger); font-size:12px; display:none; margin-top:8px;">❌ Неверный пароль</div>
    </div>
    <div class="modal-footer"><button class="btn" id="pwd-cancel">Отмена</button><button class="btn primary" id="pwd-ok">Войти</button></div>
  </div>
</div>

<div class="modal-overlay" id="text-modal">
  <div class="modal" style="width:460px">
    <div class="modal-head"><span>🔤 Текст на схеме</span><span class="close" id="text-close">✕</span></div>
    <div class="modal-body">
      <div class="field"><label>Текст</label><textarea id="text-input" rows="3" placeholder="Введите текст..."></textarea></div>
      <div class="field"><label>Размер шрифта (px)</label><input type="number" id="text-size-input" value="14" min="8" max="72"></div>
      <div class="field"><label>Цвет</label><input type="color" id="text-color-input" value="#cbd5e1" style="height:40px;"></div>
    </div>
    <div class="modal-footer"><button class="btn" id="text-cancel">Отмена</button><button class="btn primary" id="text-ok">Добавить</button></div>
  </div>
</div>

<div class="modal-overlay" id="search-modal">
  <div class="modal" style="width:520px">
    <div class="modal-head"><span>🔍 Поиск по элементам</span><span class="close" id="search-close">✕</span></div>
    <div class="modal-body">
      <div class="field"><input type="text" id="search-input" placeholder="Введите имя элемента..." autofocus></div>
      <div class="search-results" id="search-results"></div>
    </div>
  </div>
</div>

<div class="modal-overlay" id="stats-modal">
  <div class="modal" style="width:520px">
    <div class="modal-head"><span>📊 Статистика схемы</span><span class="close" id="stats-close">✕</span></div>
    <div class="modal-body" id="stats-body"></div>
  </div>
</div>

<div class="modal-overlay" id="canvas-size-modal">
  <div class="modal" style="width:520px">
    <div class="modal-head"><span>📐 Размер карты комнаты</span><span class="close" id="canvas-size-close">✕</span></div>
    <div class="modal-body">
      <div class="muted" style="margin-bottom:12px;">Текущий размер: <b id="current-canvas-size">3200 × 2000 px</b><br>Комната: <b id="current-room-name">—</b></div>
      <h3>Быстрый выбор</h3>
      <div class="canvas-presets">
        <button class="btn canvas-preset-btn" data-w="3200" data-h="2000">3200 × 2000 <span class="muted">по умолчанию</span></button>
        <button class="btn canvas-preset-btn" data-w="4000" data-h="3000">4000 × 3000 <span class="muted">средняя</span></button>
        <button class="btn canvas-preset-btn" data-w="5000" data-h="4000">5000 × 4000 <span class="muted">большая</span></button>
        <button class="btn canvas-preset-btn" data-w="6000" data-h="4000">6000 × 4000 <span class="muted">широкая</span></button>
        <button class="btn canvas-preset-btn" data-w="8000" data-h="6000">8000 × 6000 <span class="muted">очень большая</span></button>
        <button class="btn canvas-preset-btn" data-w="10000" data-h="8000">10000 × 8000 <span class="muted">максимум</span></button>
      </div>
      <h3>Произвольный размер</h3>
      <div class="canvas-size-custom">
        <div class="canvas-size-row"><label>Ширина (px):</label><input type="number" id="canvas-width-modal" min="1000" max="10000" step="100" value="3200"></div>
        <div class="canvas-size-row"><label>Высота (px):</label><input type="number" id="canvas-height-modal" min="1000" max="10000" step="100" value="2000"></div>
      </div>
      <div class="muted" style="font-size:11px; margin-top:12px; line-height:1.5;">⚠️ Размер применяется только к текущей комнате.<br>💾 Настройки сохраняются в браузере и загружаются при следующем открытии.<br>📏 Диапазон: от 1000×1000 до 10000×10000 px.</div>
    </div>
    <div class="modal-footer"><button class="btn" id="canvas-size-cancel">Отмена</button><button class="btn primary" id="canvas-size-apply">Применить</button></div>
  </div>
</div>

<div id="toast"></div>
<input type="file" id="file-import" accept=".json" style="display:none">
<input type="file" id="file-import-settings" accept=".json" class="settings-file-input" style="display:none">

<script src="elements.js"></script>
<script src="js/panels.js"></script>
<script src="js/app.js"></script>
</body>
</html>