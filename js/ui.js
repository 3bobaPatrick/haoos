/* =========================================================
МОДАЛКИ
========================================================= */
if($('#btn-help')) $('#btn-help').addEventListener('click', ()=>{ const h=$('#help-modal'); if(h) h.classList.add('on'); closeDropdown(); });
if($('#help-close')) $('#help-close').addEventListener('click', ()=>{ const h=$('#help-modal'); if(h) h.classList.remove('on'); });
const hm = $('#help-modal');
if(hm) hm.addEventListener('click', e => { if(e.target.id === 'help-modal') hm.classList.remove('on'); });

/* =========================================================
МЕНЮ
========================================================= */
function closeDropdown(){ const dm = $('#dropdown-menu'); if(dm) dm.classList.remove('show'); }
if($('#btn-menu')) $('#btn-menu').addEventListener('click', e => { e.stopPropagation(); const dm = $('#dropdown-menu'); if(dm) dm.classList.toggle('show'); });
document.addEventListener('click', e => { if(!e.target.closest('.dropdown')) closeDropdown(); });

/* =========================================================
ИНФОПАНЕЛЬ
========================================================= */
const rightColumn = $('#right-column');
const infoPanelToggle = $('#info-panel-toggle');
let infoPanelPinned = false;
if(infoPanelToggle) infoPanelToggle.addEventListener('click', () => {
  if (!rightColumn) return;
  if (rightColumn.classList.contains('collapsed') || rightColumn.classList.contains('auto-hidden')) {
    rightColumn.classList.remove('collapsed');
    rightColumn.classList.remove('auto-hidden');
    infoPanelPinned = true;
    infoPanelToggle.title = 'Свернуть инфопанель';
    infoPanelToggle.classList.remove('panel-closed');
    infoPanelToggle.classList.add('panel-open');
    infoPanelToggle.style.right = '260px';
  } else {
    rightColumn.classList.add('collapsed');
    infoPanelPinned = false;
    infoPanelToggle.title = 'Развернуть инфопанель';
    infoPanelToggle.classList.remove('panel-open');
    infoPanelToggle.classList.add('panel-closed');
    infoPanelToggle.style.right = '0px';
  }
});

// 🔴 ИСПРАВЛЕННАЯ ФУНКЦИЯ — всегда обновляет позицию кнопки
function checkInfoPanelEvents() {
  if(!rightColumn || !infoPanelToggle) return;
  const en = energizedSet();
  const hasOpenSwitches = state.links.some(l => l.switches && l.switches.some(sw => !sw.on && state.switchTrackEnabled[sw.id]));
  const hasUnpowered = state.nodes.some(n => (n.type === 'substation' || ['transformer','ktp','stp'].includes(n.type)) && !en.nodes.has(n.id));
  const hasPSOff = state.nodes.some(n => n.type === 'substation' && n.mainSwitchOn === false);
  const hasActiveWorks = state.works.some(w => !w.until || new Date(w.until) > new Date());
  const hasEvents = hasOpenSwitches || hasUnpowered || hasPSOff || hasActiveWorks;
  
  // ✅ ВСЕГДА обновляем позицию кнопки
  if (hasEvents || infoPanelPinned) {
    rightColumn.classList.remove('collapsed');
    rightColumn.classList.remove('auto-hidden');
    infoPanelToggle.classList.remove('panel-closed');
    infoPanelToggle.classList.add('panel-open');
    infoPanelToggle.style.right = '260px';
  } else {
    rightColumn.classList.add('auto-hidden');
    infoPanelToggle.classList.remove('panel-open');
    infoPanelToggle.classList.add('panel-closed');
    infoPanelToggle.style.right = '0px';
  }
  updateInfoPanel();
}

function updateInfoPanel(){
  const body = $('#ip-body'); if(!body) return;
  const en = energizedSet(), now = Date.now();
  const allOpenSwitches = [];
  state.links.forEach(l => {
    if(!l.switches) return;
    l.switches.forEach(sw => {
      if(!sw.on && state.switchTrackEnabled[sw.id]){
        allOpenSwitches.push({link:l, sw:sw});
      }
    });
  });
  const psOff = state.nodes.filter(n => n.type === 'substation' && n.mainSwitchOn === false);
  const unpoweredPS = state.nodes.filter(n => n.type === 'substation' && !en.nodes.has(n.id));
  const unpoweredTP = state.nodes.filter(n => ['transformer','ktp','stp'].includes(n.type) && !en.nodes.has(n.id));
  let html = '';
  html += `<div class="ip-section"><div class="ip-section-title">Отключённые ПС <span class="ip-counter">${psOff.length}</span></div>`;
  if(psOff.length === 0) html += `<div class="ip-empty">Все ПС включены ✓</div>`;
  else psOff.forEach(n => {
    const offTime = state.switchOffTimes['PS:' + n.id];
    html += `<div class="ip-item danger"><div class="ip-name">⚡ ${escapeAttr(n.name)}</div><div class="ip-meta">${offTime ? 'Отключена: <b data-switch-time="PS:' + n.id + '" data-off-time="' + offTime + '">' + formatDuration(now - offTime) + '</b>' : 'Главный рубильник ОТКЛЮЧЁН'}</div></div>`;
  });
  html += `</div>`;
  const activeWorks = state.works.filter(w => !w.until || new Date(w.until) > new Date());
  html += `<div class="ip-section"><div class="ip-section-title">👷 Работы на линиях <span class="ip-counter" style="background:var(--warn);">${activeWorks.length}</span></div>`;
  if(activeWorks.length === 0) html += `<div class="ip-empty">Нет активных работ ✓</div>`;
  else activeWorks.forEach(w => {
    const link = findLink(w.linkId);
    const linkLabel = link ? (link.label || `${findNode(link.from.node)?.name || '?'} → ${findNode(link.to.node)?.name || '?'}`) : '—';
    html += `<div class="ip-item work"><div class="ip-name">👷 ${escapeAttr(w.team)}</div><div class="ip-meta">Линия: ${escapeAttr(linkLabel)}</div><div class="ip-meta">${escapeAttr(w.description || '')}</div><div class="ip-meta">До: <b>${formatDateTime(w.until)}</b></div></div>`;
  });
  html += `</div>`;
  html += `<div class="ip-section"><div class="ip-section-title">Открытые рубильники <span class="ip-counter">${allOpenSwitches.length}</span></div>`;
  if(allOpenSwitches.length === 0) html += `<div class="ip-empty">Все учтённые рубильники включены ✓</div>`;
  else allOpenSwitches.forEach(({link:l, sw}) => {
    const fromNode = findNode(l.from.node), toNode = findNode(l.to.node);
    const label = sw.label || l.label || `${fromNode?.name || '?'} → ${toNode?.name || '?'}`;
    const offTime = state.switchOffTimes[sw.id];
    const nrMark = sw.isNR ? ' <span style="color:#ef4444;font-weight:700;">[НР]</span>' : '';
    html += `<div class="ip-item danger"><div class="ip-name">⚠ ${escapeAttr(label)}${nrMark}</div><div class="ip-meta">Отключён: <b data-switch-time="${sw.id}" data-off-time="${offTime || 0}">${offTime ? formatDuration(now - offTime) : 'только что'}</b></div></div>`;
  });
  html += `</div>`;
  html += `<div class="ip-section"><div class="ip-section-title">ПС без питания <span class="ip-counter">${unpoweredPS.length}</span></div>`;
  if(unpoweredPS.length === 0) html += `<div class="ip-empty">Все под напряжением ✓</div>`;
  else unpoweredPS.forEach(n => { html += `<div class="ip-item warn"><div class="ip-name">⚡ ${escapeAttr(n.name)}</div><div class="ip-meta">Нет питания</div></div>`; });
  html += `</div>`;
  html += `<div class="ip-section"><div class="ip-section-title">ТП/КТП/СТП без питания <span class="ip-counter">${unpoweredTP.length}</span></div>`;
  if(unpoweredTP.length === 0) html += `<div class="ip-empty">Все под напряжением ✓</div>`;
  else unpoweredTP.forEach(n => { html += `<div class="ip-item warn"><div class="ip-name">🔌 ${escapeAttr(n.name)}</div><div class="ip-meta">Нет питания</div></div>`; });
  html += `</div>`;
  body.innerHTML = html;
}
setInterval(()=>{
  const now = Date.now();
  document.querySelectorAll('[data-switch-time]').forEach(el => {
    const offTime = parseInt(el.dataset.offTime, 10);
    if(offTime > 0) el.textContent = formatDuration(now - offTime);
  });
}, 1000);


/* =========================================================
РОЛИ
========================================================= */
const roleBadge = $('#role-badge');
const currentUserDisplay = $('#current-user-display');
function updateRoleBadge(){
  if(roleBadge){
    roleBadge.textContent = ROLE_LABELS[currentRole] || '—';
    roleBadge.className = 'role-badge ' + (currentRole || 'viewer');
  }
  if(currentUserDisplay) currentUserDisplay.textContent = currentUser || 'Не авторизован';
}
function updateUIForRole(){
  buildPalette();
  const btnText = $('#btn-add-text');
  if(btnText){ btnText.disabled = !canEdit(); btnText.classList.toggle('disabled', !canEdit()); }
  ['#btn-room-new', '#btn-room-rename', '#btn-room-delete'].forEach(sel => { const btn = $(sel); if(btn){ btn.disabled = !canEdit(); btn.classList.toggle('disabled', !canEdit()); } });
  const editOnlyMenu = ['btn-chain', 'btn-draw-line', 'btn-demo', 'btn-export', 'btn-import', 'btn-png', 'btn-report', 'btn-snap', 'btn-admin-panel', 'btn-canvas-size'];
  editOnlyMenu.forEach(id => { const item = $('#' + id); if(item) item.classList.toggle('disabled', !canEdit()); });
}
function applyRole(){
  updateRoleBadge();
  clearPermissionCache();
  const rs = $('#role-select');
  if(rs) rs.value = currentRole;
  if(isViewer()){
    drawing.active = false; if(drawBanner) drawBanner.classList.remove('on'); const bdl = $('#btn-draw-line'); if(bdl) bdl.classList.remove('primary');
    chain.active = false; chain.lastNode = null; chain.lastPort = null; const bc = $('#btn-chain'); if(bc) bc.classList.remove('primary');
    clearPending();
  }
  updateUIForRole();
  flowPaths.clear();
  renderWires();
}
if($('#role-select')) $('#role-select').addEventListener('change', async ()=>{
  const rs = $('#role-select');
  if(!rs) return;
  const newRole = rs.value;
  if(newRole === currentRole) return;
  if(newRole === 'admin'){
    const ok = await showPasswordModal();
    if(!ok){ rs.value = currentRole; return; }
  }
  currentRole = newRole;
  localStorage.setItem('gb_role', currentRole);
  applyRole();
  toast('Роль: ' + ROLE_LABELS[currentRole]);
  appendJournal({kind:'role', text:'Роль: ' + ROLE_LABELS[currentRole]});
});


/* =========================================================
АВТО-ОТКРЫТИЕ ИНСПЕКТОРА
========================================================= */
function updateInspectorVisibility() {
  const im = $('#inspector-modal');
  if (!im) return;
  if (state.selected.length === 0) {
    if (!panelsState.inspectorPinned) closeInspector();
  } else {
    openInspector();
    panelsState.inspectorPinned = false;
  }
}

/* =========================================================
ПОДМЕНЮ
========================================================= */
function closeAllSubmenus() {
  document.querySelectorAll('.dropdown-content .submenu-group.open').forEach(g => { g.classList.remove('open'); });
}
document.querySelectorAll('.submenu-trigger').forEach(trigger => {
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const group = trigger.parentElement;
    const wasOpen = group.classList.contains('open');
    const siblings = group.parentElement.querySelectorAll(':scope > .submenu-group.open');
    siblings.forEach(s => { if (s !== group) s.classList.remove('open'); });
    group.classList.toggle('open', !wasOpen);
  });
});
document.addEventListener('click', (e) => { if (!e.target.closest('.dropdown')) closeAllSubmenus(); });
document.querySelectorAll('.submenu-content').forEach(content => { content.addEventListener('click', (e) => e.stopPropagation()); });

/* =========================================================
ГРАНИЦЫ КАРТЫ
========================================================= */
let showCanvasBorder = localStorage.getItem('gb_show_border') !== '0';
function applyCanvasBorder() {
  const border = $('#canvas-border');
  const stateLabel = $('#border-state');
  if (border) {
    if (showCanvasBorder) border.classList.remove('hidden');
    else border.classList.add('hidden');
  }
  if (stateLabel) stateLabel.textContent = showCanvasBorder ? 'ВКЛ' : 'ВЫКЛ';
  updateCanvasBorderSize();
}
function updateCanvasBorderSize() {
  const border = $('#canvas-border');
  const label = $('#canvas-border-label');
  if (!border) return;
  border.style.width = canvasWidth + 'px';
  border.style.height = canvasHeight + 'px';
  if (label) label.textContent = `${canvasWidth} × ${canvasHeight} px`;
}
if ($('#btn-show-border')) {
  $('#btn-show-border').addEventListener('click', () => {
    showCanvasBorder = !showCanvasBorder;
    localStorage.setItem('gb_show_border', showCanvasBorder ? '1' : '0');
    applyCanvasBorder();
    toast('Границы карты: ' + (showCanvasBorder ? 'ВКЛ' : 'ВЫКЛ'));
    closeDropdown();
    closeAllSubmenus();
  });
}

/* =========================================================
РАЗМЕР КАРТЫ КОМНАТЫ
========================================================= */
let canvasWidth = 3200;
let canvasHeight = 2000;
function loadCanvasSize(roomId) {
  canvasWidth = parseInt(localStorage.getItem('gb_canvas_w_' + roomId)) || 3200;
  canvasHeight = parseInt(localStorage.getItem('gb_canvas_h_' + roomId)) || 2000;
}
function applyCanvasSize() {
  const canvas = $('#canvas');
  if (!canvas) return;
  canvas.style.width = canvasWidth + 'px';
  canvas.style.height = canvasHeight + 'px';
  window.CANVAS_W = canvasWidth;
  window.CANVAS_H = canvasHeight;
  CANVAS_W = canvasWidth;
  CANVAS_H = canvasHeight;
  updateCanvasBorderSize();
  updateMinimap();
}
function setCanvasSize(w, h) {
  w = Math.max(1000, Math.min(10000, parseInt(w) || 3200));
  h = Math.max(1000, Math.min(10000, parseInt(h) || 2000));
  canvasWidth = w;
  canvasHeight = h;
  localStorage.setItem('gb_canvas_w_' + currentRoom, w);
  localStorage.setItem('gb_canvas_h_' + currentRoom, h);
  applyCanvasSize();
  toast(`Размер карты: ${w} × ${h} px`);
  scheduleSave();
}

/* =========================================================
МОДАЛЬНОЕ ОКНО РАЗМЕРА КАРТЫ
========================================================= */
const canvasSizeModal = $('#canvas-size-modal');
function openCanvasSizeModal() {
  if (!canvasSizeModal) return;
  const wInput = $('#canvas-width-modal');
  const hInput = $('#canvas-height-modal');
  const currentSize = $('#current-canvas-size');
  const currentRoomEl = $('#current-room-name');
  if (wInput) wInput.value = canvasWidth;
  if (hInput) hInput.value = canvasHeight;
  if (currentSize) currentSize.textContent = `${canvasWidth} × ${canvasHeight} px`;
  if (currentRoomEl) {
    const activeTab = document.querySelector('.room-tab.active');
    currentRoomEl.textContent = activeTab ? activeTab.textContent : currentRoom;
  }
  document.querySelectorAll('.canvas-preset-btn').forEach(btn => {
    const w = parseInt(btn.dataset.w);
    const h = parseInt(btn.dataset.h);
    if (w === canvasWidth && h === canvasHeight) btn.classList.add('active-preset');
    else btn.classList.remove('active-preset');
  });
  canvasSizeModal.classList.add('on');
  closeDropdown();
  closeAllSubmenus();
  setTimeout(() => { if(wInput) wInput.focus(); }, 100);
}
function closeCanvasSizeModal() { if (canvasSizeModal) canvasSizeModal.classList.remove('on'); }
function applyCanvasSizeFromModal() {
  const wInput = $('#canvas-width-modal');
  const hInput = $('#canvas-height-modal');
  const w = parseInt(wInput?.value) || 3200;
  const h = parseInt(hInput?.value) || 2000;
  if (w < 1000 || w > 10000 || h < 1000 || h > 10000) { toast('Размер должен быть от 1000 до 10000 px'); return; }
  setCanvasSize(w, h);
  closeCanvasSizeModal();
}
if ($('#btn-canvas-size')) {
  $('#btn-canvas-size').addEventListener('click', () => {
    if (!canEdit()) { toast('Требуются права администратора'); return; }
    openCanvasSizeModal();
  });
}
if ($('#canvas-size-close')) $('#canvas-size-close').addEventListener('click', closeCanvasSizeModal);
if ($('#canvas-size-cancel')) $('#canvas-size-cancel').addEventListener('click', closeCanvasSizeModal);
if (canvasSizeModal) { canvasSizeModal.addEventListener('click', (e) => { if (e.target === canvasSizeModal) closeCanvasSizeModal(); }); }
if ($('#canvas-size-apply')) { $('#canvas-size-apply').addEventListener('click', applyCanvasSizeFromModal); }
document.querySelectorAll('.canvas-preset-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const w = parseInt(btn.dataset.w);
    const h = parseInt(btn.dataset.h);
    const wInput = $('#canvas-width-modal');
    const hInput = $('#canvas-height-modal');
    if (wInput) wInput.value = w;
    if (hInput) hInput.value = h;
    document.querySelectorAll('.canvas-preset-btn').forEach(b => b.classList.remove('active-preset'));
    btn.classList.add('active-preset');
    if (canEdit()) { setCanvasSize(w, h); closeCanvasSizeModal(); }
    else { toast('Требуются права администратора'); }
  });
});
['#canvas-width-modal', '#canvas-height-modal'].forEach(sel => {
  const input = $(sel);
  if (input) {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); applyCanvasSizeFromModal(); }
    });
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && canvasSizeModal?.classList.contains('on')) closeCanvasSizeModal();
});
