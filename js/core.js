/* =========================================================
УТИЛИТЫ И СОСТОЯНИЕ (ядро приложения)
========================================================= */
let state = {
  nodes: [], links: [], texts: [], works: [], nextId: 1,
  selected: [], pendingPort: null, pendingBend: null,
  switchOffTimes: {}, switchTrackEnabled: {}, notes: {}
};
let currentRoom = new URLSearchParams(location.search).get('room') || 'default';
let currentRole = localStorage.getItem('gb_role') || 'viewer';
let currentUser = localStorage.getItem('gb_user') || '';
const $ = s => document.querySelector(s);
const canvas = $('#canvas'), svg = $('#wires'), toastEl = $('#toast'), canvasWrap = $('#canvas-wrap');
const selectionRect = $('#selection-rect');
const ROLE_LABELS = { admin:'Админ', dispatcher:'Диспетчер', viewer:'Наблюдатель' };
const SWITCH_DEFAULT_ON_COLOR = '#f59e0b';
const SWITCH_DEFAULT_OFF_COLOR = '#ef4444';

function toast(m){ toastEl.textContent=m; toastEl.classList.add('show'); clearTimeout(toast._t); toast._t=setTimeout(()=>toastEl.classList.remove('show'),2200); }
function uid(p='id'){ return p+'-'+(state.nextId++); }
function findNode(id){ return state.nodes.find(n=>n.id===id); }
function findLink(id){ return state.links.find(l=>l.id===id); }
function findText(id){ return state.texts.find(t=>t.id===id); }
function findWork(id){ return state.works.find(w=>w.id===id); }
function nodeEl(id){ return canvas.querySelector(`[data-id="${id}"]`); }
function escapeAttr(s){ return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function svgEl(tag, attrs={}){ const el=document.createElementNS('http://www.w3.org/2000/svg',tag); for(const k in attrs) el.setAttribute(k,attrs[k]); return el; }
function isAdmin(){ return currentRole==='admin'; }
function isDispatcher(){ return currentRole==='dispatcher'; }
function isViewer(){ return currentRole==='viewer'; }

let cachedPermissions = null;
let cachedPermissionsUser = null;

/* Права по умолчанию для диспетчера и наблюдателя.
   Используются, если в localStorage/на сервере прав нет (например, после
   реконструкции кода или смены роли через селектор без входа по паролю). */
const DEFAULT_ROLE_PERMISSIONS = {
  dispatcher: ['canSwitch','canNR','canFaultTP','canGroundTP','canNote','canSubName','canSurge','canWork','canFaultLine','canGroundLine','canView'],
  viewer:     ['canView']
};

function getDefaultPermissions(role){
  return DEFAULT_ROLE_PERMISSIONS[role] ? [...DEFAULT_ROLE_PERMISSIONS[role]] : [];
}

function getCachedPermissions(){
  if (cachedPermissionsUser !== currentUser || cachedPermissions === null) {
    let stored = null;
    try { stored = JSON.parse(localStorage.getItem('gb_user_perms_' + currentUser) || 'null'); } catch(e) { stored = null; }
    // Если прав нет или они повреждены — восстанавливаем разумные значения по роли
    if (!Array.isArray(stored) || stored.length === 0) {
      stored = getDefaultPermissions(currentRole);
      if (currentUser) localStorage.setItem('gb_user_perms_' + currentUser, JSON.stringify(stored));
    }
    cachedPermissions = stored;
    cachedPermissionsUser = currentUser;
  }
  return cachedPermissions;
}

function hasPermission(perm) {
  if (currentRole === 'admin') return true;
  return getCachedPermissions().includes(perm);
}
function clearPermissionCache() { cachedPermissions = null; cachedPermissionsUser = null; }

function canEdit(){ return hasPermission('canEdit'); }
function canSwitch(){ return hasPermission('canSwitch'); }
function canNR(){ return hasPermission('canNR'); }
function canFaultTP(){ return hasPermission('canFaultTP'); }
function canGroundTP(){ return hasPermission('canGroundTP'); }
function canNote(){ return hasPermission('canNote'); }
function canSubName(){ return hasPermission('canSubName'); }
function canSurge(){ return hasPermission('canSurge'); }
function canWork(){ return hasPermission('canWork'); }
function canFaultLine(){ return hasPermission('canFaultLine'); }
function canGroundLine(){ return hasPermission('canGroundLine'); }
function canView(){ return true; }
function guardEdit(){ if(!canEdit()){ toast('Требуются права администратора'); return false; } return true; }
window.__snapOn=false; 
window.__flowOn = localStorage.getItem('gb_flow') !== '0';


/* =========================================================
СЕРИАЛИЗАЦИЯ / ДЕСЕРИАЛИЗАЦИЯ СОСТОЯНИЯ
========================================================= */
function serialize(){
  return {
    version:21,
    nodes:state.nodes.map(n => ({id:n.id, type:n.type, name:n.name, x:n.x, y:n.y, width:n.width, height:n.height, ports:n.ports, inputPort:n.inputPort, nameFontSize:n.nameFontSize, subName:n.subName || '', subNameFontSize:n.subNameFontSize || 10, portsFontSize:n.portsFontSize || 9, hasFault:n.hasFault, faultOn:n.faultOn, hasGround:n.hasGround, groundOn:n.groundOn, hasSurgeProtection:!!n.hasSurgeProtection, customColor:n.customColor, mainSwitchOn:n.mainSwitchOn})),
    links:state.links.map(l => ({ id:l.id, from:l.from, to:l.to, label:l.label || '', voltage:l.voltage || '6', current:l.current || '', switches:(l.switches || []).map(sw => ({ id:sw.id, position:sw.position, on:sw.on, label:sw.label || '', labelPosition:sw.labelPosition || 'top', isNR:!!sw.isNR, nrRadius:sw.nrRadius || 12.5, color:sw.color || null })), hasFault:l.hasFault, faultOn:l.faultOn, hasGround:l.hasGround, groundOn:l.groundOn, customColor:l.customColor, showLabel:!!l.showLabel })),
    texts:state.texts,
    works:state.works.map(w => ({ id:w.id, linkId:w.linkId, position:w.position, team:w.team || '', description:w.description || '', until:w.until || '', createdAt:w.createdAt, createdBy:w.createdBy })),
    notes:state.notes, nextId:state.nextId,
    switchOffTimes:state.switchOffTimes || {},
    switchTrackEnabled:state.switchTrackEnabled || {}
  };
}

// 🔴 АВТОМАТИЧЕСКАЯ МИГРАЦИЯ СТАРЫХ КАРТ
function migrateOldMap(data) {
  if (!data) return data;
  if (data.nodes) {
    data.nodes.forEach(n => {
      if (n.hasSurgeProtection === undefined) n.hasSurgeProtection = false;
      if (['transformer','ktp','stp'].includes(n.type)) {
        if (n.inputPort && n.inputPort !== 'IN' && n.inputPort !== null) {
          const hasInPort = n.ports && n.ports.some(p => p.name === 'IN');
          if (hasInPort) n.inputPort = 'IN';
        }
      }
    });
  }
  if (data.links) {
    data.links.forEach(l => {
      if (l.showLabel === undefined) l.showLabel = false;
    });
  }
  return data;
}

function deserializeState(data){
  // 🔴 Миграция старых карт
  data = migrateOldMap(data);
  
  canvas.querySelectorAll('.busbar, .tp, .ktp, .stp, .node-el, .pole-el, .bend-node, .text-el').forEach(n => n.remove());
  svg.querySelectorAll('g.wire-group').forEach(g => g.remove());
  state.nodes = []; state.links = []; state.texts = []; state.works = [];
  state.nextId = data.nextId || 1;
  state.switchOffTimes = data.switchOffTimes || {};
  state.switchTrackEnabled = data.switchTrackEnabled || {};
  state.notes = data.notes || {};
  (data.nodes || []).forEach(n => {
    if(n.x === undefined || n.y === undefined) return;
    const def = ELEMENT_TYPES[n.type] || ELEMENT_TYPES.pole;
    let ports = n.ports || (n.type === 'substation' ? Array.from({length:10}, (_, i) => ({name:`Фидер ${i+1}`})) : (['transformer','ktp','stp'].includes(n.type) ? def.ports.map(name => ({name})) : def.ports.map(name => ({name}))));
    const isTpLike = ['transformer','ktp','stp'].includes(n.type);
    state.nodes.push({
      id:n.id, type:n.type, name:n.name || def.label,
      x:n.x || 0, y:n.y || 0,
      width:n.width || (n.type === 'substation' ? 320 : (n.type === 'bus' ? 200 : undefined)),
      height:n.height || (n.type === 'bus' ? 24 : undefined),
      inputPort:n.inputPort || (isTpLike ? 'IN' : null),
      nameFontSize:n.nameFontSize || (isTpLike ? 25 : (n.type === 'bus' ? 11 : 12)),
      subName:n.subName || '',
      subNameFontSize:n.subNameFontSize || 10,
      portsFontSize:n.portsFontSize || (n.type === 'substation' ? 9 : 10),
      hasFault:!!n.hasFault, faultOn:!!n.faultOn,
      hasGround:!!n.hasGround, groundOn:!!n.groundOn,
      hasSurgeProtection:!!n.hasSurgeProtection,
      customColor:n.customColor || null,
      mainSwitchOn:n.type === 'substation' ? (n.mainSwitchOn !== false) : null,
      ports:ports.map(p => ({name:p.name}))
    });
    renderNode(state.nodes[state.nodes.length - 1]);
  });
  state.links = (data.links || []).map(l => {
    const link = { ...l, switches:(l.switches || []).map(sw => ({ id:sw.id, position:sw.position, on:sw.on, label:sw.label || '', labelPosition:sw.labelPosition || 'top', isNR:!!sw.isNR, nrRadius:sw.nrRadius || 12.5, color:sw.color || null })), hasFault:!!l.hasFault, faultOn:!!l.faultOn, hasGround:!!l.hasGround, groundOn:!!l.groundOn, customColor:l.customColor || null, showLabel:!!l.showLabel };
    migrateLinkSwitches(link);
    return link;
  });
  state.texts = data.texts || [];
  state.works = (data.works || []).map(w => ({ id:w.id, linkId:w.linkId, position:w.position || 0.5, team:w.team || '', description:w.description || '', until:w.until || '', createdAt:w.createdAt || Date.now(), createdBy:w.createdBy || 'admin' })).filter(w => findLink(w.linkId));
  renderWires(); renderTexts(); clearSelection(); checkInfoPanelEvents(); applyLayerVisibility();
  updateInspectorVisibility();
}
