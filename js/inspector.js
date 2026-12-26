/* =========================================================
ИНСПЕКТОР
========================================================= */
const inspectorBody = $('#inspector-body');
function renderConnectionsList(nodeId){
  const links = state.links.filter(l => l.from.node === nodeId || l.to.node === nodeId);
  if(!links.length) return `<div class="muted" style="margin-top:6px">Связей нет.</div>`;
  const canDel = canEdit();
  let html = `<div class="field"><label>Связи (${links.length})</label><div class="conn-list">`;
  links.forEach(l => {
    const fromNode = findNode(l.from.node), toNode = findNode(l.to.node);
    const fromLabel = `${fromNode?.name || '?'}.${l.from.port}`;
    const toLabel = `${toNode?.name || '?'}.${l.to.port}`;
    html += `<div class="conn-item"><span class="conn-text">${escapeAttr(fromLabel)} → ${escapeAttr(toLabel)}${l.label ? ' «' + escapeAttr(l.label) + '»' : ''}</span><button class="conn-del btn small danger" data-link-id="${l.id}" ${canDel ? '' : 'disabled'}>✕</button></div>`;
  });
  return html + `</div></div>`;
}
function bindConnectionDeleteHandlers(){
  inspectorBody.querySelectorAll('.conn-del').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      if(!canEdit()){ toast('Требуются права администратора'); return; }
      if(confirm('Удалить связь?')){ deleteLink(btn.dataset.linkId); if(state.selected.some(s => s.kind === 'node')) renderInspector(); }
    });
  });
}
function renderTextInspector(id){
  const t = findText(id); if(!t) return clearSelection();
  const canE = canEdit();
  const disabled = canE ? '' : 'disabled';
  inspectorBody.className = '';
  inspectorBody.innerHTML = `<div class="field ${canE?'':'readonly'}"><label>Текст</label><textarea id="t-text" rows="3" ${disabled}>${escapeAttr(t.text)}</textarea></div><div class="field ${canE?'':'readonly'}"><label>Размер шрифта</label><input id="t-size" type="number" min="8" max="72" value="${t.fontSize}" ${disabled}></div><div class="field ${canE?'':'readonly'}"><label>Цвет</label><input id="t-color" type="color" value="${t.color}" ${disabled} style="height:40px;"></div><button class="btn danger" id="t-del" style="width:100%;margin-top:8px" ${disabled}>Удалить</button>`;
  const tt = $('#t-text'); if(tt) tt.addEventListener('input', e => { if(!canEdit()) return; t.text = e.target.value; renderTexts(); scheduleSave(); });
  const ts = $('#t-size'); if(ts) ts.addEventListener('change', e => { if(!canEdit()) return; t.fontSize = Math.max(8, Math.min(72, parseInt(e.target.value, 10) || 14)); renderTexts(); scheduleSave(); });
  const tc = $('#t-color'); if(tc) tc.addEventListener('input', e => { if(!canEdit()) return; t.color = e.target.value; renderTexts(); scheduleSave(); });
  const td = $('#t-del'); if(td) td.addEventListener('click', ()=>{ if(!canEdit()) return; deleteText(id); });
}
function renderMultiInspector(){
  const nodes = state.selected.filter(s => s.kind === 'node').map(s => findNode(s.id)).filter(Boolean);
  const links = state.selected.filter(s => s.kind === 'link').map(s => findLink(s.id)).filter(Boolean);
  const texts = state.selected.filter(s => s.kind === 'text').map(s => findText(s.id)).filter(Boolean);
  inspectorBody.className = '';
  let html = `<div class="multi-info"><div class="mi-title">🔷 Групповое выделение: ${state.selected.length}</div><div class="mi-list">`;
  nodes.forEach(n => { html += `<div>• ${ELEMENT_TYPES[n.type]?.icon || ''} ${escapeAttr(n.name)}</div>`; });
  links.forEach(l => { html += `<div>• 🔗 ${escapeAttr(l.label || 'Линия')}</div>`; });
  texts.forEach(t => { html += `<div>• 🔤 ${escapeAttr(t.text.substring(0, 30))}</div>`; });
  html += `</div></div>`;
  const canE = canEdit();
  const disabled = canE ? '' : 'disabled';
  if(nodes.length > 0){
    const allSameFont = nodes.every(n => n.nameFontSize === nodes[0].nameFontSize);
    const allSameColor = nodes.every(n => (n.customColor || '') === (nodes[0].customColor || ''));
    html += `<h3 style="font-size:12px; color:var(--accent); margin:10px 0 6px;">Узлы (${nodes.length})</h3>`;
    html += `<div class="field ${canE?'':'readonly'}"><label>Размер шрифта ${allSameFont ? '' : '<span class="muted">(разный)</span>'}</label><input id="mi-font" type="number" min="8" max="72" value="${allSameFont ? nodes[0].nameFontSize : ''}" placeholder="—" ${disabled}></div>`;
    html += `<div class="field ${canE?'':'readonly'}"><label>Цвет ${allSameColor ? '' : '<span class="muted">(разный)</span>'}</label><div class="color-row"><input id="mi-color" type="color" value="${allSameColor ? (nodes[0].customColor || '#38bdf8') : '#38bdf8'}" ${disabled}><button class="btn small" id="mi-color-reset" ${disabled}>Сброс</button></div></div>`;
  }
  if(links.length > 0){
    const allSameVolt = links.every(l => l.voltage === links[0].voltage);
    const allSameColor = links.every(l => (l.customColor || '') === (links[0].customColor || ''));
    html += `<h3 style="font-size:12px; color:var(--accent); margin:10px 0 6px;">Линии (${links.length})</h3>`;
    html += `<div class="field ${canE?'':'readonly'}"><label>Напряжение ${allSameVolt ? '' : '<span class="muted">(разное)</span>'}</label><select id="mi-volt" ${disabled}><option value="">—</option>${Object.entries(VOLTAGE_CLASSES).map(([k, v]) => `<option value="${k}" ${allSameVolt && links[0].voltage === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></div>`;
    html += `<div class="field ${canE?'':'readonly'}"><label>Цвет ${allSameColor ? '' : '<span class="muted">(разный)</span>'}</label><div class="color-row"><input id="mi-line-color" type="color" value="${allSameColor ? (links[0].customColor || '#22c55e') : '#22c55e'}" ${disabled}><button class="btn small" id="mi-line-color-reset" ${disabled}>Сброс</button></div></div>`;
  }
  html += `<button class="btn danger" id="mi-del-all" style="width:100%;margin-top:12px" ${disabled}>Удалить всё (${state.selected.length})</button>`;
  inspectorBody.innerHTML = html;
  if(canE){
    if(nodes.length > 0){
      const mf = $('#mi-font');
      if(mf) mf.addEventListener('change', e => {
        const val = parseInt(e.target.value, 10);
        if(!val) return;
        nodes.forEach(n => { n.nameFontSize = Math.max(8, Math.min(72, val)); });
        nodes.forEach(n => {
          const el = nodeEl(n.id);
          const busName = el?.querySelector('.bus-name'); if(busName) busName.style.fontSize = n.nameFontSize + 'px';
          const nameEl = el?.querySelector('.tp-name'); if(nameEl) nameEl.style.fontSize = n.nameFontSize + 'px';
        });
        scheduleSave();
        renderMultiInspector();
      });
      const mc = $('#mi-color');
      if(mc) mc.addEventListener('input', e => {
        nodes.forEach(n => { n.customColor = e.target.value; });
        nodes.forEach(n => {
          const el = nodeEl(n.id);
          if(el){ el.style.borderColor = n.customColor; }
          const busName = el?.querySelector('.bus-name'); if(busName) busName.style.color = n.customColor;
          const busLine = el?.querySelector('.bus-line'); if(busLine) busLine.style.background = n.customColor;
          const tpName = el?.querySelector('.tp-name'); if(tpName) tpName.style.color = n.customColor;
        });
        renderWires(); scheduleSave();
      });
      const mcr = $('#mi-color-reset');
      if(mcr) mcr.addEventListener('click', ()=>{
        nodes.forEach(n => { n.customColor = null; });
        nodes.forEach(n => {
          const el = nodeEl(n.id);
          if(el){ el.style.borderColor = ''; }
          const busName = el?.querySelector('.bus-name'); if(busName) busName.style.color = '';
          const busLine = el?.querySelector('.bus-line'); if(busLine) busLine.style.background = '';
          const tpName = el?.querySelector('.tp-name'); if(tpName) tpName.style.color = '';
        });
        renderWires(); scheduleSave();
        renderMultiInspector();
      });
    }
    if(links.length > 0){
      const mv = $('#mi-volt');
      if(mv) mv.addEventListener('change', e => {
        const val = e.target.value;
        if(!val) return;
        links.forEach(l => { l.voltage = val; });
        renderWires(); scheduleSave();
        renderMultiInspector();
      });
      const mlc = $('#mi-line-color');
      if(mlc) mlc.addEventListener('input', e => {
        links.forEach(l => { l.customColor = e.target.value; });
        renderWires(); scheduleSave();
      });
      const mlcr = $('#mi-line-color-reset');
      if(mlcr) mlcr.addEventListener('click', ()=>{
        links.forEach(l => { l.customColor = null; });
        renderWires(); scheduleSave();
        renderMultiInspector();
      });
    }
    const mda = $('#mi-del-all');
    if(mda) mda.addEventListener('click', ()=>{
      if(!confirm(`Удалить все выделенные (${state.selected.length})?`)) return;
      [...state.selected].reverse().forEach(s => {
        if(s.kind === 'node') deleteNode(s.id, true);
        else if(s.kind === 'link') deleteLink(s.id, true);
        else if(s.kind === 'text') deleteText(s.id, true);
      });
      state.selected = [];
      updateSelectionVisuals();
      renderInspector();
      updateInspectorVisibility();
      scheduleSave();
    });
  }
}
function renderSwitchesList(l, canE, canS){
  if(!l.switches) l.switches = [];
  if(l.switches.length === 0) return '';
  let html = `<div class="field"><label>Рубильники (${l.switches.length})</label><div class="switches-list">`;
  l.switches.forEach((sw, idx) => {
    const offTime = state.switchOffTimes[sw.id];
    const trackOn = state.switchTrackEnabled[sw.id];
    const duration = offTime && trackOn ? formatDuration(Date.now() - offTime) : '';
    const currentColor = sw.color || (sw.on ? SWITCH_DEFAULT_ON_COLOR : SWITCH_DEFAULT_OFF_COLOR);
    html += `
      <div class="switch-item" data-switch-id="${sw.id}">
        <div class="sw-head">
          <span class="sw-num">Рубильник #${idx+1}${sw.label ? ' — «' + escapeAttr(sw.label) + '»' : ''}</span>
          ${duration ? `<span class="muted" style="font-size:10px;">⏱ ${duration}</span>` : ''}
          <button class="sw-del btn small danger" data-switch-id="${sw.id}" ${canE ? '' : 'disabled'}>✕</button>
        </div>
        <div class="sw-row">
          <label>Позиция:</label>
          <input type="range" class="sw-position" data-switch-id="${sw.id}" min="0.05" max="0.95" step="0.01" value="${sw.position}" ${canE ? '' : 'disabled'}>
          <span class="sw-val">${Math.round(sw.position * 100)}%</span>
        </div>
        <div class="sw-row">
          <label class="field checkbox" style="margin:0; padding:4px 6px;">
            <input type="checkbox" class="sw-on" data-switch-id="${sw.id}" ${sw.on ? 'checked' : ''} ${canS ? '' : 'disabled'}>
            <span>Включён</span>
          </label>
        </div>
        <div class="sw-row">
          <label class="field checkbox" style="margin:0; padding:4px 6px; border-color:#5a2a2a;">
            <input type="checkbox" class="sw-nr" data-switch-id="${sw.id}" ${sw.isNR ? 'checked' : ''} ${canE ? '' : 'disabled'}>
            <span style="color:#ff9a9a;">НР (Нормальный разрыв)</span>
          </label>
        </div>
        ${sw.isNR ? `
        <div class="sw-row">
          <label>Радиус НР:</label>
          <input type="range" class="sw-nr-radius" data-switch-id="${sw.id}" min="10" max="25" step="0.5" value="${sw.nrRadius || 12.5}" ${canE ? '' : 'disabled'}>
          <span class="sw-val">${(sw.nrRadius || 12.5).toFixed(1)}</span>
        </div>
        ` : ''}
        <div class="sw-row">
          <label>Подпись:</label>
          <input type="text" class="sw-label" data-switch-id="${sw.id}" value="${escapeAttr(sw.label || '')}" placeholder="Например: Р-1" ${canE ? '' : 'disabled'}>
        </div>
        <div class="sw-row">
          <label>Позиция подписи:</label>
          <select class="sw-label-pos" data-switch-id="${sw.id}" ${canE ? '' : 'disabled'}>
            <option value="top" ${sw.labelPosition === 'top' ? 'selected' : ''}>⬆ Сверху</option>
            <option value="bottom" ${sw.labelPosition === 'bottom' ? 'selected' : ''}>⬇ Снизу</option>
            <option value="left" ${sw.labelPosition === 'left' ? 'selected' : ''}>⬅ Слева</option>
            <option value="right" ${sw.labelPosition === 'right' ? 'selected' : ''}>➡ Справа</option>
          </select>
        </div>
        <div class="sw-color-row">
          <label>🎨 Цвет:</label>
          <div class="sw-color-preview" data-switch-id="${sw.id}" style="background:${currentColor};"></div>
          <input type="color" class="sw-color" data-switch-id="${sw.id}" value="${currentColor}" ${canE ? '' : 'disabled'}>
          <button class="btn small sw-color-reset" data-switch-id="${sw.id}" ${canE ? '' : 'disabled'} title="Сбросить">↺</button>
        </div>
      </div>
    `;
  });
  html += `</div></div>`;
  return html;
}
function renderWorksList(l, canE){
  const worksOnLink = state.works.filter(w => w.linkId === l.id);
  let html = `<div class="field"><label style="color:#fbbf24;">👷 Работы на линии (${worksOnLink.length})</label><div class="works-list">`;
  if(worksOnLink.length === 0){
    html += `<div class="muted" style="font-size:11px;">Нет активных работ</div>`;
  } else {
    worksOnLink.forEach(work => {
      const isActive = work.until ? new Date(work.until) > new Date() : true;
      html += `
        <div class="work-item" data-work-id="${work.id}" style="${!isActive ? 'opacity:0.6' : ''}">
          <div class="work-head">
            <span class="work-num">👷 ${escapeAttr(work.team)}${isActive ? '' : ' <span class="muted">(завершена)</span>'}</span>
            <button class="work-del btn small danger" data-work-id="${work.id}" ${canE ? '' : 'disabled'}>✕</button>
          </div>
          <div class="work-row">
            <label>Позиция:</label>
            <input type="range" class="work-position" data-work-id="${work.id}" min="0.05" max="0.95" step="0.01" value="${work.position}" ${canE ? '' : 'disabled'}>
            <span class="work-val">${Math.round(work.position * 100)}%</span>
          </div>
          <div class="work-row">
            <label>Бригада:</label>
            <input type="text" class="work-team" data-work-id="${work.id}" value="${escapeAttr(work.team)}" ${canE ? '' : 'disabled'}>
          </div>
          <div class="work-row">
            <label>Описание:</label>
            <input type="text" class="work-desc" data-work-id="${work.id}" value="${escapeAttr(work.description || '')}" placeholder="Например: замена изолятора" ${canE ? '' : 'disabled'}>
          </div>
          <div class="work-row">
            <label>Срок до:</label>
            <input type="datetime-local" class="work-until" data-work-id="${work.id}" value="${work.until || ''}" ${canE ? '' : 'disabled'}>
          </div>
        </div>
      `;
    });
  }
  html += `</div></div>`;
  return html;
}
function bindSwitchesHandlers(l){
  if(!l.switches) return;
  inspectorBody.querySelectorAll('.sw-del').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      if(!canEdit()){ toast('Требуются права администратора'); return; }
      const swId = btn.dataset.switchId;
      if(!confirm('Удалить рубильник?')) return;
      l.switches = l.switches.filter(sw => sw.id !== swId);
      delete state.switchOffTimes[swId];
      delete state.switchTrackEnabled[swId];
      updateLinkSwitchFlags(l);
      renderWires(); renderInspector(); scheduleSave();
    });
  });
  inspectorBody.querySelectorAll('.sw-position').forEach(input => {
    input.addEventListener('input', e => {
      const swId = input.dataset.switchId;
      const sw = l.switches.find(s => s.id === swId);
      if(!sw) return;
      sw.position = parseFloat(input.value);
      const val = input.parentElement.querySelector('.sw-val');
      if(val) val.textContent = Math.round(sw.position * 100) + '%';
      renderWires();
    });
    input.addEventListener('change', ()=>{ scheduleSave(); });
  });
  inspectorBody.querySelectorAll('.sw-on').forEach(input => {
    input.addEventListener('change', async e => {
      const swId = input.dataset.switchId;
      const sw = l.switches.find(s => s.id === swId);
      if(!sw) return;
      const willBeOn = input.checked;
      const swLabel = sw.label || swId;
      if(willBeOn && hasActiveWorkOnLink(l.id)){
        const worksOnLink = state.works.filter(w => w.linkId === l.id);
        const workInfo = worksOnLink.map(w => `• ${w.team}: ${w.description || '—'} (до ${formatDateTime(w.until) || '—'})`).join('\n');
        const confirmWork = await showConfirmModal(`⚠️ ВНИМАНИЕ! На линии ведутся работы:\n\n${workInfo}\n\nВы уверены, что хотите ВКЛЮЧИТЬ рубильник?`, 'Предупреждение: работы на линии');
        if(!confirmWork.ok){ input.checked = !willBeOn; return; }
      }
      const result = await showConfirmModal(willBeOn ? `Включить рубильник «${swLabel}»?` : `ОТКЛЮЧИТЬ рубильник «${swLabel}»?`, willBeOn ? 'Включение' : 'Отключение', {checkboxes:[{key:'trackTime', label:'📊 Подсчитывать время отключения', checked:true}]});
      if(!result.ok){ input.checked = !willBeOn; return; }
      sw.on = willBeOn;
      const trackTime = result.options.trackTime !== false;
      if(trackTime){
        if(!sw.on){ state.switchOffTimes[sw.id] = Date.now(); state.switchTrackEnabled[sw.id] = true; }
        else { delete state.switchOffTimes[sw.id]; delete state.switchTrackEnabled[sw.id]; }
      }
      updateLinkSwitchFlags(l);
      renderWires(); scheduleSave(); updateInfoPanel();
      checkInfoPanelEvents();
      if(trackTime) appendJournal({kind:'switch', text:`Рубильник «${swLabel}» на линии ${l.label || ''}: ${sw.on ? 'включён' : 'ОТКЛЮЧЁН'} (${ROLE_LABELS[currentRole]})`});
      playSound(sw.on ? 'switch_on' : 'switch_off');
    });
  });
  inspectorBody.querySelectorAll('.sw-label').forEach(input => {
    input.addEventListener('input', e => {
      const swId = input.dataset.switchId;
      const sw = l.switches.find(s => s.id === swId);
      if(!sw) return;
      sw.label = e.target.value;
      renderWires();
    });
    input.addEventListener('change', ()=>{ scheduleSave(); });
  });
  inspectorBody.querySelectorAll('.sw-label-pos').forEach(input => {
    input.addEventListener('change', e => {
      const swId = input.dataset.switchId;
      const sw = l.switches.find(s => s.id === swId);
      if(!sw) return;
      sw.labelPosition = e.target.value;
      renderWires(); scheduleSave();
    });
  });
  inspectorBody.querySelectorAll('.sw-nr').forEach(input => {
    input.addEventListener('change', e => {
      const swId = input.dataset.switchId;
      const sw = l.switches.find(s => s.id === swId);
      if(!sw) return;
      sw.isNR = input.checked;
      if(!sw.nrRadius) sw.nrRadius = 12.5;
      renderWires();
      renderInspector();
      scheduleSave();
      toast(sw.isNR ? 'Отмечено как НР' : 'НР снят');
    });
  });
  inspectorBody.querySelectorAll('.sw-nr-radius').forEach(input => {
    input.addEventListener('input', e => {
      const swId = input.dataset.switchId;
      const sw = l.switches.find(s => s.id === swId);
      if(!sw) return;
      sw.nrRadius = parseFloat(input.value);
      const val = input.parentElement.querySelector('.sw-val');
      if(val) val.textContent = sw.nrRadius.toFixed(1);
      renderWires();
    });
    input.addEventListener('change', ()=>{ scheduleSave(); });
  });
  inspectorBody.querySelectorAll('.sw-color').forEach(input => {
    input.addEventListener('input', e => {
      const swId = input.dataset.switchId;
      const sw = l.switches.find(s => s.id === swId);
      if(!sw) return;
      sw.color = e.target.value;
      const preview = inspectorBody.querySelector(`.sw-color-preview[data-switch-id="${swId}"]`);
      if(preview) preview.style.background = sw.color;
      renderWires();
    });
    input.addEventListener('change', ()=>{ scheduleSave(); });
  });
  inspectorBody.querySelectorAll('.sw-color-reset').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      if(!canEdit()){ toast('Требуются права администратора'); return; }
      const swId = btn.dataset.switchId;
      const sw = l.switches.find(s => s.id === swId);
      if(!sw) return;
      sw.color = null;
      renderWires();
      renderInspector();
      scheduleSave();
      toast('Цвет рубильника сброшен');
    });
  });
}
function bindWorksHandlers(l){
  if(!canWork()) return;
  inspectorBody.querySelectorAll('.work-del').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const workId = btn.dataset.workId;
      if(!confirm('Удалить работу?')) return;
      removeWork(workId);
      renderInspector();
      updateInspectorVisibility();
    });
  });
  inspectorBody.querySelectorAll('.work-position').forEach(input => {
    input.addEventListener('input', e => {
      const workId = input.dataset.workId;
      const work = findWork(workId);
      if(!work) return;
      work.position = parseFloat(input.value);
      const val = input.parentElement.querySelector('.work-val');
      if(val) val.textContent = Math.round(work.position * 100) + '%';
      renderWires();
    });
    input.addEventListener('change', ()=>{ scheduleSave(); });
  });
  inspectorBody.querySelectorAll('.work-team').forEach(input => {
    input.addEventListener('input', e => {
      const workId = input.dataset.workId;
      const work = findWork(workId);
      if(!work) return;
      work.team = e.target.value;
      renderWires();
    });
    input.addEventListener('change', ()=>{ scheduleSave(); });
  });
  inspectorBody.querySelectorAll('.work-desc').forEach(input => {
    input.addEventListener('change', e => {
      const workId = input.dataset.workId;
      const work = findWork(workId);
      if(!work) return;
      work.description = e.target.value;
      scheduleSave();
    });
  });
  inspectorBody.querySelectorAll('.work-until').forEach(input => {
    input.addEventListener('change', e => {
      const workId = input.dataset.workId;
      const work = findWork(workId);
      if(!work) return;
      work.until = e.target.value;
      renderWires(); scheduleSave(); updateInfoPanel();
      checkInfoPanelEvents();
    });
  });
}

function renderInspector(){
  if(!state.selected.length){
    inspectorBody.className = 'muted';
    inspectorBody.textContent = 'Выберите элемент или линию.';
    const it = $('#inspector-title');
    if(it) it.textContent = 'Свойства';
    return;
  }
  if(state.selected.length > 1){ renderMultiInspector(); const it = $('#inspector-title'); if(it) it.textContent = 'Свойства'; return; }
  const sel = state.selected[0];
  if(sel.kind === 'text'){ renderTextInspector(sel.id); const it = $('#inspector-title'); if(it) it.textContent = '🔤 Текст'; return; }
  if(sel.kind === 'node'){
    const n = findNode(sel.id); if(!n) return clearSelection();
    const it = $('#inspector-title');
    if(it) it.textContent = `${ELEMENT_TYPES[n.type]?.icon || ''} ${n.name}`;
    if(n.type === 'bend'){
      inspectorBody.className = '';
      const canE = canEdit();
      const disabled = canE ? '' : 'disabled';
      inspectorBody.innerHTML = `
        <div class="muted" style="margin-bottom:10px">Точка разрыва линии</div>
        <div class="muted" style="margin-bottom:10px; font-size:11px;">
          • Клик — создать ответвление<br>
          • Двойной клик — объединить линии<br>
          • Перетаскивание — переместить точку
        </div>
        ${renderConnectionsList(n.id)}
        <button class="btn danger" id="i-del" style="width:100%;margin-top:8px" ${disabled}>Удалить точку</button>
      `;
      if(canE){
        const idel = $('#i-del');
        if(idel) idel.addEventListener('click', ()=>{
          if(confirm('Удалить точку разрыва? Линии останутся разорванными.')) deleteNode(n.id);
        });
      }
      bindConnectionDeleteHandlers();
      return;
    }
    const isBus = n.type === 'substation', isTpLike = ['transformer','ktp','stp'].includes(n.type);
    const canE = canEdit();
    const canN = canNote();
    const disabledE = canE ? '' : 'disabled';
    const disabledN = canN ? '' : 'disabled';
    inspectorBody.className = '';
    const currentNote = state.notes[n.id] || '';
    inspectorBody.innerHTML = `
      <div class="field ${canE?'':'readonly'}"><label>Имя</label><input id="i-name" value="${escapeAttr(n.name)}" ${disabledE}></div>
      <div class="field ${canE?'':'readonly'}"><label>Тип</label><select id="i-type" ${disabledE}>${Object.entries(ELEMENT_TYPES).map(([t, d]) => `<option value="${t}" ${t === n.type ? 'selected' : ''}>${d.icon} ${d.label}</option>`).join('')}</select></div>
      ${isTpLike ? `
        <div class="field ${canE?'':'readonly'}"><label>Порты (через запятую)</label><input id="i-ports" value="${escapeAttr(n.ports.map(p => p.name).join(', '))}" ${disabledE}></div>
        <div class="field ${canE?'':'readonly'}"><label>Входящий порт (IN)</label><select id="i-input" ${disabledE}>${n.ports.map(p => `<option value="${escapeAttr(p.name)}" ${p.name === n.inputPort ? 'selected' : ''}>${escapeAttr(p.name)}</option>`).join('')}</select></div>
        <div class="field ${canSubName()?'':'readonly'}"><label>📋 Что обслуживает</label><input id="i-subname" value="${escapeAttr(n.subName || '')}" placeholder="Например: ул. Ленина" ${canSubName() ? '' : 'disabled'}></div>
        <div class="field ${canSubName()?'':'readonly'}"><label>Размер шрифта доп. надписи, px</label><input id="i-subname-font" type="number" min="6" max="20" value="${n.subNameFontSize || 10}" ${canSubName() ? '' : 'disabled'}></div>
        <div class="field ${canSurge()?'':'readonly'} checkbox"><input type="checkbox" id="i-surge" ${n.hasSurgeProtection ? 'checked' : ''} ${canSurge() ? '' : 'disabled'}><label for="i-surge" style="margin:0">⚡ Грозозащита</label></div>
      ` : `<div class="field ${canE?'':'readonly'}"><label>Порты (через запятую)</label><input id="i-ports" value="${escapeAttr(n.ports.map(p => p.name).join(', '))}" ${disabledE}></div>`}
      <div class="field ${canE?'':'readonly'}"><label>Размер шрифта имени, px</label><input id="i-font" type="number" min="8" max="72" value="${n.nameFontSize || 12}" ${disabledE}></div>
      ${isBus ? `
        <div class="field ${canE?'':'readonly'}"><label>Ширина шины, px</label><input id="i-width" type="number" min="60" value="${n.width || 320}" ${disabledE}></div>
        <div class="field ${canE?'':'readonly'}"><label>Размер шрифта портов, px</label><input id="i-ports-font" type="number" min="6" max="16" value="${n.portsFontSize || 9}" ${disabledE}></div>
      ` : ''}
      ${n.type === 'bus' ? `
        <div class="field ${canE?'':'readonly'}"><label>Ширина шины, px</label><input id="i-width" type="number" min="60" value="${n.width || 200}" ${disabledE}></div>
        <div class="field ${canE?'':'readonly'}"><label>Высота шины, px</label><input id="i-height" type="number" min="12" value="${n.height || 24}" ${disabledE}></div>
      ` : ''}
      <div class="field ${canE?'':'readonly'}"><label>Цвет элемента</label><div class="color-row"><input id="i-color" type="color" value="${n.customColor || '#38bdf8'}" ${disabledE}><button class="btn small" id="i-color-reset" ${disabledE}>Сброс</button></div></div>
      <div class="field ${canN?'':'readonly'}"><label>📝 Примечание</label><textarea id="i-note" rows="3" ${disabledN} placeholder="${canN ? 'Добавьте примечание...' : 'Нет прав'}">${escapeAttr(currentNote)}</textarea></div>
      <div class="field ${canFaultTP()?'':'readonly'} checkbox"><input type="checkbox" id="i-has-fault" ${n.hasFault ? 'checked' : ''} ${canFaultTP() ? '' : 'disabled'}><label for="i-has-fault" style="margin:0">💥 Разрешить КЗ</label></div>
      ${n.hasFault ? `<div class="field ${canFaultTP()?'':'readonly'} checkbox"><input type="checkbox" id="i-fault-on" ${n.faultOn ? 'checked' : ''} ${canFaultTP() ? '' : 'disabled'}><label for="i-fault-on" style="margin:0">💥 КЗ активно</label></div>` : ''}
      <div class="field ${canGroundTP()?'':'readonly'} checkbox"><input type="checkbox" id="i-has-ground" ${n.hasGround ? 'checked' : ''} ${canGroundTP() ? '' : 'disabled'}><label for="i-has-ground" style="margin:0">⏚ Разрешить заземление</label></div>
      ${n.hasGround ? `<div class="field ${canGroundTP()?'':'readonly'} checkbox"><input type="checkbox" id="i-ground-on" ${n.groundOn ? 'checked' : ''} ${canGroundTP() ? '' : 'disabled'}><label for="i-ground-on" style="margin:0">⏚ Заземление активно</label></div>` : ''}
      ${renderConnectionsList(n.id)}
      <button class="btn danger" id="i-del" style="width:100%;margin-top:8px" ${disabledE}>Удалить</button>
    `;
    if(canE){
      const iname = $('#i-name'); if(iname) iname.addEventListener('input', e => { n.name = e.target.value; const nameLabel = nodeEl(n.id)?.querySelector('.bus-name, .tp-name'); if(nameLabel) nameLabel.textContent = n.name; scheduleSave(); });
      const itype = $('#i-type'); if(itype) itype.addEventListener('change', e => {
        n.type = e.target.value;
        if(n.type === 'substation'){
          n.ports = Array.from({length:10}, (_, i) => ({name:`Фидер ${i+1}`}));
          n.width = 320;
          n.inputPort = null;
          n.nameFontSize = n.nameFontSize || 14;
          n.portsFontSize = n.portsFontSize || 9;
          n.mainSwitchOn = n.mainSwitchOn !== false;
        } else if(['transformer','ktp','stp'].includes(n.type)){
          const def = ELEMENT_TYPES[n.type];
          n.ports = def.ports.map(name => ({name}));
          n.inputPort = 'IN';
          n.nameFontSize = 25;
          n.subName = n.subName || '';
          n.subNameFontSize = n.subNameFontSize || 10;
          n.portsFontSize = n.portsFontSize || 10;
          n.mainSwitchOn = null;
        } else if(n.type === 'bus'){
          n.ports = [];
          n.width = n.width || 200;
          n.height = n.height || 24;
          n.inputPort = null;
          n.nameFontSize = n.nameFontSize || 11;
          n.portsFontSize = n.portsFontSize || 9;
          n.mainSwitchOn = null;
        } else {
          n.ports = ELEMENT_TYPES[n.type].ports.map(name => ({name}));
          n.inputPort = null;
          n.portsFontSize = n.portsFontSize || 10;
          n.mainSwitchOn = null;
        }
        nodeEl(n.id)?.remove();
        renderNode(n);
        renderWires();
        selectNode(n.id);
        scheduleSave();
      });
      const iports = $('#i-ports'); if(iports) iports.addEventListener('change', e => { const names = e.target.value.split(',').map(s => s.trim()).filter(Boolean); if(!names.length) return; n.ports = names.map(name => ({name})); state.links = state.links.filter(l => (l.from.node !== n.id || names.includes(l.from.port)) && (l.to.node !== n.id || names.includes(l.to.port))); if(isTpLike && !names.includes(n.inputPort)) n.inputPort = names[0]; nodeEl(n.id)?.remove(); renderNode(n); renderWires(); selectNode(n.id); scheduleSave(); });
      const iinput = $('#i-input'); if(iinput) iinput.addEventListener('change', e => { n.inputPort = e.target.value; nodeEl(n.id)?.remove(); renderNode(n); renderWires(); selectNode(n.id); scheduleSave(); });
      const ifont = $('#i-font'); if(ifont) ifont.addEventListener('change', e => { n.nameFontSize = Math.max(8, Math.min(72, parseInt(e.target.value, 10) || 12)); const el = nodeEl(n.id); const busName = el?.querySelector('.bus-name'); if(busName) busName.style.fontSize = n.nameFontSize + 'px'; const nameEl = el?.querySelector('.tp-name'); if(nameEl) nameEl.style.fontSize = n.nameFontSize + 'px'; scheduleSave(); });
      const isurge = $('#i-surge');
      if (isurge) isurge.addEventListener('change', e => {
        if(!canSurge()){ toast('Требуются права'); e.target.checked = !e.target.checked; return; }
        n.hasSurgeProtection = e.target.checked;
        nodeEl(n.id)?.remove();
        renderNode(n);
        renderWires();
        scheduleSave();
        toast(n.hasSurgeProtection ? 'Грозозащита установлена' : 'Грозозащита снята');
      });
      const isubname = $('#i-subname'); if(isubname) isubname.addEventListener('input', e => {
        if(!canSubName()) return;
        n.subName = e.target.value;
        const el = nodeEl(n.id);
        if(el){
          let subEl = el.querySelector('.tp-subname');
          if(n.subName){
            if(!subEl){
              subEl = document.createElement('div');
              subEl.className = 'tp-subname';
              subEl.style.maxWidth = '118px';
              subEl.style.overflow = 'hidden';
              subEl.style.textOverflow = 'ellipsis';
              subEl.style.whiteSpace = 'nowrap';
              subEl.style.lineHeight = '1.1';
              subEl.style.textAlign = 'center';
              const nameEl = el.querySelector('.tp-name');
              if(nameEl) nameEl.insertAdjacentElement('afterend', subEl);
              else el.appendChild(subEl);
            }
            subEl.style.fontSize = (n.subNameFontSize || 10) + 'px';
            subEl.style.color = n.customColor || 'var(--muted)';
            subEl.style.opacity = '0.85';
            subEl.textContent = n.subName;
            subEl.title = n.subName;
            const nameEl = el.querySelector('.tp-name');
            if(nameEl) nameEl.style.marginBottom = '2px';
          } else if(subEl){
            subEl.remove();
            const nameEl = el.querySelector('.tp-name');
            if(nameEl) nameEl.style.marginBottom = '0';
          }
        }
        scheduleSave();
      });
      const isubnamefont = $('#i-subname-font'); if(isubnamefont) isubnamefont.addEventListener('change', e => {
        if(!canSubName()) return;
        n.subNameFontSize = Math.max(6, Math.min(20, parseInt(e.target.value, 10) || 10));
        const el = nodeEl(n.id);
        if(el){
          const subEl = el.querySelector('.tp-subname');
          if(subEl) subEl.style.fontSize = n.subNameFontSize + 'px';
        }
        scheduleSave();
      });
      const iwidth = $('#i-width');
      if(iwidth) iwidth.addEventListener('change', e => {
        n.width = Math.max(60, parseInt(e.target.value, 10) || (n.type === 'bus' ? 200 : 320));
        const el = nodeEl(n.id);
        if(el){
          el.style.width = n.width + 'px';
          if(n.type === 'substation') rerenderBusPorts(n, el);
        }
        renderWires();
        scheduleSave();
      });
      const iheight = $('#i-height');
      if(iheight) iheight.addEventListener('change', e => {
        n.height = Math.max(12, parseInt(e.target.value, 10) || 24);
        const el = nodeEl(n.id);
        if(el){
          el.style.height = n.height + 'px';
          const nameEl = el.querySelector('.bus-name');
          if(nameEl) nameEl.style.lineHeight = n.height + 'px';
        }
        renderWires();
        scheduleSave();
      });
      const iportsfont = $('#i-ports-font'); if(iportsfont) iportsfont.addEventListener('change', e => {
        n.portsFontSize = Math.max(6, Math.min(16, parseInt(e.target.value, 10) || 9));
        const el = nodeEl(n.id);
        if(el){ rerenderBusPorts(n, el); }
        renderWires();
        scheduleSave();
      });
      const icolor = $('#i-color'); if(icolor) icolor.addEventListener('input', e => {
        n.customColor = e.target.value;
        const el = nodeEl(n.id);
        if(el){ el.style.borderColor = n.customColor; }
        const busName = el?.querySelector('.bus-name'); if(busName) busName.style.color = n.customColor;
        const busLine = el?.querySelector('.bus-line'); if(busLine) busLine.style.background = n.customColor;
        const tpName = el?.querySelector('.tp-name'); if(tpName) tpName.style.color = n.customColor;
        const tpSubName = el?.querySelector('.tp-subname'); if(tpSubName) tpSubName.style.color = n.customColor;
        renderWires(); scheduleSave();
      });
      const icolorreset = $('#i-color-reset'); if(icolorreset) icolorreset.addEventListener('click', ()=>{
        n.customColor = null;
        const el = nodeEl(n.id);
        if(el){ el.style.borderColor = ''; }
        const busName = el?.querySelector('.bus-name'); if(busName) busName.style.color = '';
        const busLine = el?.querySelector('.bus-line'); if(busLine) busLine.style.background = '';
        const tpName = el?.querySelector('.tp-name'); if(tpName) tpName.style.color = '';
        const tpSubName = el?.querySelector('.tp-subname'); if(tpSubName) tpSubName.style.color = 'var(--muted)';
        renderWires(); scheduleSave();
      });
      const ihfault = $('#i-has-fault'); 
      if(ihfault) ihfault.addEventListener('change', e => { 
        if(!canFaultTP()){ toast('Требуются права для КЗ на ТП'); e.target.checked = !e.target.checked; return; }
        n.hasFault = e.target.checked; 
        if(!n.hasFault) n.faultOn = false; 
        renderNodeBadges(n, nodeEl(n.id)); 
        renderWires(); 
        renderInspector(); 
        scheduleSave(); 
      });
      const ifaulton = $('#i-fault-on'); 
      if(ifaulton) ifaulton.addEventListener('change', e => { 
        if(!canFaultTP()){ toast('Требуются права для КЗ на ТП'); e.target.checked = !e.target.checked; return; }
        n.faultOn = e.target.checked; 
        renderNodeBadges(n, nodeEl(n.id)); 
        renderWires(); 
        scheduleSave(); 
      });
      const ihground = $('#i-has-ground'); 
      if(ihground) ihground.addEventListener('change', e => { 
        if(!canGroundTP()){ toast('Требуются права для заземления на ТП'); e.target.checked = !e.target.checked; return; }
        n.hasGround = e.target.checked; 
        if(!n.hasGround) n.groundOn = false; 
        renderNodeBadges(n, nodeEl(n.id)); 
        renderWires(); 
        renderInspector(); 
        scheduleSave(); 
      });
      const igroundon = $('#i-ground-on'); 
      if(igroundon) igroundon.addEventListener('change', e => { 
        if(!canGroundTP()){ toast('Требуются права для заземления на ТП'); e.target.checked = !e.target.checked; return; }
        n.groundOn = e.target.checked; 
        renderNodeBadges(n, nodeEl(n.id)); 
        renderWires(); 
        scheduleSave(); 
      });
      const idel = $('#i-del'); if(idel) idel.addEventListener('click', ()=>{ playSound('delete'); deleteNode(n.id); });
    }
    if(canN){
      const inote = $('#i-note');
      if(inote){
        inote.addEventListener('input', e => {
          if(e.target.value.trim()) state.notes[n.id] = e.target.value;
          else delete state.notes[n.id];
          renderNoteBadge(n, nodeEl(n.id));
          scheduleSave();
        });
      }
    }
    bindConnectionDeleteHandlers();
  }
  if(sel.kind === 'link'){
    const l = findLink(sel.id); if(!l) return clearSelection();
    migrateLinkSwitches(l);
    const it = $('#inspector-title');
    if(it) it.textContent = `🔗 ${l.label || 'Линия'}`;
    const canE = canEdit();
    const canS = canSwitch();
    const disabledE = canE ? '' : 'disabled';
    inspectorBody.className = '';
    const switchesHtml = renderSwitchesList(l, canE, canS);
    const worksHtml = renderWorksList(l, canE);
    inspectorBody.innerHTML = `
      <div class="muted" style="margin-bottom:10px">${findNode(l.from.node)?.name || '?'}.${escapeAttr(l.from.port)} ↔ ${findNode(l.to.node)?.name || '?'}.${escapeAttr(l.to.port)}</div>
      <div class="field ${canE?'':'readonly'}"><label>Подпись линии</label><input id="l-label" value="${escapeAttr(l.label || '')}" placeholder="Необязательно" ${disabledE}></div>
      <div class="field ${canE?'':'readonly'} checkbox"><input type="checkbox" id="l-show-label" ${l.showLabel ? 'checked' : ''} ${disabledE}><label for="l-show-label" style="margin:0">📝 Показывать подпись на линии</label></div>
      <div class="field ${canE?'':'readonly'}"><label>Напряжение</label><select id="l-volt" ${disabledE}>${Object.entries(VOLTAGE_CLASSES).map(([k, v]) => `<option value="${k}" ${l.voltage === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></div>
      <div class="field ${canE?'':'readonly'}"><label>Ток, А</label><input id="l-cur" value="${escapeAttr(l.current || '')}" ${disabledE}></div>
      <div class="field ${canE?'':'readonly'}"><label>Цвет линии</label><div class="color-row"><input id="l-color" type="color" value="${l.customColor || (VOLTAGE_CLASSES[l.voltage]?.color || '#22c55e')}" ${disabledE}><button class="btn small" id="l-color-reset" ${disabledE}>Сброс (по кВ)</button></div></div>
      <div class="field ${canFaultLine()?'':'readonly'} checkbox"><input type="checkbox" id="l-has-fault" ${l.hasFault ? 'checked' : ''} ${canFaultLine() ? '' : 'disabled'}><label for="l-has-fault" style="margin:0">💥 КЗ</label></div>
      ${l.hasFault ? `<div class="field ${canFaultLine()?'':'readonly'} checkbox"><input type="checkbox" id="l-fault-on" ${l.faultOn ? 'checked' : ''} ${canFaultLine() ? '' : 'disabled'}><label for="l-fault-on" style="margin:0">💥 Активно</label></div>` : ''}
      <div class="field ${canGroundLine()?'':'readonly'} checkbox"><input type="checkbox" id="l-has-ground" ${l.hasGround ? 'checked' : ''} ${canGroundLine() ? '' : 'disabled'}><label for="l-has-ground" style="margin:0">⏚ Заземление</label></div>
      ${l.hasGround ? `<div class="field ${canGroundLine()?'':'readonly'} checkbox"><input type="checkbox" id="l-ground-on" ${l.groundOn ? 'checked' : ''} ${canGroundLine() ? '' : 'disabled'}><label for="l-ground-on" style="margin:0">⏚ Активно</label></div>` : ''}
      ${switchesHtml}
      <button class="btn" id="l-add-switch" style="width:100%;margin-top:4px;margin-bottom:8px" ${disabledE}>➕ Добавить рубильник</button>
      ${worksHtml}
      <button class="btn" id="l-add-work" style="width:100%;margin-top:4px;margin-bottom:8px;background:#7c2d12;color:#fbbf24;border-color:#92400e;" ${canWork() ? '' : 'disabled'}>👷 Добавить работу</button>
      <button class="btn danger" id="l-del" style="width:100%;margin-top:8px" ${disabledE}>Удалить линию</button>
    `;
    if(canE){
      const ll = $('#l-label'); if(ll) ll.addEventListener('input', e => { l.label = e.target.value; renderWires(); scheduleSave(); });
      const lsl = $('#l-show-label'); if(lsl) lsl.addEventListener('change', e => { l.showLabel = e.target.checked; renderWires(); scheduleSave(); });
      const lv = $('#l-volt'); if(lv) lv.addEventListener('change', e => { l.voltage = e.target.value; renderWires(); scheduleSave(); });
      const lc = $('#l-cur'); if(lc) lc.addEventListener('input', e => { l.current = e.target.value; renderWires(); scheduleSave(); });
      const lcolor = $('#l-color'); if(lcolor) lcolor.addEventListener('input', e => { l.customColor = e.target.value; renderWires(); scheduleSave(); });
      const lcr = $('#l-color-reset'); if(lcr) lcr.addEventListener('click', ()=>{ l.customColor = null; renderWires(); scheduleSave(); });
      const lhf = $('#l-has-fault'); 
      if(lhf) lhf.addEventListener('change', e => { 
        if(!canFaultLine()){ toast('Требуются права для КЗ на линии'); e.target.checked = !e.target.checked; return; }
        l.hasFault = e.target.checked; 
        if(!l.hasFault) l.faultOn = false; 
        renderWires(); renderInspector(); scheduleSave(); 
      });
      const lfo = $('#l-fault-on'); 
      if(lfo) lfo.addEventListener('change', e => { 
        if(!canFaultLine()){ toast('Требуются права для КЗ на линии'); e.target.checked = !e.target.checked; return; }
        l.faultOn = e.target.checked; 
        renderWires(); scheduleSave(); 
      });
      const lhg = $('#l-has-ground'); 
      if(lhg) lhg.addEventListener('change', e => { 
        if(!canGroundLine()){ toast('Требуются права для заземления на линии'); e.target.checked = !e.target.checked; return; }
        l.hasGround = e.target.checked; 
        if(!l.hasGround) l.groundOn = false; 
        renderWires(); renderInspector(); scheduleSave(); 
      });
      const lgo = $('#l-ground-on'); 
      if(lgo) lgo.addEventListener('change', e => { 
        if(!canGroundLine()){ toast('Требуются права для заземления на линии'); e.target.checked = !e.target.checked; return; }
        l.groundOn = e.target.checked; 
        renderWires(); scheduleSave(); 
      });
      const ldel = $('#l-del'); if(ldel) ldel.addEventListener('click', ()=>{ deleteLink(l.id); });
      const las = $('#l-add-switch'); if(las) las.addEventListener('click', ()=>{
        if(!canEdit()) return;
        if(!l.switches) l.switches = [];
        let position = 0.5;
        if(l.switches.length > 0){
          const step = 0.8 / (l.switches.length + 1);
          position = 0.1 + step * l.switches.length;
        }
        l.switches.push({ id:uid('sw'), position:position, on:true, label:'', labelPosition:'top', isNR:false, nrRadius:12.5, color: null });
        updateLinkSwitchFlags(l);
        renderWires(); renderInspector(); scheduleSave();
        toast('Рубильник добавлен');
      });
      const law = $('#l-add-work'); if(law) law.addEventListener('click', ()=>{
        if(!canWork()) return;
        const existingWorks = state.works.filter(w => w.linkId === l.id);
        let position = 0.5;
        if(existingWorks.length > 0){
          const step = 0.8 / (existingWorks.length + 1);
          position = 0.1 + step * existingWorks.length;
        }
        const defaultUntil = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 16);
        addWork(l.id, {position:position, until:defaultUntil});
        renderInspector();
      });
    }
    bindSwitchesHandlers(l);
    bindWorksHandlers(l);
  }
}
function deleteNode(id, silent=false){
  const n = findNode(id); if(!n) return;
  if(n.type === 'bend' && !silent){
    const connectedLinks = state.links.filter(l => l.from.node === id || l.to.node === id);
    if(connectedLinks.length === 2){
      if(!confirm('Удалить точку разрыва? Линии останутся разорванными, но их можно будет объединить позже.')) return;
    }
  }
  state.nodes = state.nodes.filter(x => x.id !== id);
  state.links = state.links.filter(l => l.from.node !== id && l.to.node !== id);
  state.works = state.works.filter(w => { const link = findLink(w.linkId); return link !== undefined; });
  delete state.notes[id];
  nodeEl(id)?.remove();
  state.selected = state.selected.filter(s => !(s.kind === 'node' && s.id === id));
  if(!silent){ updateSelectionVisuals(); renderInspector(); renderWires(); scheduleSave(); toast(`Удалено: ${n.name || id}`); updateInspectorVisibility(); }
}
function deleteLink(id, silent=false){
  const l = findLink(id);
  if(l && l.switches){
    l.switches.forEach(sw => {
      delete state.switchOffTimes[sw.id];
      delete state.switchTrackEnabled[sw.id];
    });
  }
  state.works = state.works.filter(w => w.linkId !== id);
  state.links = state.links.filter(x => x.id !== id);
  state.selected = state.selected.filter(s => !(s.kind === 'link' && s.id === id));
  if(!silent){ updateSelectionVisuals(); renderInspector(); renderWires(); scheduleSave(); toast('Линия удалена'); updateInfoPanel(); checkInfoPanelEvents(); updateInspectorVisibility(); }
}
function deleteText(id, silent=false){
  state.texts = state.texts.filter(t => t.id !== id);
  state.selected = state.selected.filter(s => !(s.kind === 'text' && s.id === id));
  if(!silent){ updateSelectionVisuals(); renderTexts(); renderInspector(); scheduleSave(); toast('Текст удалён'); updateInspectorVisibility(); }
}
canvas.addEventListener('click', e => {
  if(e.target === canvas || e.target === svg){
    clearPending();
    if(!drawing.active && !chain.active && !textMode && !e.shiftKey){ clearSelection(); updateInspectorVisibility(); }
  }
});

/* =========================================================
РАБОТЫ НА ЛИНИИ
========================================================= */
function addWork(linkId, opts={}){
  const work = { id:uid('w'), linkId:linkId, position:opts.position || 0.5, team:opts.team || 'Бригада', description:opts.description || '', until:opts.until || '', createdAt:Date.now(), createdBy:currentRole };
  state.works.push(work);
  appendJournal({kind:'work', text:`Начаты работы на линии: ${work.team} — ${work.description || 'без описания'} (до ${formatDateTime(work.until) || '—'}) (${ROLE_LABELS[currentRole]})`});
  renderWires(); scheduleSave(); updateInfoPanel();
  checkInfoPanelEvents();
  playSound('work');
  toast('Работа добавлена');
  return work;
}
function removeWork(workId){
  const work = findWork(workId);
  if(!work) return;
  state.works = state.works.filter(w => w.id !== workId);
  appendJournal({kind:'work', text:`Завершены работы: ${work.team} (${ROLE_LABELS[currentRole]})`});
  renderWires(); scheduleSave(); updateInfoPanel();
  checkInfoPanelEvents();
  toast('Работа удалена');
}
function hasActiveWorkOnLink(linkId){
  return state.works.some(w => w.linkId === linkId && (!w.until || new Date(w.until) > new Date()));
}
