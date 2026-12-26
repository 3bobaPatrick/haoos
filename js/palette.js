/* =========================================================
ПАЛИТРА
========================================================= */
const paletteEl = $('#palette');
function buildPalette(){
  if(!paletteEl) return;
  paletteEl.innerHTML = '';
  const hiddenTypes = ['switch', 'ground', 'fault', 'bend', 'ktp', 'stp', 'city'];
  Object.entries(ELEMENT_TYPES).forEach(([type, def]) => {
    if(hiddenTypes.includes(type)) return;
    const el = document.createElement('div');
    el.className = 'pal-item';
    if(!canEdit()) el.classList.add('disabled');
    el.draggable = canEdit();
    el.dataset.type = type;
    el.innerHTML = `<span class="ico">${def.icon}</span><span>${def.label}</span>`;
    if(canEdit()) el.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', type); });
    paletteEl.appendChild(el);
  });
}
buildPalette();
canvas.addEventListener('dragover', e => e.preventDefault());
canvas.addEventListener('drop', e => {
  e.preventDefault();
  if(!canEdit()){ toast('Требуются права администратора'); return; }
  const type = e.dataTransfer.getData('text/plain');
  if(!type || !ELEMENT_TYPES[type]) return;
  const rect = canvasWrap.getBoundingClientRect(), s = scale || 1;
  const px = (e.clientX - rect.left - panX) / s;
  const py = (e.clientY - rect.top - panY) / s;
  const size = ELEMENT_SIZES[type] || { w:100, h:70 };
  let x = px - size.w / 2;
  let y = py - size.h / 2;
  if(window.__snapOn){
    if(type === 'pole'){ x = Math.max(0, Math.round((x + 10) / 24) * 24 - 10); y = Math.max(0, Math.round((y + 10) / 24) * 24 - 10); }
    else { x = Math.round(x / 24) * 24; y = Math.round(y / 24) * 24; }
  }
  addNode(type, x, y);
  scheduleSave();
});
function updateStats(){ const bar = $('#stats-bar'); if(!bar) return; const en = energizedSet(); bar.innerHTML = `<span class="stat">ПС: <b>${state.nodes.filter(n => n.type === 'substation').length}</b></span><span class="stat">ТП/КТП/СТП: <b>${state.nodes.filter(n => ['transformer','ktp','stp'].includes(n.type)).length}</b></span><span class="stat">Опор: <b>${state.nodes.filter(n => n.type === 'pole').length}</b></span><span class="stat">Участков: <b>${state.links.length}</b></span><span class="stat" style="color:var(--ok)">● <b>${en.nodes.size}</b></span><span class="stat" style="color:var(--danger)">○ <b>${state.nodes.length - en.nodes.size}</b></span>${state.works.length > 0 ? `<span class="stat" style="color:var(--warn)">👷 <b>${state.works.length}</b></span>` : ''}`; }
function duplicateSelected(offsetX = 40, offsetY = 40){
  if(!canEdit()){ toast('Требуются права администратора'); return; }
  if(!state.selected.length || state.selected[0].kind !== 'node'){ toast('Выделите узел'); return; }
  const nodes = state.selected.filter(s => s.kind === 'node').map(s => findNode(s.id)).filter(Boolean);
  const texts = state.selected.filter(s => s.kind === 'text').map(s => findText(s.id)).filter(Boolean);
  const newNodeIds = [];
  nodes.forEach(n => {
    const copy = JSON.parse(JSON.stringify(n)); copy.id = uid('n'); copy.x += offsetX; copy.y += offsetY; copy.name = n.name + ' (копия)';
    state.nodes.push(copy); renderNode(copy);
    newNodeIds.push(copy.id);
  });
  texts.forEach(t => {
    const copy = JSON.parse(JSON.stringify(t)); copy.id = uid('t'); copy.x += offsetX; copy.y += offsetY;
    state.texts.push(copy);
  });
  state.selected = [ ...newNodeIds.map(id => ({kind: 'node', id})), ...texts.map(t => ({kind: 'text', id: t.id})) ];
  renderWires();
  renderTexts();
  selectNode(newNodeIds[0]);
  scheduleSave();
  toast(`Дублировано: ${nodes.length + texts.length} элементов`);
}
if($('#btn-snap')) $('#btn-snap').addEventListener('click', ()=>{
  if(!canEdit()){ toast('Требуются права администратора'); closeDropdown(); return; }
  window.__snapOn = !window.__snapOn; const bs = $('#btn-snap'); if(bs) bs.classList.toggle('on', window.__snapOn); canvas.classList.toggle('snap-on', window.__snapOn);
  if(window.__snapOn){
    state.nodes.forEach(n => { if(n.type === 'pole' || n.type === 'bend'){ n.x = Math.max(0, Math.round((n.x + 10) / 24) * 24 - 10); n.y = Math.max(0, Math.round((n.y + 10) / 24) * 24 - 10); } else { n.x = Math.round(n.x / 24) * 24; n.y = Math.round(n.y / 24) * 24; } });
    [...canvas.querySelectorAll('.busbar, .tp, .ktp, .stp, .node-el, .pole-el, .bend-node')].forEach(el => { const n = findNode(el.dataset.id); if(!n) return; el.style.left = n.x + 'px'; el.style.top = n.y + 'px'; });
    renderWires(); scheduleSave();
  }
  toast('Сетка: ' + (window.__snapOn ? 'ВКЛ' : 'ВЫКЛ')); closeDropdown();
});
if($('#btn-flow')) $('#btn-flow').addEventListener('click', ()=>{
  window.__flowOn = !window.__flowOn;
  localStorage.setItem('gb_flow', window.__flowOn ? '1' : '0');
  const bf = $('#btn-flow'); if(bf) bf.classList.toggle('on', window.__flowOn);
  if(window.__flowOn){ ensureFlowLayer(); }
  renderWires();
  toast('Поток: ' + (window.__flowOn ? 'ВКЛ' : 'ВЫКЛ'));
  closeDropdown();
});
if($('#btn-export')) $('#btn-export').addEventListener('click', ()=>{ if(!canEdit()){ toast('Требуются права администратора'); closeDropdown(); return; } const data = JSON.stringify(serialize(), null, 2); const blob = new Blob([data], {type:'application/json'}); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `grid-${currentRoom}-${Date.now()}.json`; a.click(); URL.revokeObjectURL(a.href); toast('JSON сохранён'); closeDropdown(); });
if($('#btn-import')) $('#btn-import').addEventListener('click', ()=>{ if(!canEdit()){ toast('Требуются права администратора'); closeDropdown(); return; } const fi = $('#file-import'); if(fi) fi.click(); closeDropdown(); });
if($('#file-import')) $('#file-import').addEventListener('change', async e => { const f = e.target.files[0]; if(!f) return; if(!canEdit()){ toast('Требуются права администратора'); e.target.value = ''; return; } if(!confirm('Импорт заменит схему?')){ e.target.value = ''; return; } try{ const data = JSON.parse(await f.text()); if(!data.nodes || !data.links) throw new Error('Неверный формат'); deserializeState(data); scheduleSave(); toast('Импортировано'); } catch(err){ toast('Ошибка: ' + err.message); } e.target.value = ''; });
if($('#btn-png')) $('#btn-png').addEventListener('click', async ()=>{
  if(!canEdit()){ toast('Требуются права администратора'); closeDropdown(); return; }
  try{
    toast('Создание PNG...');
    const w = canvasWidth;
    const h = canvasHeight;
    const cvs = document.createElement('canvas');
    cvs.width = w;
    cvs.height = h;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1a2838';
    for(let x = 0; x < w; x += 24){
      for(let y = 0; y < h; y += 24){
        ctx.fillRect(x, y, 1, 1);
      }
    }
    const en = energizedSet();
    state.links.forEach(link => {
      const pts = linkPoints(link);
      if(!pts || pts.length < 2) return;
      const dead = !en.links.has(link.id);
      const fault = link.hasFault && link.faultOn;
      const grounded = link.hasGround && link.groundOn;
      const switchOpen = link.hasSwitch && !link.switchOn;
      const fromNode = findNode(link.from.node);
      const toNode = findNode(link.to.node);
      const psMainOff = (fromNode && fromNode.type === 'substation' && fromNode.mainSwitchOn === false) || (toNode && toNode.type === 'substation' && toNode.mainSwitchOn === false);
      let color;
      if(link.customColor) color = link.customColor;
      else if(fault) color = '#ef4444';
      else if(grounded) color = '#fbbf24';
      else if(dead || switchOpen || psMainOff) color = '#6b7280';
      else if(link.voltage && VOLTAGE_CLASSES[link.voltage]) color = VOLTAGE_CLASSES[link.voltage].color;
      else color = '#22c55e';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if(dead || switchOpen || psMainOff) ctx.setLineDash([8, 6]);
      else if(fault) ctx.setLineDash([3, 4]);
      else if(grounded && !fault) ctx.setLineDash([10, 4, 2, 4]);
      else ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for(let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
      if(!dead && !psMainOff && pts.length >= 2){
        const mid = middleOfPath(pts);
        const dir = directionAtMid(pts, en, link);
        if(dir !== null){
          ctx.save();
          ctx.translate(mid.x, mid.y);
          ctx.rotate(dir * Math.PI / 180);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(-6, -5);
          ctx.lineTo(6, 0);
          ctx.lineTo(-6, 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
      if(link.showLabel && (link.label || link.voltage || link.current)){
        const mid = middleOfPath(pts);
        const angle = angleOfLongestSegment(pts);
        ctx.save();
        ctx.translate(mid.x, mid.y - 16);
        ctx.rotate(angle * Math.PI / 180);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '10.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        const txt = (link.label || '') + (link.voltage ? ' · ' + link.voltage + ' кВ' : '') + (link.current ? ' · ' + link.current + ' А' : '');
        ctx.fillText(txt, 0, 0);
        ctx.restore();
      }
      if(link.switches && link.switches.length > 0){
        link.switches.forEach((sw, swIdx) => {
          const swPt = pointAlongPath(pts, sw.position);
          const offset = (swIdx - (link.switches.length - 1) / 2) * 26;
          const cx = swPt.x + offset;
          const cy = swPt.y;
          const swColor = sw.color || (sw.on ? SWITCH_DEFAULT_ON_COLOR : SWITCH_DEFAULT_OFF_COLOR);
          if(sw.isNR){
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 2]);
            ctx.beginPath();
            ctx.arc(cx, cy, sw.nrRadius || 12.5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = '#ef4444';
            ctx.font = 'bold 9px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('НР', cx, cy + (sw.labelPosition === 'bottom' ? 38 : 24));
          }
          ctx.fillStyle = '#0b1220';
          ctx.strokeStyle = swColor;
          ctx.lineWidth = 2;
          ctx.fillRect(cx - 9, cy - 9, 18, 18);
          ctx.strokeRect(cx - 9, cy - 9, 18, 18);
          ctx.strokeStyle = swColor;
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx - 5, cy);
          ctx.lineTo(cx + 5, sw.on ? cy : cy - 6);
          ctx.stroke();
          if(sw.label){
            ctx.fillStyle = '#fbbf24';
            ctx.font = 'bold 10px system-ui, sans-serif';
            ctx.textAlign = 'center';
            const pos = sw.labelPosition || 'top';
            let lx = cx, ly = cy - 18;
            if(pos === 'bottom') ly = cy + 26;
            else if(pos === 'left'){ lx = cx - 18; ctx.textAlign = 'end'; ly = cy + 4; }
            else if(pos === 'right'){ lx = cx + 18; ctx.textAlign = 'start'; ly = cy + 4; }
            ctx.fillText(sw.label, lx, ly);
          }
        });
      }
      if(layerVisibility.works){
        const worksOnLink = state.works.filter(w => w.linkId === link.id);
        worksOnLink.forEach(work => {
          const pt = pointAlongPath(pts, work.position);
          ctx.fillStyle = '#7c2d12';
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.5;
          ctx.fillRect(pt.x - 18, pt.y - 11, 36, 22);
          ctx.strokeRect(pt.x - 18, pt.y - 11, 36, 22);
          ctx.fillStyle = '#fbbf24';
          ctx.font = 'bold 9px system-ui, sans-serif';
          ctx.textAlign = 'start';
          ctx.fillText(work.team.substring(0, 6), pt.x - 16, pt.y + 3);
        });
      }
      ctx.setLineDash([]);
    });
    state.nodes.forEach(n => {
      if(n.type === 'bend') return;
      let visible = true;
      if(n.type === 'substation') visible = layerVisibility.substation;
      else if(n.type === 'bus') visible = layerVisibility.substation;
      else if(['transformer','ktp','stp'].includes(n.type)) visible = layerVisibility.tp;
      else if(n.type === 'pole') visible = layerVisibility.pole;
      else if(n.type === 'city') visible = layerVisibility.city;
      if(!visible) return;
      const dead = !en.nodes.has(n.id);
      const color = n.customColor || '#38bdf8';
      if(n.type === 'substation'){
        const bw = n.width || 320;
        const bh = 62;
        ctx.fillStyle = '#182535';
        ctx.strokeStyle = dead ? '#4b5563' : color;
        ctx.lineWidth = 2;
        ctx.fillRect(n.x, n.y, bw, bh);
        ctx.strokeRect(n.x, n.y, bw, bh);
        ctx.fillStyle = color;
        ctx.font = `bold ${n.nameFontSize || 14}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(n.name, n.x + bw / 2, n.y + bh / 2);
        const totalPorts = n.ports.length;
        const minPortSpacing = 30;
        const maxPortSpacing = 80;
        let portSpacing = totalPorts > 1 ? (bw - 40) / (totalPorts - 1) : 0;
        portSpacing = Math.max(minPortSpacing, Math.min(maxPortSpacing, portSpacing));
        const totalWidth = (totalPorts - 1) * portSpacing;
        const startX = (bw - totalWidth) / 2;
        n.ports.forEach((port, idx) => {
          const px = totalPorts > 1 ? n.x + startX + idx * portSpacing : n.x + bw / 2;
          const py = n.y + bh + 6;
          ctx.fillStyle = '#2c3f52';
          ctx.strokeStyle = '#4a6b8a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#8aa0b3';
          ctx.font = `${n.portsFontSize || 9}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(port.name, px, py + 10);
        });
      }
      else if(n.type === 'bus'){
        const bw = n.width || 200;
        const bh = n.height || 24;
        ctx.fillStyle = '#182535';
        ctx.strokeStyle = dead ? '#4b5563' : (n.customColor || '#94a3b8');
        ctx.lineWidth = 2;
        ctx.fillRect(n.x, n.y, bw, bh);
        ctx.strokeRect(n.x, n.y, bw, bh);
        ctx.fillStyle = n.customColor || '#94a3b8';
        ctx.font = `bold ${n.nameFontSize || 11}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(n.name, n.x + bw / 2, n.y + bh / 2);
      }
      else if(['transformer','ktp','stp'].includes(n.type)){
        const tw = 130, th = 70;
        ctx.fillStyle = '#182535';
        ctx.strokeStyle = dead ? '#4b5563' : (n.customColor || '#35506b');
        ctx.lineWidth = 1.5;
        ctx.fillRect(n.x, n.y, tw, th);
        ctx.strokeRect(n.x, n.y, tw, th);
        ctx.fillStyle = n.customColor || '#dbe7f1';
        ctx.font = `bold ${n.nameFontSize || 25}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(n.name, n.x + tw / 2, n.y + th / 2 - (n.subName ? 8 : 0));
        if(n.subName){
          ctx.fillStyle = n.customColor || '#8aa0b3';
          ctx.font = `${n.subNameFontSize || 10}px system-ui, sans-serif`;
          ctx.globalAlpha = 0.85;
          ctx.fillText(n.subName, n.x + tw / 2, n.y + th / 2 + 12);
          ctx.globalAlpha = 1;
        }
        if (n.hasSurgeProtection) {
          ctx.fillStyle = '#22c55e';
          ctx.font = 'bold 14px system-ui';
          ctx.textAlign = 'left';
          ctx.fillText('⚡', n.x + 4, n.y + 16);
        }
      }
      else if(n.type === 'pole'){
        ctx.fillStyle = '#0b1220';
        ctx.strokeStyle = dead ? '#4b5563' : color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(n.x + 10, n.y + 10, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      else if(n.type === 'city'){
        const cw = 100, ch = 70;
        ctx.fillStyle = '#182535';
        ctx.strokeStyle = dead ? '#4b5563' : '#35506b';
        ctx.lineWidth = 1.5;
        ctx.fillRect(n.x, n.y, cw, ch);
        ctx.strokeRect(n.x, n.y, cw, ch);
        ctx.fillStyle = '#dbe7f1';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(n.name, n.x + cw / 2, n.y + ch / 2);
      }
    });
    if(layerVisibility.text){
      state.texts.forEach(t => {
        ctx.fillStyle = t.color || '#cbd5e1';
        ctx.font = `${t.fontSize || 14}px system-ui, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(t.text, t.x, t.y);
      });
    }
    cvs.toBlob(b => {
      if(!b){ toast('Ошибка создания PNG'); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = `grid-${currentRoom}-${Date.now()}.png`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast('PNG сохранён');
    }, 'image/png');
    closeDropdown();
  } catch(e){
    toast('PNG: ' + e.message);
    console.error('PNG export error:', e);
  }
});

/* =========================================================
ДЕМО
========================================================= */
function loadDemo(){
  if(!canEdit()){ toast('Требуются права администратора'); return; }
  const p1 = addNode('substation', 200, 200, {name:'Северная', width:340});
  const p2 = addNode('substation', 900, 200, {name:'Южная', width:340});
  const tr = addNode('transformer', 550, 500, {name:'ТП-12', subName:'ул. Ленина', subNameFontSize:10, hasSurgeProtection:true});
  const ktp = addNode('ktp', 750, 500, {name:'КТП-1', subName:'Школа №5', subNameFontSize:10});
  const c1 = addNode('city', 200, 800, {name:'Посёлок'});
  const c2 = addNode('city', 900, 800, {name:'Завод'});
  const pole1 = addNode('pole', 400, 400, {name:'О1'});
  const pole2 = addNode('pole', 650, 400, {name:'О2'});
  const l1 = addLink({node:p1.id, port:'Фидер 1'}, {node:pole1.id, port:'Точка'}, {voltage:'110'});
  const l2 = addLink({node:pole1.id, port:'Точка'}, {node:pole2.id, port:'Точка'}, {voltage:'110'});
  const l3 = addLink({node:pole2.id, port:'Точка'}, {node:tr.id, port:'IN'}, {voltage:'110'});
  const l4 = addLink({node:tr.id, port:'OUT1'}, {node:c1.id, port:'Ввод 1'}, {voltage:'6'});
  const l5 = addLink({node:tr.id, port:'OUT2'}, {node:c2.id, port:'Ввод 1'}, {voltage:'6'});
  const l6 = addLink({node:p2.id, port:'Фидер 1'}, {node:ktp.id, port:'IN'}, {voltage:'35'});
  const l7 = addLink({node:ktp.id, port:'OUT1'}, {node:c2.id, port:'Ввод 2'}, {voltage:'6'});
  l2.switches = [{id:uid('sw'), position:0.5, on:true, label:'Р-1', labelPosition:'top', isNR:true, nrRadius:12.5, color:'#a855f7'}];
  updateLinkSwitchFlags(l2);
  const defaultUntil = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 16);
  addWork(l4.id, {position:0.5, team:'Бригада №3', description:'Замена изолятора', until:defaultUntil});
  clearSelection();
}
if($('#btn-demo')) $('#btn-demo').addEventListener('click', ()=>{
  if(!canEdit()){ toast('Требуются права администратора'); closeDropdown(); return; }
  if(!confirm('Загрузить демо-схему? Текущая схема будет заменена.')) return;
  loadDemo(); scheduleSave(); closeDropdown();
});
