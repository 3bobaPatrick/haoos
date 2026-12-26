/* =========================================================
СТАТИСТИКА
========================================================= */
const statsModal = $('#stats-modal');
function openStats(){
  const en = energizedSet();
  const ps = state.nodes.filter(n => n.type === 'substation');
  const tp = state.nodes.filter(n => ['transformer','ktp','stp'].includes(n.type));
  const poles = state.nodes.filter(n => n.type === 'pole');
  const cities = state.nodes.filter(n => n.type === 'city');
  const bends = state.nodes.filter(n => n.type === 'bend');
  const livePS = ps.filter(n => en.nodes.has(n.id)).length;
  const liveTP = tp.filter(n => en.nodes.has(n.id)).length;
  const totalSwitches = state.links.reduce((acc, l) => acc + ((l.switches && l.switches.length) || 0), 0);
  const openSwitches = state.links.reduce((acc, l) => { if(!l.switches) return acc; return acc + l.switches.filter(sw => !sw.on).length; }, 0);
  const nrSwitches = state.links.reduce((acc, l) => { if(!l.switches) return acc; return acc + l.switches.filter(sw => sw.isNR).length; }, 0);
  const psOff = ps.filter(n => n.mainSwitchOn === false).length;
  const faults = state.links.filter(l => l.hasFault && l.faultOn).length + state.nodes.filter(n => n.hasFault && n.faultOn).length;
  const grounds = state.links.filter(l => l.hasGround && l.groundOn).length + state.nodes.filter(n => n.hasGround && n.groundOn).length;
  const voltStats = {}; state.links.forEach(l => { const v = l.voltage || '6'; voltStats[v] = (voltStats[v] || 0) + 1; });
  let html = `<h3>Общая статистика</h3><table style="width:100%; border-collapse:collapse; font-size:13px;"><tr><td style="padding:6px 0; color:var(--muted)">Подстанций:</td><td style="text-align:right"><b>${ps.length}</b> (под напр.: <b style="color:var(--ok)">${livePS}</b>, откл: <b style="color:var(--danger)">${psOff}</b>)</td></tr><tr><td style="padding:6px 0; color:var(--muted)">ТП/КТП/СТП:</td><td style="text-align:right"><b>${tp.length}</b> (под напр.: <b style="color:var(--ok)">${liveTP}</b>)</td></tr><tr><td style="padding:6px 0; color:var(--muted)">Опор:</td><td style="text-align:right"><b>${poles.length}</b></td></tr><tr><td style="padding:6px 0; color:var(--muted)">Точек разрыва:</td><td style="text-align:right"><b>${bends.length}</b></td></tr><tr><td style="padding:6px 0; color:var(--muted)">Потребителей:</td><td style="text-align:right"><b>${cities.length}</b></td></tr><tr><td style="padding:6px 0; color:var(--muted)">Линий (участков):</td><td style="text-align:right"><b>${state.links.length}</b></td></tr><tr><td style="padding:6px 0; color:var(--muted)">Рубильников:</td><td style="text-align:right"><b>${totalSwitches}</b> (откл: <b style="color:var(--danger)">${openSwitches}</b>, НР: <b style="color:var(--warn)">${nrSwitches}</b>)</td></tr><tr><td style="padding:6px 0; color:var(--muted)">👷 Активных работ:</td><td style="text-align:right"><b style="color:var(--warn)">${state.works.length}</b></td></tr><tr><td style="padding:6px 0; color:var(--muted)">Текстов:</td><td style="text-align:right"><b>${state.texts.length}</b></td></tr></table><h3>Состояние сети</h3><table style="width:100%; border-collapse:collapse; font-size:13px;"><tr><td style="padding:6px 0; color:var(--muted)">Узлов под напряжением:</td><td style="text-align:right"><b style="color:var(--ok)">${en.nodes.size}</b> / ${state.nodes.length}</td></tr><tr><td style="padding:6px 0; color:var(--muted)">Линий под напряжением:</td><td style="text-align:right"><b style="color:var(--ok)">${en.links.size}</b> / ${state.links.length}</td></tr><tr><td style="padding:6px 0; color:var(--muted)">Отключённых ПС:</td><td style="text-align:right"><b style="color:var(--danger)">${psOff}</b></td></tr><tr><td style="padding:6px 0; color:var(--muted)">Активных КЗ:</td><td style="text-align:right"><b style="color:var(--danger)">${faults}</b></td></tr><tr><td style="padding:6px 0; color:var(--muted)">Активных заземлений:</td><td style="text-align:right"><b style="color:var(--warn)">${grounds}</b></td></tr></table><h3>Распределение по напряжениям</h3><table style="width:100%; border-collapse:collapse; font-size:13px;">`;
  Object.entries(VOLTAGE_CLASSES).forEach(([k, v]) => { const count = voltStats[k] || 0; html += `<tr><td style="padding:4px 0;"><span style="display:inline-block;width:12px;height:12px;background:${v.color};border-radius:2px;vertical-align:middle;margin-right:6px;"></span>${v.label}</td><td style="text-align:right"><b>${count}</b> участков</td></tr>`; });
  html += `</table>`;
  const sb = $('#stats-body');
  if(sb) sb.innerHTML = html;
  if(statsModal) statsModal.classList.add('on'); closeDropdown();
}
if($('#btn-stats')) $('#btn-stats').addEventListener('click', openStats);
if($('#stats-close')) $('#stats-close').addEventListener('click', ()=>{ if(statsModal) statsModal.classList.remove('on'); });
if(statsModal) statsModal.addEventListener('click', e => { if(e.target === statsModal) statsModal.classList.remove('on'); });

/* =========================================================
ОТЧЁТ
========================================================= */
if($('#btn-report')) $('#btn-report').addEventListener('click', ()=>{
  if(!canView()){ toast('Нет прав для просмотра'); return; }
  const en = energizedSet();
  const now = new Date().toLocaleString('ru-RU');
  const allSwitches = [];
  state.links.forEach(l => { if(l.switches) l.switches.forEach(sw => { if(!sw.on) allSwitches.push({link:l, sw:sw}); }); });
  const psOff = state.nodes.filter(n => n.type === 'substation' && n.mainSwitchOn === false);
  const unpoweredPS = state.nodes.filter(n => n.type === 'substation' && !en.nodes.has(n.id));
  const unpoweredTP = state.nodes.filter(n => ['transformer','ktp','stp'].includes(n.type) && !en.nodes.has(n.id));
  let html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Отчёт — ${escapeAttr(currentRoom)}</title><style>body{font-family:system-ui,sans-serif;max-width:900px;margin:40px auto;padding:0 20px;color:#1a1a1a;}h1{color:#0369a1;border-bottom:2px solid #0369a1;padding-bottom:8px;}h2{color:#0c4a6e;margin-top:24px;}table{width:100%;border-collapse:collapse;margin:12px 0;}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:13px;}th{background:#f1f5f9;font-weight:600;}.danger{color:#dc2626;font-weight:600;}.warn{color:#d97706;font-weight:600;}.ok{color:#16a34a;font-weight:600;}.meta{color:#64748b;font-size:12px;margin-bottom:20px;}@media print{body{margin:20px;}}</style></head><body><h1>⚡ Отчёт по схеме «${escapeAttr(currentRoom)}»</h1><div class="meta">Дата: ${now}</div><h2>Общая информация</h2><table><tr><th>Параметр</th><th>Значение</th></tr><tr><td>Подстанций</td><td>${state.nodes.filter(n => n.type === 'substation').length}</td></tr><tr><td>ТП/КТП/СТП</td><td>${state.nodes.filter(n => ['transformer','ktp','stp'].includes(n.type)).length}</td></tr><tr><td>Опор</td><td>${state.nodes.filter(n => n.type === 'pole').length}</td></tr><tr><td>Потребителей</td><td>${state.nodes.filter(n => n.type === 'city').length}</td></tr><tr><td>Линий (участков)</td><td>${state.links.length}</td></tr><tr><td>Под напряжением</td><td class="ok">${en.nodes.size} / ${state.nodes.length}</td></tr><tr><td>Активных работ</td><td class="warn">${state.works.length}</td></tr></table>`;
  if(psOff.length > 0){ html += `<h2>Отключённые ПС</h2><table><tr><th>Название</th></tr>`; psOff.forEach(n => { html += `<tr><td class="danger">${escapeAttr(n.name)}</td></tr>`; }); html += `</table>`; }
  if(state.works.length > 0){
    html += `<h2>👷 Работы на линиях</h2><table><tr><th>Линия</th><th>Бригада</th><th>Описание</th><th>Срок</th></tr>`;
    state.works.forEach(w => {
      const link = findLink(w.linkId);
      const linkName = link ? (link.label || `${findNode(link.from.node)?.name || '?'} → ${findNode(link.to.node)?.name || '?'}`) : '—';
      html += `<tr><td>${escapeAttr(linkName)}</td><td class="warn">${escapeAttr(w.team)}</td><td>${escapeAttr(w.description || '—')}</td><td>${formatDateTime(w.until)}</td></tr>`;
    });
    html += `</table>`;
  }
  html += `<h2>Открытые рубильники</h2>`;
  if(allSwitches.length === 0) html += `<p class="ok">Все включены ✓</p>`;
  else { html += `<table><tr><th>Рубильник</th><th>НР</th><th>Линия</th><th>Время</th></tr>`; allSwitches.forEach(({link:l, sw}) => { const offTime = state.switchOffTimes[sw.id]; const duration = offTime ? formatDuration(Date.now() - offTime) : '—'; html += `<tr><td>${escapeAttr(sw.label || 'Без названия')}</td><td>${sw.isNR ? '<span class="warn">НР</span>' : ''}</td><td>${escapeAttr(l.label || '—')}</td><td class="danger">${duration}</td></tr>`; }); html += `</table>`; }
  html += `<h2>ПС без питания</h2>`;
  if(unpoweredPS.length === 0) html += `<p class="ok">Все под напряжением ✓</p>`;
  else { html += `<table><tr><th>Название</th></tr>`; unpoweredPS.forEach(n => html += `<tr><td class="danger">${escapeAttr(n.name)}</td></tr>`); html += `</table>`; }
  html += `<h2>ТП/КТП/СТП без питания</h2>`;
  if(unpoweredTP.length === 0) html += `<p class="ok">Все под напряжением ✓</p>`;
  else { html += `<table><tr><th>Название</th><th>Тип</th></tr>`; unpoweredTP.forEach(n => html += `<tr><td class="danger">${escapeAttr(n.name)}</td><td>${n.type.toUpperCase()}</td></tr>`); html += `</table>`; }
  html += `</body></html>`;
  const reportWindow = window.open('', '_blank');
  if(!reportWindow){ toast('Браузер заблокировал всплывающее окно'); return; }
  try {
    reportWindow.document.open();
    reportWindow.document.write(html);
    reportWindow.document.close();
    setTimeout(()=>{ try { reportWindow.print(); } catch(e) { console.error('Print error:', e); } }, 500);
  } catch(e) { toast('Ошибка создания отчёта: ' + e.message); console.error('Report error:', e); }
  closeDropdown();
});
