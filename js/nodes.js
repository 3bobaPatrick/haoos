/* =========================================================
УЗЛЫ
========================================================= */
const ELEMENT_SIZES = { substation:{w:320,h:62}, transformer:{w:130,h:70}, ktp:{w:130,h:70}, stp:{w:130,h:70}, bus:{w:200,h:24}, pole:{w:20,h:20}, bend:{w:14,h:14}, city:{w:100,h:70} };

function addNode(type, x, y, opts={}){
  const def = ELEMENT_TYPES[type];
  const isBus = type === 'substation';
  const isBusBar = type === 'bus';
  const isTpLike = ['transformer','ktp','stp'].includes(type);
  let ports = isBus ? (opts.ports || Array.from({length:10}, (_,i) => `Фидер ${i+1}`)) : (opts.ports || def.ports);
  const defaultFontSize = isTpLike ? 25 : (isBus ? 14 : 12);
  const node = {
    id:uid('n'), type, name:opts.name || def.label,
    x:Math.max(0,x), y:Math.max(0,y),
    width:opts.width || (isBus ? 320 : (isBusBar ? 200 : undefined)),
    height: opts.height || (isBusBar ? 24 : undefined),
    ports:ports.map(p => ({name:p})),
    inputPort:isTpLike ? (opts.inputPort || 'IN') : null,
    nameFontSize:opts.nameFontSize || defaultFontSize,
    subName: opts.subName || '',
    subNameFontSize: opts.subNameFontSize || 10,
    portsFontSize: opts.portsFontSize || (isBus ? 9 : 10),
    hasFault:false, faultOn:false,
    hasGround:false, groundOn:false,
    hasSurgeProtection: opts.hasSurgeProtection || false,
    customColor:opts.customColor || null,
    mainSwitchOn:isBus ? (opts.mainSwitchOn !== false) : null
  };
  state.nodes.push(node);
  renderNode(node);
  renderWires();
  if(!opts.skipSelect) selectNode(node.id);
  return node;
}

function renderNode(node){
  const def = ELEMENT_TYPES[node.type] || ELEMENT_TYPES.pole;
  const el = document.createElement('div'); el.dataset.id = node.id;
  const isTpLike = ['transformer','ktp','stp'].includes(node.type);
  const isSelected = state.selected.some(s => s.kind === 'node' && s.id === node.id);
  const isMulti = state.selected.length > 1 && isSelected;
  
  if(node.type === 'substation'){
    el.className = 'busbar' + (isSelected ? (isMulti ? ' multi-selected' : ' selected') : '');
    el.style.left = node.x + 'px'; el.style.top = node.y + 'px'; el.style.width = (node.width || 320) + 'px';
    if(node.customColor) el.style.borderColor = node.customColor;
    el.innerHTML = `
      <div class="bus-name" style="font-size:${node.nameFontSize||14}px;${node.customColor?'color:'+node.customColor:''}">${escapeAttr(node.name)}</div>
      <div class="bus-line" ${node.customColor?'style="background:'+node.customColor+'"':''}></div>
      <div class="main-switch-badge ${node.mainSwitchOn===false?'open':''}" title="${node.mainSwitchOn===false?'Главный рубильник: ОТКЛЮЧЁН':'Главный рубильник: ВКЛЮЧЁН'}">🔲</div>
    `;
    const msBadge = el.querySelector('.main-switch-badge');
    msBadge.addEventListener('mousedown', e => e.stopPropagation());
    msBadge.addEventListener('click', async e => {
      e.stopPropagation();
      if(!canSwitch()){ toast('Требуются права диспетчера или админа'); return; }
      const willOpen = node.mainSwitchOn !== false;
      const result = await showConfirmModal(
        willOpen ? `ОТКЛЮЧИТЬ главный рубильник ПС «${node.name}»?` : `Включить главный рубильник ПС «${node.name}»?`,
        willOpen ? 'Отключение ПС' : 'Включение ПС'
      );
      if(!result.ok) return;
      node.mainSwitchOn = !willOpen;
      renderNode(node); renderWires(); scheduleSave(); checkInfoPanelEvents();
      const trackTime = result.options.trackTime !== false;
      if(trackTime){
        if(!node.mainSwitchOn) state.switchOffTimes['PS:'+node.id] = Date.now();
        else delete state.switchOffTimes['PS:'+node.id];
        appendJournal({kind:'switch', text:`Главный рубильник ПС ${node.name}: ${node.mainSwitchOn?'включён':'ОТКЛЮЧЁН'} (${ROLE_LABELS[currentRole]})`});
      }
      playSound(node.mainSwitchOn ? 'switch_on' : 'switch_off');
      toast(node.mainSwitchOn ? 'ПС включена' : 'ПС ОТКЛЮЧЕНА');
    });
    const portsWrap = document.createElement('div'); portsWrap.className = 'bus-ports';
    const totalPorts = node.ports.length;
    const busWidth = node.width || 320;
    const minPortSpacing = 20;
    const maxPortSpacing = 60;
    let portSpacing = totalPorts > 1 ? (busWidth - 16) / (totalPorts - 1) : 0;
    portSpacing = Math.max(minPortSpacing, Math.min(maxPortSpacing, portSpacing));
    const totalWidth = (totalPorts - 1) * portSpacing;
    const startX = (busWidth - totalWidth) / 2;
    node.ports.forEach((port, idx) => {
      const dotWrap = document.createElement('div');
      const xPos = totalPorts > 1 ? startX + idx * portSpacing : busWidth / 2;
      dotWrap.style.cssText = `position:absolute; left:${xPos}px; transform:translateX(-50%); bottom:-18px; display:flex; flex-direction:column-reverse; align-items:center; gap:2px;`;
      const dot = document.createElement('div'); dot.className = 'bus-dot'; dot.dataset.port = port.name; dot.title = `${node.name} · ${port.name}`;
      dot.addEventListener('mousedown', e => e.stopPropagation());
      dot.addEventListener('click', e => { e.stopPropagation(); handlePortClick(node.id, port.name); });
      const label = document.createElement('div');
      label.style.cssText = `font-size:${node.portsFontSize || 9}px; color:var(--muted); white-space:nowrap; pointer-events:none;`;
      label.textContent = port.name;
      dotWrap.appendChild(dot); dotWrap.appendChild(label);
      portsWrap.appendChild(dotWrap);
    });
    el.appendChild(portsWrap);
    const rhE = document.createElement('div'); rhE.className = 'resize-handle e'; el.appendChild(rhE);
    rhE.addEventListener('mousedown', e => {
      if(!canEdit()) return; e.stopPropagation(); e.preventDefault();
      const sx = e.clientX, sw = el.offsetWidth, s = scale || 1;
      function mv(ev){ let nw = Math.max(60, sw + (ev.clientX - sx) / s); if(window.__snapOn) nw = Math.round(nw / 24) * 24; node.width = nw; el.style.width = nw + 'px'; rerenderBusPorts(node, el); renderWires(); }
      function up(){ document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); scheduleSave(); }
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
    });
    el.addEventListener('mousedown', e => {
      if(e.target.classList.contains('bus-dot') || e.target.classList.contains('resize-handle') || e.target.classList.contains('main-switch-badge')) return;
      startDrag(e, node, el);
    });
    el.addEventListener('click', e => {
      if(e.target.classList.contains('bus-dot') || e.target.classList.contains('main-switch-badge')) return;
      if(!e._dragMoved) handleSelectClick(e, {kind:'node', id:node.id});
    });
  } else if(node.type === 'bus'){
    el.className = 'busbar' + (isSelected ? (isMulti ? ' multi-selected' : ' selected') : '');
    el.style.left = node.x + 'px';
    el.style.top = node.y + 'px';
    el.style.width = (node.width || 200) + 'px';
    el.style.height = (node.height || 24) + 'px';
    el.style.borderRadius = '4px';
    if(node.customColor){
      el.style.borderColor = node.customColor;
      el.style.background = node.customColor + '20';
    }
    el.innerHTML = `
      <div class="bus-name" style="font-size:${node.nameFontSize||11}px; line-height:${node.height||24}px; top:0; left:8px; right:8px; text-align:center; ${node.customColor?'color:'+node.customColor:''}">${escapeAttr(node.name)}</div>
    `;
    const rhE = document.createElement('div');
    rhE.className = 'resize-handle e';
    el.appendChild(rhE);
    rhE.addEventListener('mousedown', e => {
      if(!canEdit()) return;
      e.stopPropagation();
      e.preventDefault();
      const sx = e.clientX, sw = el.offsetWidth, s = scale || 1;
      function mv(ev){
        let nw = Math.max(60, sw + (ev.clientX - sx) / s);
        if(window.__snapOn) nw = Math.round(nw / 24) * 24;
        node.width = nw;
        el.style.width = nw + 'px';
        const nameEl = el.querySelector('.bus-name');
        if(nameEl) nameEl.style.lineHeight = (node.height || 24) + 'px';
        renderWires();
      }
      function up(){
        document.removeEventListener('mousemove', mv);
        document.removeEventListener('mouseup', up);
        scheduleSave();
      }
      document.addEventListener('mousemove', mv);
      document.addEventListener('mouseup', up);
    });
    const rhS = document.createElement('div');
    rhS.className = 'resize-handle s';
    rhS.style.cssText = 'position:absolute; bottom:-4px; left:0; right:0; height:8px; cursor:ns-resize; background:transparent;';
    el.appendChild(rhS);
    rhS.addEventListener('mousedown', e => {
      if(!canEdit()) return;
      e.stopPropagation();
      e.preventDefault();
      const sy = e.clientY, sh = el.offsetHeight, s = scale || 1;
      function mv(ev){
        let nh = Math.max(12, sh + (ev.clientY - sy) / s);
        if(window.__snapOn) nh = Math.round(nh / 24) * 24;
        node.height = nh;
        el.style.height = nh + 'px';
        const nameEl = el.querySelector('.bus-name');
        if(nameEl) nameEl.style.lineHeight = nh + 'px';
        renderWires();
      }
      function up(){
        document.removeEventListener('mousemove', mv);
        document.removeEventListener('mouseup', up);
        scheduleSave();
      }
      document.addEventListener('mousemove', mv);
      document.addEventListener('mouseup', up);
    });
    el.addEventListener('mousedown', e => {
      if(e.target.classList.contains('resize-handle')) return;
      startDrag(e, node, el);
    });
    el.addEventListener('click', e => {
      if(e.target.classList.contains('resize-handle')) return;
      if(!e._dragMoved) handleSelectClick(e, {kind:'node', id:node.id});
    });
  } else if(isTpLike){
    const className = node.type === 'transformer' ? 'tp' : node.type;
    el.className = className + (isSelected ? (isMulti ? ' multi-selected' : ' selected') : '');
    el.style.left = node.x + 'px'; el.style.top = node.y + 'px';
    if(node.customColor) el.style.borderColor = node.customColor;
    const nameEl = document.createElement('div'); nameEl.className = 'tp-name';
    nameEl.style.fontSize = (node.nameFontSize || 25) + 'px';
    nameEl.style.marginBottom = node.subName ? '2px' : '0';
    if(node.customColor) nameEl.style.color = node.customColor;
    nameEl.textContent = node.name;
    let subNameEl = null;
    if(node.subName){
      subNameEl = document.createElement('div');
      subNameEl.className = 'tp-subname';
      subNameEl.style.fontSize = (node.subNameFontSize || 10) + 'px';
      subNameEl.style.color = node.customColor || 'var(--muted)';
      subNameEl.style.opacity = '0.85';
      subNameEl.style.maxWidth = '118px';
      subNameEl.style.overflow = 'hidden';
      subNameEl.style.textOverflow = 'ellipsis';
      subNameEl.style.whiteSpace = 'nowrap';
      subNameEl.style.lineHeight = '1.1';
      subNameEl.style.textAlign = 'center';
      subNameEl.textContent = node.subName;
      subNameEl.title = node.subName;
    }
    nameEl.addEventListener('dblclick', e => {
      e.stopPropagation();
      if(!canEdit()){ toast('Требуются права администратора'); return; }
      const inp = document.createElement('input'); inp.className = 'tp-name-input'; inp.value = node.name; inp.style.fontSize = (node.nameFontSize || 25) + 'px';
      nameEl.replaceWith(inp); inp.focus(); inp.select();
      const finish = ()=>{ node.name = inp.value || def.label; scheduleSave(); inp.replaceWith(nameEl); nameEl.textContent = node.name; };
      inp.addEventListener('blur', finish);
      inp.addEventListener('keydown', ev => { if(ev.key === 'Enter') inp.blur(); if(ev.key === 'Escape'){ inp.value = node.name; inp.blur(); } });
      inp.addEventListener('mousedown', ev => ev.stopPropagation());
    });
    nameEl.addEventListener('mousedown', e => e.stopPropagation());
    el.appendChild(nameEl);
    if(subNameEl){
      subNameEl.addEventListener('dblclick', e => {
        e.stopPropagation();
        if(!canSubName()){ toast('Требуются права'); return; }
        const inp = document.createElement('input');
        inp.className = 'tp-name-input';
        inp.value = node.subName || '';
        inp.style.fontSize = (node.subNameFontSize || 10) + 'px';
        inp.placeholder = 'Что обслуживает...';
        subNameEl.replaceWith(inp);
        inp.focus();
        inp.select();
        const finish = () => {
          node.subName = inp.value.trim();
          scheduleSave();
          nodeEl(node.id)?.remove();
          renderNode(node);
          renderWires();
        };
        inp.addEventListener('blur', finish);
        inp.addEventListener('keydown', ev => {
          if(ev.key === 'Enter') inp.blur();
          if(ev.key === 'Escape'){ inp.value = node.subName || ''; inp.blur(); }
        });
        inp.addEventListener('mousedown', ev => ev.stopPropagation());
      });
      subNameEl.addEventListener('mousedown', e => e.stopPropagation());
      subNameEl.style.cursor = 'text';
      el.appendChild(subNameEl);
    }
    // Бейдж грозозащиты в нижнем правом углу внутри ТП
    if (node.hasSurgeProtection) {
      const surgeBadge = document.createElement('div');
      surgeBadge.style.cssText = 'position:absolute; bottom:2px; right:4px; font-size:12px; cursor:default; pointer-events:none; opacity:0.9; z-index:6;';
      surgeBadge.textContent = '⚡';
      surgeBadge.title = 'Грозозащита установлена';
      el.appendChild(surgeBadge);
    }
    const sides = ['top','right','bottom','left'];
    node.ports.forEach((port, idx) => {
      const dot = document.createElement('div'); dot.className = 'tp-dot ' + sides[idx % 4] + (port.name === node.inputPort ? ' in' : '');
      dot.dataset.port = port.name; dot.title = `${node.name} · ${port.name}` + (port.name === node.inputPort ? ' (вход)' : '');
      dot.addEventListener('mousedown', e => e.stopPropagation());
      dot.addEventListener('click', e => { e.stopPropagation(); handlePortClick(node.id, port.name); });
      el.appendChild(dot);
    });
    el.addEventListener('mousedown', e => {
      if(e.target.tagName === 'INPUT' || e.target.classList.contains('tp-dot') || e.target.classList.contains('tp-name') || e.target.classList.contains('tp-subname')) return;
      startDrag(e, node, el);
    });
    el.addEventListener('click', e => {
      if(e.target.tagName === 'INPUT' || e.target.classList.contains('tp-name') || e.target.classList.contains('tp-subname')) return;
      if(!e._dragMoved) handleSelectClick(e, {kind:'node', id:node.id});
    });
  } else if(node.type === 'pole'){
    el.className = 'pole-el' + (isSelected ? (isMulti ? ' multi-selected' : ' selected') : '');
    el.style.left = node.x + 'px'; el.style.top = node.y + 'px';
    if(node.customColor) el.style.borderColor = node.customColor;
    const dot = document.createElement('div'); dot.className = 'pole-dot'; dot.dataset.port = 'Точка';
    dot.addEventListener('mousedown', e => e.stopPropagation());
    dot.addEventListener('click', e => { e.stopPropagation(); handlePortClick(node.id, 'Точка'); });
    el.appendChild(dot);
    el.addEventListener('mousedown', e => {
      if(e.target.classList.contains('pole-dot')) return;
      startDrag(e, node, el);
    });
    el.addEventListener('click', e => {
      if(e.target.classList.contains('pole-dot')) return;
      if(!e._dragMoved) handleSelectClick(e, {kind:'node', id:node.id});
    });
    el.addEventListener('dblclick', e => {
      e.stopPropagation();
      if(!canEdit()){ toast('Требуются права администратора'); return; }
      if(confirm(`Удалить «${node.name}»?`)){ playSound('delete'); deleteNode(node.id); }
    });
  } else if(node.type === 'bend'){
    el.className = 'bend-node' + (isSelected ? (isMulti ? ' multi-selected' : ' selected') : '');
    el.style.left = node.x + 'px'; el.style.top = node.y + 'px';
    el.title = 'Точка разрыва (клик — ответвление, двойной клик — объединить)';
    const dot = document.createElement('div'); dot.className = 'bend-dot'; dot.dataset.port = 'Точка';
    el.appendChild(dot);
    el.addEventListener('mousedown', e => {
      if(!canEdit()) return;
      e.stopPropagation();
      startDrag(e, node, el);
    });
    el.addEventListener('click', e => {
      if(!e._dragMoved){
        if(e.shiftKey){
          handleSelectClick(e, {kind:'node', id:node.id});
        } else {
          handlePortClick(node.id, 'Точка');
        }
      }
    });
    el.addEventListener('dblclick', e => {
      e.stopPropagation();
      if(!canEdit()){ toast('Требуются права администратора'); return; }
      if(confirm('Объединить линии в этой точке?')){
        mergeLinesAtBend(node.id);
      }
    });
  } else {
    el.className = 'node-el' + (isSelected ? (isMulti ? ' multi-selected' : ' selected') : '');
    el.style.left = node.x + 'px'; el.style.top = node.y + 'px';
    if(node.customColor) el.style.borderColor = node.customColor;
    const head = document.createElement('div'); head.className = 'node-head';
    head.innerHTML = `<span class="ico">${def.icon}</span>`;
    const inp = document.createElement('input'); inp.value = node.name;
    inp.disabled = !canEdit();
    inp.addEventListener('input', ()=>{ if(!canEdit()) return; node.name = inp.value; scheduleSave(); });
    inp.addEventListener('mousedown', e => e.stopPropagation());
    head.appendChild(inp); el.appendChild(head);
    const ports = document.createElement('div'); ports.className = 'ports';
    node.ports.forEach(p => {
      const row = document.createElement('div'); row.className = 'port';
      const dot = document.createElement('div'); dot.className = 'dot'; dot.dataset.port = p.name;
      dot.addEventListener('mousedown', e => e.stopPropagation());
      dot.addEventListener('click', e => { e.stopPropagation(); handlePortClick(node.id, p.name); });
      const lab = document.createElement('span'); lab.textContent = p.name; lab.style.fontSize = '10px'; lab.style.color = 'var(--muted)';
      row.appendChild(dot); row.appendChild(lab); ports.appendChild(row);
    });
    el.appendChild(ports);
    el.addEventListener('mousedown', e => {
      if(e.target.tagName === 'INPUT' || e.target.classList.contains('dot')) return;
      startDrag(e, node, el);
    });
    el.addEventListener('click', e => {
      if(e.target.tagName === 'INPUT') return;
      if(!e._dragMoved) handleSelectClick(e, {kind:'node', id:node.id});
    });
  }
  canvas.appendChild(el);
  renderNodeBadges(node, el);
  renderNoteBadge(node, el);
  return el;
}

/* =========================================================
ГРУППОВОЕ ВЫДЕЛЕНИЕ
========================================================= */
function handleSelectClick(e, item){
  if(e.shiftKey){
    const idx = state.selected.findIndex(s => s.kind === item.kind && s.id === item.id);
    if(idx >= 0) state.selected.splice(idx, 1);
    else state.selected.push(item);
    updateSelectionVisuals();
    renderInspector();
    updateInspectorVisibility();
  } else {
    state.selected = [item];
    updateSelectionVisuals();
    renderInspector();
    renderWires();
    updateInspectorVisibility();
  }
}
function updateSelectionVisuals(){
  document.querySelectorAll('.selected, .multi-selected').forEach(n => n.classList.remove('selected', 'multi-selected'));
  state.selected.forEach(s => {
    if(s.kind === 'node'){
      const el = nodeEl(s.id);
      if(el){
        if(state.selected.length > 1) el.classList.add('multi-selected');
        else el.classList.add('selected');
      }
    } else if(s.kind === 'text'){
      const el = canvas.querySelector(`.text-el[data-id="${s.id}"]`);
      if(el){
        if(state.selected.length > 1) el.classList.add('multi-selected');
        else el.classList.add('selected');
      }
    }
  });
  updateInspectorVisibility();
}
let rectSelect = null;
canvas.addEventListener('mousedown', e => {
  if(e.button !== 0) return;
  if(e.target.closest('.busbar, .tp, .ktp, .stp, .pole-el, .bend-node, .node-el, .text-el, .line-badge, .work-badge')) return;
  if(drawing.active || chain.active || textMode) return;
  const rect = canvasWrap.getBoundingClientRect();
  const s = scale || 1;
  const startX = (e.clientX - rect.left - panX) / s;
  const startY = (e.clientY - rect.top - panY) / s;
  rectSelect = { startX, startY, active:true };
  if(!e.shiftKey){
    state.selected = [];
    updateSelectionVisuals();
    renderInspector();
    updateInspectorVisibility();
  }
});
window.addEventListener('mousemove', e => {
  if(!rectSelect || !rectSelect.active) return;
  const rect = canvasWrap.getBoundingClientRect();
  const s = scale || 1;
  const curX = (e.clientX - rect.left - panX) / s;
  const curY = (e.clientY - rect.top - panY) / s;
  const x1 = Math.min(rectSelect.startX, curX), y1 = Math.min(rectSelect.startY, curY);
  const x2 = Math.max(rectSelect.startX, curX), y2 = Math.max(rectSelect.startY, curY);
  if(Math.abs(x2 - x1) > 5 || Math.abs(y2 - y1) > 5){
    selectionRect.style.display = 'block';
    selectionRect.style.left = (x1 * s + panX) + 'px';
    selectionRect.style.top = (y1 * s + panY) + 'px';
    selectionRect.style.width = ((x2 - x1) * s) + 'px';
    selectionRect.style.height = ((y2 - y1) * s) + 'px';
    rectSelect.x1 = x1; rectSelect.y1 = y1;
    rectSelect.x2 = x2; rectSelect.y2 = y2;
  }
});
window.addEventListener('mouseup', e => {
  if(!rectSelect || !rectSelect.active) return;
  selectionRect.style.display = 'none';
  if(rectSelect.x1 !== undefined){
    const x1 = rectSelect.x1, y1 = rectSelect.y1, x2 = rectSelect.x2, y2 = rectSelect.y2;
    state.nodes.forEach(n => {
      const size = ELEMENT_SIZES[n.type] || { w:100, h:70 };
      const cx = n.x + size.w / 2, cy = n.y + size.h / 2;
      if(cx >= x1 && cx <= x2 && cy >= y1 && cy <= y2){
        const item = { kind:'node', id:n.id };
        if(!state.selected.some(s => s.kind === item.kind && s.id === item.id)) state.selected.push(item);
      }
    });
    state.texts.forEach(t => {
      if(t.x >= x1 && t.x <= x2 && t.y >= y1 && t.y <= y2){
        const item = { kind:'text', id:t.id };
        if(!state.selected.some(s => s.kind === item.kind && s.id === item.id)) state.selected.push(item);
      }
    });
    updateSelectionVisuals();
    renderInspector();
    updateInspectorVisibility();
  }
  rectSelect = null;
});
function clearSelection(){ state.selected = []; updateSelectionVisuals(); renderInspector(); renderWires(); updateInspectorVisibility(); }
function selectNode(id){ clearPending(); state.selected = [{kind:'node', id}]; updateSelectionVisuals(); renderInspector(); renderWires(); updateInspectorVisibility(); }
function selectLink(id){ clearPending(); state.selected = [{kind:'link', id}]; updateSelectionVisuals(); renderInspector(); renderWires(); updateInspectorVisibility(); }
function selectText(id){ clearPending(); state.selected = [{kind:'text', id}]; updateSelectionVisuals(); renderTextInspector(id); renderWires(); updateInspectorVisibility(); }

function selectByType(type) {
  state.selected = state.nodes.filter(n => n.type === type).map(n => ({kind: 'node', id: n.id}));
  updateSelectionVisuals();
  renderInspector();
  updateInspectorVisibility();
  toast(`Выделено: ${state.selected.length} элементов типа ${type}`);
}

/* =========================================================
БАДЖИ
========================================================= */
function renderNoteBadge(node, el){
  if(!el) el = nodeEl(node.id); if(!el) return;
  el.querySelectorAll('.note-badge').forEach(b => b.remove());
  if(state.notes[node.id]){
    const badge = document.createElement('div'); badge.className = 'note-badge'; badge.textContent = '📝';
    badge.title = 'Примечание: ' + state.notes[node.id];
    badge.addEventListener('click', e => { e.stopPropagation(); selectNode(node.id); });
    el.appendChild(badge);
  }
}
function rerenderBusPorts(node, el){
  const portsWrap = el.querySelector('.bus-ports'); if(!portsWrap) return; portsWrap.innerHTML = '';
  const totalPorts = node.ports.length;
  const busWidth = node.width || 320;
  const minPortSpacing = 20;
  const maxPortSpacing = 60;
  let portSpacing = totalPorts > 1 ? (busWidth - 16) / (totalPorts - 1) : 0;
  portSpacing = Math.max(minPortSpacing, Math.min(maxPortSpacing, portSpacing));
  const totalWidth = (totalPorts - 1) * portSpacing;
  const startX = (busWidth - totalWidth) / 2;
  node.ports.forEach((port, idx) => {
    const dotWrap = document.createElement('div');
    let xPos = totalPorts > 1 ? startX + idx * portSpacing : busWidth / 2;
    if(window.__snapOn){ xPos = Math.round(xPos / 24) * 24; xPos = Math.max(10, Math.min(busWidth - 10, xPos)); }
    dotWrap.style.cssText = `position:absolute; left:${xPos}px; transform:translateX(-50%); bottom:-18px; display:flex; flex-direction:column-reverse; align-items:center; gap:2px;`;
    const dot = document.createElement('div'); dot.className = 'bus-dot'; dot.dataset.port = port.name;
    dot.addEventListener('mousedown', e => e.stopPropagation());
    dot.addEventListener('click', e => { e.stopPropagation(); handlePortClick(node.id, port.name); });
    const label = document.createElement('div');
    label.style.cssText = `font-size:${node.portsFontSize || 9}px; color:var(--muted); white-space:nowrap; pointer-events:none;`;
    label.textContent = port.name;
    dotWrap.appendChild(dot); dotWrap.appendChild(label);
    portsWrap.appendChild(dotWrap);
  });
}
function renderNodeBadges(node, el){
  if(!el) el = nodeEl(node.id); if(!el) return;
  el.querySelectorAll('.node-badge').forEach(b => b.remove());
  if(node.hasFault){
    const b = document.createElement('div'); b.className = 'node-badge fault' + (node.faultOn ? ' active' : ''); b.textContent = '💥';
    b.addEventListener('mousedown', e => e.stopPropagation());
    b.addEventListener('click', e => {
      e.stopPropagation();
      if(!canFaultTP()){ toast('Требуются права для КЗ на ТП'); return; }
      node.faultOn = !node.faultOn; b.classList.toggle('active', node.faultOn); renderWires(); scheduleSave(); playSound('fault');
      appendJournal({kind:'fault', text:`КЗ на ${node.name}: ${node.faultOn?'ЗАФИКСИРОВАНО':'снято'} (${ROLE_LABELS[currentRole]})`});
    });
    el.appendChild(b);
  }
  if(node.hasGround){
    const b = document.createElement('div'); b.className = 'node-badge ground' + (node.groundOn ? ' active' : ''); b.textContent = '⏚';
    b.addEventListener('mousedown', e => e.stopPropagation());
    b.addEventListener('click', e => {
      e.stopPropagation();
      if(!canGroundTP()){ toast('Требуются права для заземления на ТП'); return; }
      node.groundOn = !node.groundOn; b.classList.toggle('active', node.groundOn); renderWires(); scheduleSave(); playSound('ground');
      appendJournal({kind:'ground', text:`Заземление на ${node.name}: ${node.groundOn?'ВКЛЮЧЕНО':'отключено'} (${ROLE_LABELS[currentRole]})`});
    });
    el.appendChild(b);
  }
}

function startDrag(e, obj, el){
  if(!canEdit()) return;
  e.stopPropagation();
  const isPartOfSelection = state.selected.some(s => s.kind === 'node' && s.id === obj.id);
  const isGroupDrag = isPartOfSelection && state.selected.length > 1;
  let groupOffsets = [];
  if(isGroupDrag){
    state.selected.forEach(s => {
      if(s.kind === 'node'){
        const node = findNode(s.id);
        if(node){
          groupOffsets.push({ node: node, dx: node.x - obj.x, dy: node.y - obj.y });
        }
      } else if(s.kind === 'text'){
        const text = findText(s.id);
        if(text){
          groupOffsets.push({ text: text, dx: text.x - obj.x, dy: text.y - obj.y });
        }
      }
    });
  }
  const sx = e.clientX, sy = e.clientY, ox = obj.x, oy = obj.y, s = scale || 1;
  let moved = false;
  const isPole = obj.type === 'pole' || obj.type === 'bend';
  function mv(ev){
    const dx = (ev.clientX - sx) / s, dy = (ev.clientY - sy) / s;
    if(Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
    let nx = Math.max(0, ox + dx), ny = Math.max(0, oy + dy);
    if(window.__snapOn){
      if(isPole){
        nx = Math.max(0, Math.round((nx + 10) / 24) * 24 - 10);
        ny = Math.max(0, Math.round((ny + 10) / 24) * 24 - 10);
      } else {
        nx = Math.round(nx / 24) * 24;
        ny = Math.round(ny / 24) * 24;
      }
    }
    obj.x = nx;
    obj.y = ny;
    el.style.left = obj.x + 'px';
    el.style.top = obj.y + 'px';
    if(isGroupDrag){
      groupOffsets.forEach(offset => {
        if(offset.node && offset.node.id !== obj.id){
          offset.node.x = nx + offset.dx;
          offset.node.y = ny + offset.dy;
          const nodeEl = document.querySelector(`[data-id="${offset.node.id}"]`);
          if(nodeEl){
            nodeEl.style.left = offset.node.x + 'px';
            nodeEl.style.top = offset.node.y + 'px';
          }
        } else if(offset.text){
          offset.text.x = nx + offset.dx;
          offset.text.y = ny + offset.dy;
          const textEl = document.querySelector(`.text-el[data-id="${offset.text.id}"]`);
          if(textEl){
            textEl.style.left = offset.text.x + 'px';
            textEl.style.top = offset.text.y + 'px';
          }
        }
      });
    }
    renderWiresThrottled();
  }
  function up(ev){
    document.removeEventListener('mousemove', mv);
    document.removeEventListener('mouseup', up);
    el._dragMoved = moved;
    if(moved) scheduleSave();
    setTimeout(()=>{ el._dragMoved = false; }, 50);
  }
  document.addEventListener('mousemove', mv);
  document.addEventListener('mouseup', up);
}
