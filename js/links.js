/* =========================================================
ПОРТЫ
========================================================= */
let chain = { active:false, lastNode:null, lastPort:null };
function handlePortClick(nodeId, portName){
  if(!canEdit()){ toast('Требуются права администратора'); return; }
  if(chain.active){
    if(!chain.lastNode){ chain.lastNode = nodeId; chain.lastPort = portName; addPendingVisual(nodeId, portName); toast('Начало цепочки'); return; }
    if(chain.lastNode === nodeId){ toast('Нельзя соединить точки одного объекта'); return; }
    if(linkExists({node:chain.lastNode, port:chain.lastPort}, {node:nodeId, port:portName})){ toast('Уже соединены'); return; }
    const newLink = addLink({node:chain.lastNode, port:chain.lastPort}, {node:nodeId, port:portName});
    if(!newLink) return;
    removePendingVisual(chain.lastNode, chain.lastPort); chain.lastNode = nodeId; chain.lastPort = portName; renderWires(); scheduleSave(); addPendingVisual(nodeId, portName); return;
  }
  if(!state.pendingPort){ state.pendingPort = {node:nodeId, port:portName}; addPendingVisual(nodeId, portName); toast(`Точка ${portName} выбрана`); return; }
  const a = state.pendingPort;
  if(a.node === nodeId && a.port === portName){ clearPending(); return; }
  if(a.node === nodeId){ toast('Нельзя соединить точки одного объекта'); clearPending(); return; }
  if(linkExists(a, {node:nodeId, port:portName})){ toast('Уже соединены'); clearPending(); return; }
  const newLink = addLink({node:a.node, port:a.port}, {node:nodeId, port:portName});
  if(!newLink){ clearPending(); return; }
  scheduleSave(); clearPending();
}
function clearPending(){ if(state.pendingPort) removePendingVisual(state.pendingPort.node, state.pendingPort.port); state.pendingPort = null; state.pendingBend = null; }
function portDotEl(nodeId, portName){
  const el = nodeEl(nodeId); if(!el) return null;
  return el.querySelector(`.dot[data-port="${CSS.escape(portName)}"], .bus-dot[data-port="${CSS.escape(portName)}"], .tp-dot[data-port="${CSS.escape(portName)}"], .pole-dot[data-port="${CSS.escape(portName)}"], .bend-dot[data-port="${CSS.escape(portName)}"]`);
}
function addPendingVisual(nodeId, portName){ portDotEl(nodeId, portName)?.classList.add('pending'); }
function removePendingVisual(nodeId, portName){ portDotEl(nodeId, portName)?.classList.remove('pending'); }
function linkExists(a, b){ return state.links.some(l => (l.from.node === a.node && l.from.port === a.port && l.to.node === b.node && l.to.port === b.port) || (l.to.node === a.node && l.to.port === a.port && l.from.node === b.node && l.from.port === b.port)); }

/* =========================================================
ЛИНИИ + РУБИЛЬНИКИ
========================================================= */
function addLink(from, to, opts={}){
  if(from.node === to.node){ toast('Нельзя соединить точки одного объекта'); return null; }
  const link = {
    id:uid('l'), from, to,
    label:'', voltage:opts.voltage || '6', current:opts.current || '',
    switches:opts.switches || [],
    hasSwitch:false, switchOn:true,
    hasFault:false, faultOn:false,
    hasGround:false, groundOn:false,
    customColor:opts.customColor || null,
    showLabel:opts.showLabel !== undefined ? opts.showLabel : false,
  };
  state.links.push(link);
  updateLinkSwitchFlags(link);
  renderWires();
  return link;
}
function updateLinkSwitchFlags(link){
  link.hasSwitch = link.switches && link.switches.length > 0;
  link.switchOn = !link.switches || link.switches.length === 0 || link.switches.every(sw => sw.on);
}
function migrateLinkSwitches(link){
  if(!link.switches) link.switches = [];
  if(link.hasSwitch && link.switches.length === 0){
    link.switches.push({
      id:uid('sw'), position:0.5, on:link.switchOn !== false,
      label:'', labelPosition:'top', isNR:false, nrRadius:12.5,
      color: null
    });
    if(state.switchOffTimes[link.id] !== undefined){
      state.switchOffTimes[link.switches[0].id] = state.switchOffTimes[link.id];
      delete state.switchOffTimes[link.id];
    }
    if(state.switchTrackEnabled[link.id] !== undefined){
      state.switchTrackEnabled[link.switches[0].id] = state.switchTrackEnabled[link.id];
      delete state.switchTrackEnabled[link.id];
    }
  }
  link.switches.forEach(sw => {
    if(sw.isNR === undefined) sw.isNR = false;
    if(sw.nrRadius === undefined) sw.nrRadius = 12.5;
    if(sw.color === undefined) sw.color = null;
  });
  updateLinkSwitchFlags(link);
  return link;
}
function portAnchor(nodeId, portName){
  const n = findNode(nodeId), el = nodeEl(nodeId); if(!n || !el) return null;
  const cRect = canvas.getBoundingClientRect(), s = scale || 1, dot = portDotEl(nodeId, portName);
  if(dot){ const r = dot.getBoundingClientRect(); return {x:(r.left + r.width / 2 - cRect.left) / s, y:(r.top + r.height / 2 - cRect.top) / s}; }
  const r = el.getBoundingClientRect(); return {x:(r.left + r.width / 2 - cRect.left) / s, y:(r.top + r.height / 2 - cRect.top) / s};
}
function linkPoints(link){
  const a = portAnchor(link.from.node, link.from.port);
  const b = portAnchor(link.to.node, link.to.port);
  if(!a || !b) return null;
  return [a, b];
}
function angleOfLongestSegment(pts){ let bestA=null, bestB=null, bestLen=-1; for(let i=0; i<pts.length-1; i++){ const len=Math.hypot(pts[i+1].x-pts[i].x, pts[i+1].y-pts[i].y); if(len>bestLen){ bestLen=len; bestA=pts[i]; bestB=pts[i+1]; } } if(!bestA || !bestB) return 0; let angle=Math.atan2(bestB.y-bestA.y, bestB.x-bestA.x)*180/Math.PI; if(angle>90) angle-=180; if(angle<-90) angle+=180; return angle; }
function directionAtMid(pts, en, link){ const fromNode=findNode(link.from.node), toNode=findNode(link.to.node); if(!fromNode || !toNode) return null; let startPt, endPt; if(['transformer','ktp','stp'].includes(toNode.type) && link.to.port===toNode.inputPort){ startPt=pts[0]; endPt=pts[pts.length-1]; } else if(['transformer','ktp','stp'].includes(fromNode.type) && link.from.port!==fromNode.inputPort){ startPt=pts[0]; endPt=pts[pts.length-1]; } else { const fromIsSource=ELEMENT_TYPES[fromNode.type]?.kind==='source', toIsSource=ELEMENT_TYPES[toNode.type]?.kind==='source'; if(fromIsSource && !toIsSource){ startPt=pts[0]; endPt=pts[pts.length-1]; } else if(toIsSource && !fromIsSource){ startPt=pts[pts.length-1]; endPt=pts[0]; } else { startPt=pts[0]; endPt=pts[pts.length-1]; } } return Math.atan2(endPt.y-startPt.y, endPt.x-startPt.x)*180/Math.PI; }
function middleOfPath(pts){ let best=null, bestLen=-1; for(let i=0; i<pts.length-1; i++){ const len=Math.hypot(pts[i+1].x-pts[i].x, pts[i+1].y-pts[i].y); if(len>bestLen){ bestLen=len; best={x:(pts[i].x+pts[i+1].x)/2, y:(pts[i].y+pts[i+1].y)/2}; } } return best || pts[0]; }

/* =========================================================
РАЗРЫВ ЛИНИИ НА УЧАСТКИ
========================================================= */
function addBendPointAt(link, evt){
  if(!canEdit()) return;
  const rect = canvasWrap.getBoundingClientRect(), s = scale || 1;
  let px = (evt.clientX - rect.left - panX) / s, py = (evt.clientY - rect.top - panY) / s;
  if(window.__snapOn){ px = Math.round(px / 24) * 24; py = Math.round(py / 24) * 24; }
  const bendX = px, bendY = py;
  const bendNode = {
    id:uid('n'), type:'bend', name:'Точка разрыва',
    x:bendX - 7, y:bendY - 7,
    ports:[{name:'Точка'}],
    hasFault:false, faultOn:false,
    hasGround:false, groundOn:false
  };
  state.nodes.push(bendNode);
  renderNode(bendNode);
  const link1 = {
    id:uid('l'), from:link.from, to:{node:bendNode.id, port:'Точка'},
    label:link.label, voltage:link.voltage, current:link.current,
    switches:[], hasSwitch:false, switchOn:true,
    hasFault:link.hasFault, faultOn:link.faultOn,
    hasGround:link.hasGround, groundOn:link.groundOn,
    customColor:link.customColor, showLabel:link.showLabel
  };
  const link2 = {
    id:uid('l'), from:{node:bendNode.id, port:'Точка'}, to:link.to,
    label:'', voltage:link.voltage, current:link.current,
    switches:[], hasSwitch:false, switchOn:true,
    hasFault:false, faultOn:false,
    hasGround:false, groundOn:false,
    customColor:link.customColor, showLabel:false
  };
  if(link.switches && link.switches.length > 0){
    link.switches.forEach(sw => { link1.switches.push({...sw}); });
    updateLinkSwitchFlags(link1);
    updateLinkSwitchFlags(link2);
  }
  if(state.works){
    state.works.forEach(work => {
      if(work.linkId === link.id){
        if(work.position < 0.5){ work.linkId = link1.id; work.position = work.position * 2; }
        else{ work.linkId = link2.id; work.position = (work.position - 0.5) * 2; }
      }
    });
  }
  state.links.push(link1);
  state.links.push(link2);
  state.links = state.links.filter(l => l.id !== link.id);
  delete state.switchOffTimes[link.id];
  delete state.switchTrackEnabled[link.id];
  state.selected = state.selected.filter(s => !(s.kind === 'link' && s.id === link.id));
  renderWires(); scheduleSave(); updateSelectionVisuals(); renderInspector();
  updateInspectorVisibility();
  toast('Линия разделена на два участка');
}

/* =========================================================
ОБЪЕДИНЕНИЕ ЛИНИЙ
========================================================= */
function mergeLinesAtBend(bendId){
  const bendNode = findNode(bendId);
  if(!bendNode || bendNode.type !== 'bend') return;
  const connectedLinks = state.links.filter(l => l.from.node === bendId || l.to.node === bendId);
  if(connectedLinks.length !== 2){ toast('Нельзя объединить: должно быть ровно 2 линии'); return; }
  const link1 = connectedLinks[0];
  const link2 = connectedLinks[1];
  let from1, to2;
  if(link1.to.node === bendId){ from1 = link1.from; } else { from1 = link1.to; }
  if(link2.from.node === bendId){ to2 = link2.to; } else { to2 = link2.from; }
  const mergedLink = {
    id:uid('l'), from:from1, to:to2,
    label:link1.label || link2.label,
    voltage:link1.voltage, current:link1.current,
    switches:[...(link1.switches || []), ...(link2.switches || [])],
    hasSwitch:false, switchOn:true,
    hasFault:link1.hasFault || link2.hasFault,
    faultOn:link1.faultOn || link2.faultOn,
    hasGround:link1.hasGround || link2.hasGround,
    groundOn:link1.groundOn || link2.groundOn,
    customColor:link1.customColor,
    showLabel:link1.showLabel || link2.showLabel
  };
  updateLinkSwitchFlags(mergedLink);
  state.works.forEach(work => {
    if(work.linkId === link1.id || work.linkId === link2.id){
      const oldLinkId = work.linkId;
      work.linkId = mergedLink.id;
      if(oldLinkId === link2.id) work.position = 0.5 + work.position * 0.5;
      else work.position = work.position * 0.5;
    }
  });
  state.links.push(mergedLink);
  state.links = state.links.filter(l => l.id !== link1.id && l.id !== link2.id);
  delete state.switchOffTimes[link1.id];
  delete state.switchOffTimes[link2.id];
  delete state.switchTrackEnabled[link1.id];
  delete state.switchTrackEnabled[link2.id];
  state.nodes = state.nodes.filter(n => n.id !== bendId);
  const bendEl = nodeEl(bendId);
  if(bendEl) bendEl.remove();
  state.selected = state.selected.filter(s =>
    !(s.kind === 'link' && (s.id === link1.id || s.id === link2.id)) &&
    !(s.kind === 'node' && s.id === bendId)
  );
  renderWires(); scheduleSave(); updateSelectionVisuals(); renderInspector();
  updateInspectorVisibility();
  toast('Линии объединены');
}

/* =========================================================
ОТРИСОВКА ЛИНИЙ
========================================================= */
function renderWires(){
  svg.querySelectorAll('g.wire-group').forEach(g => g.remove());
  const en = energizedSet();
  state.links.forEach(link => {
    const pts = linkPoints(link); if(!pts || pts.length < 2) return;
    const isSelected = state.selected.some(s => s.kind === 'link' && s.id === link.id);
    const d = 'M ' + pts.map(p => `${p.x} ${p.y}`).join(' L ');
    const dead = !en.links.has(link.id);
    const fault = link.hasFault && link.faultOn;
    const grounded = link.hasGround && link.groundOn;
    const switchOpen = link.hasSwitch && !link.switchOn;
    const fromNode = findNode(link.from.node);
    const toNode = findNode(link.to.node);
    const psMainOff = (fromNode && fromNode.type === 'substation' && fromNode.mainSwitchOn === false) ||
                      (toNode && toNode.type === 'substation' && toNode.mainSwitchOn === false);
    let color;
    if(link.customColor) color = link.customColor;
    else if(fault) color = '#ef4444';
    else if(grounded) color = '#fbbf24';
    else if(dead || switchOpen || psMainOff) color = '#6b7280';
    else if(link.voltage && VOLTAGE_CLASSES[link.voltage]) color = VOLTAGE_CLASSES[link.voltage].color;
    else color = '#22c55e';
    const g = svgEl('g', {class:'wire-group'}); g.dataset.id = link.id;
    const hit = svgEl('path', {d, stroke:'transparent', 'stroke-width':'18'}); hit.style.pointerEvents = 'stroke'; hit.style.cursor = 'pointer';
    hit.addEventListener('click', e => { e.stopPropagation(); handleSelectClick(e, {kind:'link', id:link.id}); });
    hit.addEventListener('dblclick', e => { e.stopPropagation(); addBendPointAt(link, e); });
    g.appendChild(hit);
    const vis = svgEl('path', {d, stroke:color, 'stroke-width':isSelected ? 4 : 2.5, 'stroke-linecap':'round', 'stroke-linejoin':'round'});
    vis.style.pointerEvents = 'none';
    if(dead || switchOpen || psMainOff) vis.setAttribute('stroke-dasharray', '8 6');
    if(fault) vis.setAttribute('stroke-dasharray', '3 4');
    if(grounded && !fault) vis.setAttribute('stroke-dasharray', '10 4 2 4');
    if(hasActiveWorkOnLink(link.id) && !dead){
      vis.setAttribute('stroke-dasharray', '12 4');
      const workGlow = svgEl('path', {d, stroke:'#fbbf24', 'stroke-width':isSelected ? 6 : 4.5, 'stroke-linecap':'round', 'stroke-linejoin':'round', opacity:'0.3'});
      workGlow.style.pointerEvents = 'none';
      g.appendChild(workGlow);
    }
    if(isSelected) vis.setAttribute('filter', 'drop-shadow(0 0 6px ' + color + ')');
    g.appendChild(vis);
    if(!dead && !psMainOff && pts.length >= 2){ const mid = middleOfPath(pts), dir = directionAtMid(pts, en, link); if(dir !== null){ const arrow = svgEl('polygon', {points:'-6,-5 6,0 -6,5', fill:color, transform:`translate(${mid.x},${mid.y}) rotate(${dir})`}); arrow.style.pointerEvents = 'none'; g.appendChild(arrow); } }
    if(link.showLabel && (link.label || link.voltage || link.current)){
      const mid = middleOfPath(pts), angle = angleOfLongestSegment(pts);
      const txt = svgEl('text', {x:mid.x, y:mid.y - 16, fill:'#cbd5e1', 'font-size':'10.5', 'font-family':'system-ui, sans-serif', 'text-anchor':'middle', transform:`rotate(${angle} ${mid.x} ${mid.y})`});
      txt.style.pointerEvents = 'none';
      txt.textContent = (link.label || '') + (link.voltage ? ' · ' + link.voltage + ' кВ' : '') + (link.current ? ' · ' + link.current + ' А' : '');
      g.appendChild(txt);
    }
    const mid = middleOfPath(pts);
    if(link.switches && link.switches.length > 0){
      link.switches.forEach((sw, swIdx) => {
        const swPt = pointAlongPath(pts, sw.position);
        const offset = (swIdx - (link.switches.length - 1) / 2) * 26;
        const cx = swPt.x + offset;
        const cy = swPt.y;
        const swColorOn = sw.color || SWITCH_DEFAULT_ON_COLOR;
        const swColorOff = sw.color || SWITCH_DEFAULT_OFF_COLOR;
        const currentSwColor = sw.on ? swColorOn : swColorOff;
        const grp = svgEl('g', {class:'line-badge switch' + (sw.on ? '' : ' open'), transform:`translate(${cx},${cy})`});
        if(sw.isNR){
          const nrRadius = sw.nrRadius || 12.5;
          const nrCircle = svgEl('circle', { cx:0, cy:0, r:nrRadius, fill:'none', stroke:'#ef4444', 'stroke-width':2, 'stroke-dasharray':'4 2' });
          grp.appendChild(nrCircle);
        }
        grp.appendChild(svgEl('rect', {x:-9, y:-9, width:18, height:18, rx:3, fill:'#0b1220', stroke:currentSwColor, 'stroke-width':2}));
        grp.appendChild(svgEl('line', {x1:-5, y1:0, x2:5, y2:sw.on ? 0 : -6, stroke:currentSwColor, 'stroke-width':3, 'stroke-linecap':'round'}));
        if(sw.label){
          const pos = sw.labelPosition || 'top';
          let labelAttrs = {class:'switch-label', 'text-anchor':'middle'};
          if(pos === 'top'){ labelAttrs.x = 0; labelAttrs.y = -18; }
          else if(pos === 'bottom'){ labelAttrs.x = 0; labelAttrs.y = 26; }
          else if(pos === 'left'){ labelAttrs.x = -18; labelAttrs.y = 4; labelAttrs['text-anchor'] = 'end'; }
          else if(pos === 'right'){ labelAttrs.x = 18; labelAttrs.y = 4; labelAttrs['text-anchor'] = 'start'; }
          const lbl = svgEl('text', labelAttrs);
          lbl.textContent = sw.label;
          grp.appendChild(lbl);
        }
        if(sw.isNR){
          const nrLabel = svgEl('text', { x:0, y:sw.labelPosition === 'bottom' ? 38 : 24, 'text-anchor':'middle', fill:'#ef4444', 'font-size':'9', 'font-weight':'700', 'font-family':'system-ui, sans-serif' });
          nrLabel.style.pointerEvents = 'none';
          nrLabel.textContent = 'НР';
          grp.appendChild(nrLabel);
        }
        grp.addEventListener('click', async e => {
          e.stopPropagation();
          if(sw.isNR && !canNR()){ toast('Требуются права для НР'); return; }
          if(!sw.isNR && !canSwitch()){ toast('Требуются права для рубильника'); return; }
          const willOpen = sw.on;
          const swLabel = sw.label || `#${swIdx+1}`;
          if(willOpen && hasActiveWorkOnLink(link.id)){
            const worksOnLink = state.works.filter(w => w.linkId === link.id);
            const workInfo = worksOnLink.map(w => `• ${w.team}: ${w.description || '—'} (до ${formatDateTime(w.until) || '—'})`).join('\n');
            const confirmWork = await showConfirmModal(`⚠️ ВНИМАНИЕ! На линии ведутся работы:\n\n${workInfo}\n\nВы уверены, что хотите ОТКЛЮЧИТЬ рубильник?`, 'Предупреждение: работы на линии');
            if(!confirmWork.ok) return;
          }
          const result = await showConfirmModal(willOpen ? `ОТКЛЮЧИТЬ рубильник «${swLabel}»?` : `Включить рубильник «${swLabel}»?`, willOpen ? 'Отключение' : 'Включение', {checkboxes:[{key:'trackTime', label:'📊 Подсчитывать время отключения', checked:true}]});
          if(!result.ok) return;
          sw.on = !willOpen;
          updateLinkSwitchFlags(link);
          const trackTime = result.options.trackTime !== false;
          if(trackTime){
            if(!sw.on){ state.switchOffTimes[sw.id] = Date.now(); state.switchTrackEnabled[sw.id] = true; }
            else { delete state.switchOffTimes[sw.id]; delete state.switchTrackEnabled[sw.id]; }
          }
          renderWires(); scheduleSave(); updateInfoPanel();
          checkInfoPanelEvents();
          if(trackTime) appendJournal({kind:'switch', text:`Рубильник «${swLabel}» на линии ${link.label || ''}: ${sw.on ? 'включён' : 'ОТКЛЮЧЁН'} (${ROLE_LABELS[currentRole]})`});
          playSound(sw.on ? 'switch_on' : 'switch_off');
          toast(sw.on ? 'Включён' : 'ОТКЛЮЧЁН');
        });
        g.appendChild(grp);
      });
    }
    if(layerVisibility.works){
      const worksOnLink = state.works.filter(w => w.linkId === link.id);
      worksOnLink.forEach((work, idx) => {
        const pt = pointAlongPath(pts, work.position);
        const grp = svgEl('g', {class:'work-badge active', transform:`translate(${pt.x},${pt.y})`});
        grp.appendChild(svgEl('rect', {x:-18, y:-11, width:36, height:22, rx:4, class:'bg'}));
        const icon = svgEl('text', {x:-10, y:4, 'text-anchor':'middle', fill:'#fbbf24', 'font-size':'12'});
        icon.textContent = '👷'; grp.appendChild(icon);
        const label = svgEl('text', {x:4, y:4, 'text-anchor':'start', fill:'#fbbf24', 'font-size':'9', 'font-weight':'600'});
        label.textContent = work.team.substring(0, 6); grp.appendChild(label);
        grp.addEventListener('click', e => {
          e.stopPropagation();
          selectLink(link.id);
          setTimeout(()=>{
            const workEl = document.querySelector(`.work-item[data-work-id="${work.id}"]`);
            if(workEl) workEl.scrollIntoView({behavior:'smooth', block:'center'});
          }, 100);
        });
        const title = svgEl('title', {});
        title.textContent = `Работы: ${work.team}\n${work.description || ''}\nДо: ${formatDateTime(work.until)}`;
        grp.appendChild(title);
        g.appendChild(grp);
      });
    }
    const otherBadges = [];
    if(link.hasFault) otherBadges.push({type:'fault'});
    if(link.hasGround) otherBadges.push({type:'ground'});
    const switchCount = (link.switches && link.switches.length) || 0;
    otherBadges.forEach((b, i) => {
      const dx = (i - (otherBadges.length - 1) / 2) * 34;
      const cx = mid.x + dx + switchCount * 13;
      const cy = mid.y + 18;
      if(b.type === 'fault'){
        const grp = svgEl('g', {class:'line-badge fault' + (link.faultOn ? ' active' : ''), transform:`translate(${cx},${cy})`});
        grp.appendChild(svgEl('circle', {r:10, class:'bg'})); const t = svgEl('text', {y:3, 'text-anchor':'middle', fill:'#fff'}); t.textContent = 'КЗ'; grp.appendChild(t);
        grp.addEventListener('click', e => {
          e.stopPropagation();
          if(!canFaultLine()){ toast('Требуются права для КЗ на линии'); return; }
          link.faultOn = !link.faultOn; renderWires(); scheduleSave(); playSound('fault');
          appendJournal({kind:'fault', text:`КЗ на линии ${link.label || ''}: ${link.faultOn ? 'ЗАФИКСИРОВАНО' : 'снято'} (${ROLE_LABELS[currentRole]})`});
        });
        g.appendChild(grp);
      }
      if(b.type === 'ground'){
        const grp = svgEl('g', {class:'line-badge ground' + (link.groundOn ? ' active' : ''), transform:`translate(${cx},${cy})`});
        grp.appendChild(svgEl('circle', {r:10, class:'bg'})); const t = svgEl('text', {y:3, 'text-anchor':'middle', fill:'#fff'}); t.textContent = '⏚'; grp.appendChild(t);
        grp.addEventListener('click', e => {
          e.stopPropagation();
          if(!canGroundLine()){ toast('Требуются права для заземления на линии'); return; }
          link.groundOn = !link.groundOn; renderWires(); scheduleSave(); playSound('ground');
          appendJournal({kind:'ground', text:`Заземление на линии ${link.label || ''}: ${link.groundOn ? 'ВКЛЮЧЕНО' : 'отключено'} (${ROLE_LABELS[currentRole]})`});
        });
        g.appendChild(grp);
      }
    });
    svg.appendChild(g);
  });
  updateDots(); updateDeadStyles(en); updateFlowAnimation(en); updateMinimap();
}
function updateDots(){ document.querySelectorAll('.dot, .bus-dot, .tp-dot, .pole-dot, .bend-dot').forEach(d => d.classList.remove('connected')); state.links.forEach(link => { portDotEl(link.from.node, link.from.port)?.classList.add('connected'); portDotEl(link.to.node, link.to.port)?.classList.add('connected'); }); }
function updateDeadStyles(en){
  state.nodes.forEach(n => {
    const el = nodeEl(n.id); if(!el) return;
    const dead = !en.nodes.has(n.id);
    el.classList.toggle('dead', dead);
    el.classList.toggle('alarm', (n.hasFault && n.faultOn));
    if(['substation','transformer','ktp','stp'].includes(n.type)) el.classList.toggle('unpowered', dead);
  });
}
function isSource(node){
  if(node.type === 'bus') return false;
  if(['transformer','ktp','stp'].includes(node.type)) return false;
  const def = ELEMENT_TYPES[node.type];
  return def && def.kind === 'source';
}
function isNodeBlocking(node){
  if(!node) return false;
  if(node.hasFault && node.faultOn) return true;
  if(node.hasGround && node.groundOn) return true;
  if(node.type === 'substation' && node.mainSwitchOn === false) return true;
  return false;
}
function isLinkBlocking(link){
  if(!link) return false;
  if(link.hasFault && link.faultOn) return true;
  if(link.hasGround && link.groundOn) return true;
  if(link.switches && link.switches.some(sw => !sw.on)) return true;
  return false;
}

// 🔴 ИСПРАВЛЕННАЯ ФУНКЦИЯ для поддержки старых карт с inputPort = OUT1/OUT2/OUT3
function energizedSet(){
  const liveNodes = new Set();
  const liveLinks = new Set();
  const queue = [];
  state.nodes.forEach(n => {
    if(isSource(n) && !isNodeBlocking(n)){
      liveNodes.add(n.id);
      queue.push({type:'node', id:n.id, viaPort:null});
    }
  });
  while(queue.length){
    const cur = queue.shift();
    if(cur.type === 'node'){
      const curNode = findNode(cur.id);
      state.links.forEach(l => {
        let other = null, curPort = null, otherPort = null;
        if(l.from.node === cur.id){ other = l.to.node; curPort = l.from.port; otherPort = l.to.port; }
        else if(l.to.node === cur.id){ other = l.from.node; curPort = l.to.port; otherPort = l.from.port; }
        else return;
        
        // 🔴 БЛОКИРУЕМ обратный поток через тот же порт, через который пришли
        if(curNode && ['transformer','ktp','stp'].includes(curNode.type)){
          if(cur.viaPort !== null && curPort === cur.viaPort) return;
        }
        
        const otherNode = findNode(other);
        
        if(!isLinkBlocking(l)){
          liveLinks.add(l.id);
          if(!liveNodes.has(other) && otherNode && !isNodeBlocking(otherNode)){
            liveNodes.add(other);
            queue.push({type:'node', id:other, viaPort:otherPort});
          }
        }
      });
    }
  }
  return { nodes:liveNodes, links:liveLinks };
}


/* =========================================================
РИСОВАНИЕ
========================================================= */
let drawing = { active:false, points:[], hover:null }; const drawBanner = $('#draw-banner');
if($('#btn-draw-line')) $('#btn-draw-line').addEventListener('click', ()=>{
  if(!canEdit()){ toast('Требуются права администратора'); closeDropdown(); return; }
  drawing.active = !drawing.active; drawing.points = []; if(drawBanner) drawBanner.classList.toggle('on', drawing.active); const btn = $('#btn-draw-line'); if(btn) btn.classList.toggle('primary', drawing.active);
  if(drawing.active){ chain.active = false; chain.lastNode = null; chain.lastPort = null; const cb = $('#btn-chain'); if(cb) cb.classList.remove('primary'); }
  renderWires(); closeDropdown();
});
if($('#btn-chain')) $('#btn-chain').addEventListener('click', ()=>{
  if(!canEdit()){ toast('Требуются права администратора'); closeDropdown(); return; }
  chain.active = !chain.active; chain.lastNode = null; chain.lastPort = null; const btn = $('#btn-chain'); if(btn) btn.classList.toggle('primary', chain.active);
  if(chain.active){ drawing.active = false; drawing.points = []; if(drawBanner) drawBanner.classList.remove('on'); const db = $('#btn-draw-line'); if(db) db.classList.remove('primary'); clearPending(); }
  renderWires(); closeDropdown();
});
canvas.addEventListener('mousedown', e => { if(!drawing.active || !canEdit() || e.target.closest('.node-el, .busbar, .tp, .ktp, .stp, .pole-el, .bend-node, .text-el')) return; const rect = canvasWrap.getBoundingClientRect(), s = scale || 1; let px = (e.clientX - rect.left - panX) / s, py = (e.clientY - rect.top - panY) / s; if(window.__snapOn){ px = Math.round(px / 24) * 24; py = Math.round(py / 24) * 24; } drawing.points.push({x:px, y:py}); renderWires(); });
canvas.addEventListener('dblclick', e => { if(!drawing.active) return; if(drawing.points.length >= 2){ const nearFrom = findNearestPort(drawing.points[0]), nearTo = findNearestPort(drawing.points[drawing.points.length - 1]); if(nearFrom && nearTo && !(nearFrom.node === nearTo.node && nearFrom.port === nearTo.port)){ addLink(nearFrom, nearTo); scheduleSave(); toast('Линия создана'); } else toast('Нужны объекты по концам'); } drawing.points = []; renderWires(); });
function findNearestPort(p){ let best = null, bestD = 40 * 40; state.nodes.forEach(n => { const el = nodeEl(n.id); if(!el) return; el.querySelectorAll('.dot, .bus-dot, .tp-dot, .pole-dot, .bend-dot').forEach(dot => { const port = dot.dataset.port; if(!port) return; const a = portAnchor(n.id, port); if(!a) return; const d = (a.x - p.x) ** 2 + (a.y - p.y) ** 2; if(d < bestD){ bestD = d; best = {node:n.id, port}; } }); }); return best; }
