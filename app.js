/* =========================================================
УТИЛИТЫ И СОСТОЯНИЕ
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
function hasPermission(perm) {
  if (currentRole === 'admin') return true;
  if (cachedPermissionsUser !== currentUser) {
    cachedPermissions = JSON.parse(localStorage.getItem('gb_user_perms_' + currentUser) || '[]');
    cachedPermissionsUser = currentUser;
  }
  return cachedPermissions.includes(perm);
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
АВТОРИЗАЦИЯ
========================================================= */
async function checkAuth(){
  const savedUser = localStorage.getItem('gb_user');
  const savedRole = localStorage.getItem('gb_role');
  const savedTime = parseInt(localStorage.getItem('gb_login_time') || '0');
  if(savedUser && savedRole){
    if(savedRole === 'admin'){
      const elapsed = Date.now() - savedTime;
      if(elapsed > 5 * 60 * 1000){
        localStorage.removeItem('gb_user');
        localStorage.removeItem('gb_role');
        localStorage.removeItem('gb_login_time');
        localStorage.removeItem('gb_user_perms_' + savedUser);
        toast('⚠️ Сессия администратора истекла');
      } else {
        currentUser = savedUser;
        currentRole = savedRole;
        localStorage.setItem('gb_login_time', Date.now());
        clearPermissionCache();
        applyRole();
        return true;
      }
    } else {
      currentUser = savedUser;
      currentRole = savedRole;
      clearPermissionCache();
      applyRole();
      return true;
    }
  }
  const modal = $('#login-modal');
  if(modal) modal.classList.add('on');
  const inputU = $('#login-username');
  (async () => {
    try {
      const res = await fetch('api.php?action=users_list');
      const d = await res.json();
      if (d.ok && inputU) {
        inputU.innerHTML = '<option value="">— выберите —</option>' + 
          d.users.map(u => `<option value="${u.username}">${u.username} (${ROLE_LABELS[u.role] || u.role})</option>`).join('');
      }
    } catch(e) {}
  })();
  return new Promise(resolve => {
    const submitBtn = $('#login-submit');
    const inputP = $('#login-password');
    const error = $('#login-error');
    const tryLogin = async () => {
      const username = inputU.value.trim();
      const password = inputP.value;
      if(!username || !password){ error.textContent = 'Введите имя и пароль'; error.style.display = 'block'; return; }
      try {
        const res = await fetch('api.php?action=login', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({username, password}) });
        const d = await res.json();
        if(d.ok){
          currentUser = d.user.username;
          currentRole = d.user.role;
          localStorage.setItem('gb_user', currentUser);
          localStorage.setItem('gb_role', currentRole);
          localStorage.setItem('gb_login_time', Date.now());
          // 🔴 СОХРАНЯЕМ ПРАВА ПРИ ВХОДЕ
          if(d.user.permissions) localStorage.setItem('gb_user_perms_' + currentUser, JSON.stringify(d.user.permissions));
          clearPermissionCache();
          modal.classList.remove('on');
          applyRole();
          resolve(true);
        } else { error.textContent = '❌ ' + (d.error || 'Ошибка'); error.style.display = 'block'; }
      } catch(e){ error.textContent = 'Ошибка связи с сервером'; error.style.display = 'block'; }
    };
    if(submitBtn) submitBtn.onclick = tryLogin;
    if(inputP) inputP.onkeydown = e => { if(e.key==='Enter') tryLogin(); };
    if(inputU) inputU.onkeydown = e => { if(e.key==='Enter') inputP.focus(); };
  });
}
if($('#btn-logout')) $('#btn-logout').addEventListener('click', () => {
  localStorage.removeItem('gb_user');
  localStorage.removeItem('gb_role');
  localStorage.removeItem('gb_login_time');
  if(currentUser) localStorage.removeItem('gb_user_perms_' + currentUser);
  location.reload();
});

/* =========================================================
ТАЙМЕР СЕССИИ АДМИНА
========================================================= */
setInterval(() => {
  if (currentRole === 'admin') {
    const loginTime = parseInt(localStorage.getItem('gb_login_time') || '0');
    if (Date.now() - loginTime > 5 * 60 * 1000) {
      localStorage.removeItem('gb_user');
      localStorage.removeItem('gb_role');
      localStorage.removeItem('gb_login_time');
      toast('⚠️ Сессия администратора завершена');
      location.reload();
    }
  }
}, 30000);
function updateAdminActivity() {
  if (currentRole === 'admin') localStorage.setItem('gb_login_time', Date.now());
}
document.addEventListener('click', updateAdminActivity);
document.addEventListener('keydown', updateAdminActivity);

/* =========================================================
ТЕМА
========================================================= */
let currentTheme = localStorage.getItem('gb_theme') || 'dark';
function applyTheme(){
  if(currentTheme === 'light'){
    document.body.classList.add('light-theme');
    const icon = $('#theme-icon');
    const stateEl = $('#theme-state');
    if(icon) icon.textContent = '☀️';
    if(stateEl) stateEl.textContent = 'Светлая';
  } else {
    document.body.classList.remove('light-theme');
    const icon = $('#theme-icon');
    const stateEl = $('#theme-state');
    if(icon) icon.textContent = '🌙';
    if(stateEl) stateEl.textContent = 'Тёмная';
  }
}
applyTheme();
if($('#btn-theme')) $('#btn-theme').addEventListener('click', ()=>{
  currentTheme = currentTheme === 'light' ? 'dark' : 'light';
  localStorage.setItem('gb_theme', currentTheme);
  applyTheme();
  toast('Тема: ' + (currentTheme === 'light' ? 'Светлая' : 'Тёмная'));
  closeDropdown();
});

/* =========================================================
НАСТРОЙКИ ПОТОКА
========================================================= */
let flowSettings = {
  speed: parseFloat(localStorage.getItem('gb_flow_speed') || '1'),
  width: parseFloat(localStorage.getItem('gb_flow_width') || '2.5'),
  opacity: parseFloat(localStorage.getItem('gb_flow_opacity') || '0.9')
};
function applyFlowSettings(){
  let styleEl = document.getElementById('flow-dynamic-style');
  if(!styleEl){ styleEl = document.createElement('style'); styleEl.id = 'flow-dynamic-style'; document.head.appendChild(styleEl); }
  const duration = (1 / flowSettings.speed).toFixed(2);
  styleEl.textContent = `.wire-flow { stroke-dasharray: 8 14; animation: flowDash ${duration}s linear infinite; pointer-events: none; }`;
}
applyFlowSettings();
function bindFlowSetting(inputId, valId, key, parser){
  const input = $('#'+inputId), val = $('#'+valId);
  if(!input || !val) return;
  input.value = flowSettings[key];
  val.textContent = flowSettings[key].toFixed(1);
  input.addEventListener('input', ()=>{
    flowSettings[key] = parser(input.value);
    val.textContent = flowSettings[key].toFixed(1);
    localStorage.setItem('gb_flow_'+key, flowSettings[key]);
    applyFlowSettings();
    if(typeof flowPaths !== 'undefined'){
      flowPaths.forEach(flow => {
        flow.setAttribute('stroke-width', flowSettings.width);
        flow.setAttribute('opacity', flowSettings.opacity);
      });
    }
  });
}
bindFlowSetting('flow-speed','flow-speed-val','speed',parseFloat);
bindFlowSetting('flow-width','flow-width-val','width',parseFloat);
bindFlowSetting('flow-opacity','flow-opacity-val','opacity',parseFloat);

/* =========================================================
ЗВУКИ
========================================================= */
let soundEnabled = localStorage.getItem('gb_sound') !== '0';
let audioCtx = null;
function getAudioCtx(){ if(!audioCtx){ try{ audioCtx = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){} } return audioCtx; }
function playSound(type){
  if(!soundEnabled) return;
  const ctx = getAudioCtx(); if(!ctx) return;
  const osc = ctx.createOscillator(); const gain = ctx.createGain();
  osc.connect(gain); gain.connect(ctx.destination);
  const presets = { switch_off:{freq:220,duration:0.15,type:'square'}, switch_on:{freq:440,duration:0.1,type:'sine'}, fault:{freq:150,duration:0.3,type:'sawtooth'}, ground:{freq:330,duration:0.2,type:'triangle'}, delete:{freq:180,duration:0.1,type:'square'}, save:{freq:660,duration:0.08,type:'sine'}, alert:{freq:880,duration:0.2,type:'square'}, work:{freq:500,duration:0.25,type:'triangle'} };
  const p = presets[type] || presets.alert;
  osc.type = p.type; osc.frequency.value = p.freq;
  gain.gain.setValueAtTime(0.15, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + p.duration);
  osc.start(); osc.stop(ctx.currentTime + p.duration);
}
function updateSoundState(){
  const st = $('#sound-state');
  const btn = $('#btn-sound');
  if(st) st.textContent = soundEnabled ? 'ВКЛ' : 'ВЫКЛ';
  if(btn) btn.classList.toggle('primary', soundEnabled);
}
if($('#btn-sound')) $('#btn-sound').addEventListener('click', ()=>{
  soundEnabled = !soundEnabled;
  localStorage.setItem('gb_sound', soundEnabled ? '1' : '0');
  updateSoundState();
  toast('Звуки: ' + (soundEnabled ? 'ВКЛ' : 'ВЫКЛ'));
  closeDropdown();
});
updateSoundState();

/* =========================================================
МОДАЛКА ПАРОЛЯ
========================================================= */
function showPasswordModal(){
  return new Promise(resolve => {
    const modal = $('#password-modal'), input = $('#admin-password'), error = $('#password-error');
    const okBtn = $('#pwd-ok'), cancelBtn = $('#pwd-cancel');
    if(!modal) return resolve(false);
    input.value = ''; error.style.display = 'none';
    modal.classList.add('on');
    setTimeout(()=>input.focus(), 100);
    const cleanup = ()=>{ modal.classList.remove('on'); if(okBtn) okBtn.onclick = null; if(cancelBtn) cancelBtn.onclick = null; if(input) input.onkeydown = null; };
    const tryLogin = async ()=>{
      const pwd = input.value;
      if(!pwd){ error.textContent = 'Введите пароль'; error.style.display = 'block'; return; }
      try{
        const res = await fetch('api.php?action=auth', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({password:pwd}) });
        const d = await res.json();
        if(d.ok){ cleanup(); resolve(true); }
        else{ error.textContent = '❌ ' + (d.error || 'Неверный пароль'); error.style.display = 'block'; input.select(); }
      }catch(e){ error.textContent = 'Ошибка связи с сервером'; error.style.display = 'block'; }
    };
    if(okBtn) okBtn.onclick = tryLogin;
    if(cancelBtn) cancelBtn.onclick = ()=>{ cleanup(); resolve(false); };
    if(input) input.onkeydown = e => { if(e.key==='Enter') tryLogin(); if(e.key==='Escape'){ cleanup(); resolve(false); } };
  });
}

/* =========================================================
МОДАЛКА ПОДТВЕРЖДЕНИЯ
========================================================= */
function showConfirmModal(message, title='Подтверждение', options={}){
  return new Promise(resolve => {
    const modal = $('#confirm-modal'), msgEl = $('#confirm-message'), titleEl = $('#confirm-title'), optionsEl = $('#confirm-options');
    const okBtn = $('#confirm-ok'), cancelBtn = $('#confirm-cancel');
    if(!modal) return resolve({ok:false, options:{}});
    if(titleEl) titleEl.textContent = title;
    if(msgEl) msgEl.textContent = message;
    if(optionsEl) optionsEl.innerHTML = '';
    const optionValues = {};
    if(options.checkboxes && options.checkboxes.length){
      options.checkboxes.forEach(opt => {
        const wrap = document.createElement('label'); wrap.className = 'field checkbox'; wrap.style.marginBottom = '6px';
        const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = opt.checked !== false;
        const txt = document.createElement('span'); txt.textContent = opt.label;
        wrap.appendChild(cb); wrap.appendChild(txt);
        optionsEl.appendChild(wrap);
        optionValues[opt.key] = cb.checked;
        cb.addEventListener('change', ()=>{ optionValues[opt.key] = cb.checked; });
      });
    }
    modal.classList.add('on');
    const cleanup = ()=>{ modal.classList.remove('on'); if(okBtn) okBtn.onclick = null; if(cancelBtn) cancelBtn.onclick = null; };
    if(okBtn) okBtn.onclick = ()=>{ cleanup(); resolve({ ok:true, options:optionValues }); };
    if(cancelBtn) cancelBtn.onclick = ()=>{ cleanup(); resolve({ ok:false, options:optionValues }); };
    modal.onclick = (e)=>{ if(e.target===modal){ cleanup(); resolve({ ok:false, options:optionValues }); } };
  });
}

/* =========================================================
ПРАВА ПОЛЬЗОВАТЕЛЕЙ
========================================================= */
function showPermissionsModal(userId, username, permissions) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay on';
  overlay.innerHTML = `<div class="modal" style="width:500px">
    <div class="modal-head"><span>⚙️ Права пользователя: ${username}</span><span class="close" id="perm-close">✕</span></div>
    <div class="modal-body">
      <div class="muted" style="margin-bottom:12px;">Отметьте права:</div>
      <div class="perm-list">
        <label class="field checkbox"><input type="checkbox" data-perm="canEdit" ${permissions.includes('canEdit')?'checked':''}><span>✏️ Редактирование схем</span></label>
        <label class="field checkbox"><input type="checkbox" data-perm="canSwitch" ${permissions.includes('canSwitch')?'checked':''}><span>🔌 Рубильники</span></label>
        <label class="field checkbox"><input type="checkbox" data-perm="canNR" ${permissions.includes('canNR')?'checked':''}><span>⚡ НР (нормальные разрывы)</span></label>
        <label class="field checkbox"><input type="checkbox" data-perm="canFaultTP" ${permissions.includes('canFaultTP')?'checked':''}><span>💥 КЗ на ТП</span></label>
        <label class="field checkbox"><input type="checkbox" data-perm="canGroundTP" ${permissions.includes('canGroundTP')?'checked':''}><span>⏚ Заземления на ТП</span></label>
        <label class="field checkbox"><input type="checkbox" data-perm="canNote" ${permissions.includes('canNote')?'checked':''}><span>📝 Примечания</span></label>
        <label class="field checkbox"><input type="checkbox" data-perm="canSubName" ${permissions.includes('canSubName')?'checked':''}><span>📋 Вторая подпись ТП</span></label>
        <label class="field checkbox"><input type="checkbox" data-perm="canSurge" ${permissions.includes('canSurge')?'checked':''}><span>⚡ Грозозащита</span></label>
        <label class="field checkbox"><input type="checkbox" data-perm="canWork" ${permissions.includes('canWork')?'checked':''}><span>👷 Работы на линиях</span></label>
        <label class="field checkbox"><input type="checkbox" data-perm="canFaultLine" ${permissions.includes('canFaultLine')?'checked':''}><span>💥 КЗ на линии</span></label>
        <label class="field checkbox"><input type="checkbox" data-perm="canGroundLine" ${permissions.includes('canGroundLine')?'checked':''}><span>⏚ Заземления на линии</span></label>
        <label class="field checkbox"><input type="checkbox" data-perm="canView" ${permissions.includes('canView')?'checked':''}><span>👁 Просмотр</span></label>
      </div>
    </div>
    <div class="modal-footer"><button class="btn" id="perm-cancel">Отмена</button><button class="btn primary" id="perm-save">Сохранить</button></div>
  </div>`;
  document.body.appendChild(overlay);
  overlay.querySelector('#perm-close').onclick = () => overlay.remove();
  overlay.querySelector('#perm-cancel').onclick = () => overlay.remove();
  overlay.querySelector('#perm-save').onclick = async () => {
    const newPerms = [...overlay.querySelectorAll('[data-perm]:checked')].map(cb => cb.dataset.perm);
    try {
      const res = await fetch('api.php?action=user_permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: userId, permissions: newPerms })
      });
      const d = await res.json();
      if(!d.ok){ toast('Ошибка сохранения: ' + (d.error || '')); return; }
    } catch(e) { toast('Ошибка связи с сервером'); return; }
    localStorage.setItem('gb_user_perms_' + username, JSON.stringify(newPerms));
    clearPermissionCache();
    toast('Права сохранены');
    overlay.remove();
  };
  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
}

/* =========================================================
АДМИН-ПАНЕЛЬ
========================================================= */
async function loadUsersList(){
  const res = await fetch('api.php?action=users_list');
  const d = await res.json();
  if(!d.ok) return;
  const list = $('#users-list');
  if(!list) return;
  list.innerHTML = '';
  d.users.forEach(u => {
    const div = document.createElement('div');
    div.className = 'user-item';
    div.innerHTML = `
      <div class="user-info">
        <div class="user-name">${escapeAttr(u.username)}</div>
        <div class="user-role">${ROLE_LABELS[u.role] || u.role}</div>
      </div>
      <div class="user-actions">
        <select class="user-role-select" data-id="${u.id}" ${u.id==='admin'?'disabled':''}>
          <option value="viewer" ${u.role==='viewer'?'selected':''}>Наблюдатель</option>
          <option value="dispatcher" ${u.role==='dispatcher'?'selected':''}>Диспетчер</option>
          <option value="admin" ${u.role==='admin'?'selected':''}>Админ</option>
        </select>
        ${u.id!=='admin' ? `<button class="btn small user-permissions" data-id="${u.id}" title="Права">⚙️</button>` : ''}
        ${u.id!=='admin' ? `<button class="btn small danger user-del" data-id="${u.id}">✕</button>` : ''}
      </div>`;
    list.appendChild(div);
  });
  list.querySelectorAll('.user-role-select').forEach(sel => {
    sel.addEventListener('change', async e => {
      const id = e.target.dataset.id;
      const role = e.target.value;
      await fetch('api.php?action=users_update', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({id, role}) });
      toast('Роль обновлена');
    });
  });
  list.querySelectorAll('.user-del').forEach(btn => {
    btn.addEventListener('click', async e => {
      if(!confirm('Удалить пользователя?')) return;
      const id = e.target.dataset.id;
      await fetch('api.php?action=users_delete', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({id}) });
      loadUsersList();
      toast('Пользователь удалён');
    });
  });
  list.querySelectorAll('.user-permissions').forEach(btn => {
    btn.addEventListener('click', async e => {
      const userId = btn.dataset.id;
      const user = d.users.find(u => u.id === userId);
      if (!user) return;
      try {
        const permRes = await fetch(`api.php?action=user_permissions&id=${userId}`);
        const permData = await permRes.json();
        const permissions = permData.ok ? permData.permissions : (user.permissions || []);
        showPermissionsModal(userId, user.username, permissions);
      } catch(e) {
        showPermissionsModal(userId, user.username, []);
      }
    });
  });
}
if($('#btn-admin-panel')) $('#btn-admin-panel').addEventListener('click', async () => {
  if(!isAdmin()){ toast('Только для администратора'); return; }
  await loadUsersList();
  const modal = $('#admin-modal');
  if(modal) modal.classList.add('on');
  closeDropdown();
});
if($('#admin-close')) $('#admin-close').addEventListener('click', ()=>{ const m=$('#admin-modal'); if(m) m.classList.remove('on'); });
if($('#btn-create-user')) $('#btn-create-user').addEventListener('click', async () => {
  const username = $('#new-username').value.trim();
  const password = $('#new-password').value.trim();
  const role = $('#new-role').value;
  if(!username || !password){ toast('Заполните все поля'); return; }
  const res = await fetch('api.php?action=users_create', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({username, password, role}) });
  const d = await res.json();
  if(d.ok){
    toast('Пользователь создан');
    $('#new-username').value = '';
    $('#new-password').value = '';
    loadUsersList();
  } else {
    toast(d.error || 'Ошибка');
  }
});

/* =========================================================
СЛОИ
========================================================= */
const layerVisibility = { substation:true, tp:true, pole:true, city:true, lines:true, text:true, works:true };
function applyLayerVisibility(){
  state.nodes.forEach(n => {
    const el = nodeEl(n.id); if(!el) return;
    let visible = true;
    if(n.type === 'substation' || n.type === 'bus') visible = layerVisibility.substation;
    else if(['transformer','ktp','stp'].includes(n.type)) visible = layerVisibility.tp;
    else if(n.type === 'pole') visible = layerVisibility.pole;
    else if(n.type === 'city') visible = layerVisibility.city;
    else if(n.type === 'bend') visible = layerVisibility.lines;
    el.style.visibility = visible ? '' : 'hidden';
  });
  state.texts.forEach(t => {
    const el = canvas.querySelector(`.text-el[data-id="${t.id}"]`);
    if(el) el.style.visibility = layerVisibility.text ? '' : 'hidden';
  });
  svg.style.visibility = layerVisibility.lines ? '' : 'hidden';
  updateMinimap();
}
['substation','tp','pole','city','lines','text','works'].forEach(layer => {
  const cb = $('#layer-'+layer);
  if(cb) cb.addEventListener('change', ()=>{ layerVisibility[layer] = cb.checked; applyLayerVisibility(); renderWires(); });
});
function formatDuration(ms){ if(!ms||ms<=0) return 'только что'; const sec=Math.floor(ms/1000); if(sec<60) return sec+' сек'; const min=Math.floor(sec/60); if(min<60) return min+' мин '+(sec%60)+' сек'; const hr=Math.floor(min/60); if(hr<24) return hr+' ч '+(min%60)+' мин'; return Math.floor(hr/24)+' дн '+(hr%24)+' ч'; }
function formatDateTime(iso){
  if(!iso) return '—';
  try{
    const d = new Date(iso);
    return d.toLocaleString('ru-RU', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' });
  }catch(e){ return iso; }
}

/* =========================================================
ПАН (ПКМ)
========================================================= */
let panX = 0, panY = 0, scale = 1, isPanning = false, startPanX = 0, startPanY = 0;
function updateCanvasTransform(){ canvas.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`; canvas._scale = scale; updateMinimap(); }
canvasWrap.addEventListener('mousedown', e => { if(e.button === 2){ e.preventDefault(); isPanning = true; startPanX = e.clientX - panX; startPanY = e.clientY - panY; canvasWrap.classList.add('panning'); } });
window.addEventListener('mousemove', e => { if(isPanning){ panX = e.clientX - startPanX; panY = e.clientY - startPanY; updateCanvasTransform(); } });
window.addEventListener('mouseup', ()=>{ if(isPanning){ isPanning = false; canvasWrap.classList.remove('panning'); } });
canvasWrap.addEventListener('contextmenu', e => e.preventDefault());

/* =========================================================
ЗУМ К КУРСОРУ
========================================================= */
canvasWrap.addEventListener('wheel', e => {
  e.preventDefault();
  const rect = canvasWrap.getBoundingClientRect();
  const mouseX = e.clientX - rect.left;
  const mouseY = e.clientY - rect.top;
  const canvasX = (mouseX - panX) / scale;
  const canvasY = (mouseY - panY) / scale;
  const delta = e.deltaY > 0 ? 0.9 : 1.1;
  const newScale = Math.min(3, Math.max(0.2, scale * delta));
  panX = mouseX - canvasX * newScale;
  panY = mouseY - canvasY * newScale;
  scale = newScale;
  updateCanvasTransform();
  updateZoomLabel();
}, {passive:false});

/* =========================================================
МИНИ-КАРТА
========================================================= */
const minimapCanvas = $('#minimap-canvas');
const minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
const minimapViewport = $('#minimap-viewport');
let CANVAS_W = 3200, CANVAS_H = 2000;
function updateMinimap(){
  if(!minimapCtx || !minimapCanvas) return;
  const w = minimapCanvas.width, h = minimapCanvas.height;
  const sx = w / CANVAS_W, sy = h / CANVAS_H;
  minimapCtx.fillStyle = document.body.classList.contains('light-theme') ? '#f0f4f8' : '#0b1220';
  minimapCtx.fillRect(0, 0, w, h);
  if(layerVisibility.lines){
    state.links.forEach(link => {
      const pts = linkPoints(link); if(!pts || pts.length < 2) return;
      const en = energizedSet(); const dead = !en.links.has(link.id);
      const baseColor = link.customColor || (link.voltage && VOLTAGE_CLASSES[link.voltage] ? VOLTAGE_CLASSES[link.voltage].color : '#22c55e');
      minimapCtx.strokeStyle = dead ? '#4b5563' : baseColor;
      minimapCtx.lineWidth = 1; minimapCtx.beginPath();
      minimapCtx.moveTo(pts[0].x * sx, pts[0].y * sy);
      for(let i = 1; i < pts.length; i++) minimapCtx.lineTo(pts[i].x * sx, pts[i].y * sy);
      minimapCtx.stroke();
    });
  }
  state.nodes.forEach(n => {
    let visible = true;
    if(n.type === 'substation') visible = layerVisibility.substation;
    else if(n.type === 'bus') visible = layerVisibility.substation;
    else if(['transformer','ktp','stp'].includes(n.type)) visible = layerVisibility.tp;
    else if(n.type === 'pole') visible = layerVisibility.pole;
    else if(n.type === 'city') visible = layerVisibility.city;
    else if(n.type === 'bend') visible = false;
    if(!visible) return;
    const x = n.x * sx, y = n.y * sy;
    const color = n.customColor || (n.type === 'substation' ? '#38bdf8' : (n.type === 'bus' ? '#94a3b8' : '#dbe7f1'));
    if(n.type === 'substation'){ minimapCtx.fillStyle = color; minimapCtx.fillRect(x, y, (n.width || 320) * sx, 62 * sy); }
    else if(n.type === 'bus'){ minimapCtx.fillStyle = color; minimapCtx.fillRect(x, y, (n.width || 200) * sx, (n.height || 24) * sy); }
    else if(['transformer','ktp','stp'].includes(n.type)){ minimapCtx.fillStyle = color; minimapCtx.fillRect(x, y, 130 * sx, 70 * sy); }
    else if(n.type === 'pole'){ minimapCtx.fillStyle = color; minimapCtx.beginPath(); minimapCtx.arc(x + 10 * sx, y + 10 * sy, 3, 0, Math.PI * 2); minimapCtx.fill(); }
    else { minimapCtx.fillStyle = color; minimapCtx.fillRect(x, y, 70 * sx, 40 * sy); }
  });
  if(layerVisibility.works && state.works){
    state.works.forEach(work => {
      const link = findLink(work.linkId); if(!link) return;
      const pts = linkPoints(link); if(!pts || pts.length < 2) return;
      const pt = pointAlongPath(pts, work.position);
      minimapCtx.fillStyle = '#f59e0b';
      minimapCtx.beginPath(); minimapCtx.arc(pt.x * sx, pt.y * sy, 4, 0, Math.PI * 2); minimapCtx.fill();
    });
  }
  const wrapRect = canvasWrap.getBoundingClientRect();
  const vpLeft = (-panX / scale) * sx, vpTop = (-panY / scale) * sy;
  const vpWidth = (wrapRect.width / scale) * sx, vpHeight = (wrapRect.height / scale) * sy;
  if(minimapViewport){
    const mmRect = minimapCanvas.getBoundingClientRect();
    const mmW = mmRect.width, mmH = mmRect.height;
    const cssLeft = (vpLeft / sx) * (mmW / w);
    const cssTop = (vpTop / sy) * (mmH / h);
    const cssWidth = (vpWidth / sx) * (mmW / w);
    const cssHeight = (vpHeight / sy) * (mmH / h);
    minimapViewport.style.left = cssLeft + 'px';
    minimapViewport.style.top = cssTop + 'px';
    minimapViewport.style.width = cssWidth + 'px';
    minimapViewport.style.height = cssHeight + 'px';
  }
}
if(minimapCanvas){
  minimapCanvas.addEventListener('click', e => {
    if(minimapDrag.active) return;
    const rect = minimapCanvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) / rect.width, my = (e.clientY - rect.top) / rect.height;
    const targetX = mx * CANVAS_W, targetY = my * CANVAS_H;
    const wrapRect = canvasWrap.getBoundingClientRect();
    panX = -(targetX * scale - wrapRect.width / 2);
    panY = -(targetY * scale - wrapRect.height / 2);
    updateCanvasTransform();
  });
}
let minimapDrag = { active:false, startX:0, startY:0, startPanX:0, startPanY:0 };
if(minimapViewport){
  minimapViewport.addEventListener('mousedown', e => {
    e.preventDefault(); e.stopPropagation();
    minimapDrag.active = true;
    minimapDrag.startX = e.clientX;
    minimapDrag.startY = e.clientY;
    minimapDrag.startPanX = panX;
    minimapDrag.startPanY = panY;
    minimapViewport.classList.add('dragging');
  });
}
window.addEventListener('mousemove', e => {
  if(!minimapDrag.active) return;
  const mmRect = minimapCanvas.getBoundingClientRect();
  const wrapRect = canvasWrap.getBoundingClientRect();
  const dx = e.clientX - minimapDrag.startX;
  const dy = e.clientY - minimapDrag.startY;
  const scaleRatio = CANVAS_W / mmRect.width;
  const viewScale = wrapRect.width / mmRect.width;
  panX = minimapDrag.startPanX - dx * scaleRatio / viewScale * scale;
  panY = minimapDrag.startPanY - dy * scaleRatio / viewScale * scale;
  updateCanvasTransform();
});
window.addEventListener('mouseup', ()=>{
  if(minimapDrag.active){
    minimapDrag.active = false;
    if(minimapViewport) minimapViewport.classList.remove('dragging');
  }
});

/* =========================================================
УПРАВЛЕНИЕ МИНИ-КАРТОЙ
========================================================= */
let minimapVisible = localStorage.getItem('gb_minimap') !== '0';
function applyMinimapVisibility() {
  const minimap = $('#minimap');
  const restoreBtn = $('#minimap-restore');
  const icon = $('#minimap-icon');
  const stateLabel = $('#minimap-state');
  if (!minimap || !restoreBtn) return;
  if (minimapVisible) {
    minimap.classList.remove('hidden');
    restoreBtn.classList.remove('visible');
    if (icon) icon.textContent = '🗺️';
    if (stateLabel) stateLabel.textContent = 'ВКЛ';
  } else {
    minimap.classList.add('hidden');
    restoreBtn.classList.add('visible');
    if (icon) icon.textContent = '🚫';
    if (stateLabel) stateLabel.textContent = 'ВЫКЛ';
  }
}
function toggleMinimap() {
  minimapVisible = !minimapVisible;
  localStorage.setItem('gb_minimap', minimapVisible ? '1' : '0');
  applyMinimapVisibility();
  toast('Мини-карта: ' + (minimapVisible ? 'ВКЛ' : 'ВЫКЛ'));
}
if($('#btn-minimap')) $('#btn-minimap').addEventListener('click', () => { toggleMinimap(); closeDropdown(); });
if($('#minimap-close')) $('#minimap-close').addEventListener('click', (e) => {
  e.stopPropagation();
  minimapVisible = false;
  localStorage.setItem('gb_minimap', '0');
  applyMinimapVisibility();
  toast('Мини-карта скрыта');
});
if($('#minimap-restore')) $('#minimap-restore').addEventListener('click', () => {
  minimapVisible = true;
  localStorage.setItem('gb_minimap', '1');
  applyMinimapVisibility();
  toast('Мини-карта показана');
});
applyMinimapVisibility();

/* =========================================================
АНИМАЦИЯ ПОТОКА
========================================================= */
let renderWiresRAF = null;
function renderWiresThrottled(){ if(renderWiresRAF) return; renderWiresRAF = requestAnimationFrame(()=>{ renderWires(); renderWiresRAF = null; }); }
let flowLayer = null, flowPaths = new Map();
function ensureFlowLayer(){
  if(!flowLayer){
    flowLayer = svgEl('g', { id:'flow-layer' });
    flowLayer.style.pointerEvents = 'none';
    if(svg.firstChild) svg.insertBefore(flowLayer, svg.firstChild);
    else svg.appendChild(flowLayer);
  }
  return flowLayer;
}
function updateFlowAnimation(en){
  const layer = ensureFlowLayer();
  if(!window.__flowOn){
    for(const [id,flow] of flowPaths) flow.remove();
    flowPaths.clear();
    return;
  }
  layer.style.display = '';
  const activeIds = new Set();
  state.links.forEach(link => {
    const pts = linkPoints(link); if(!pts || pts.length < 2) return;
    if(!en.links.has(link.id) || isLinkBlocking(link)) return;
    const fromNode = findNode(link.from.node);
    const toNode = findNode(link.to.node);
    if(fromNode && fromNode.type === 'substation' && fromNode.mainSwitchOn === false) return;
    if(toNode && toNode.type === 'substation' && toNode.mainSwitchOn === false) return;
    activeIds.add(link.id);
    const d = 'M ' + pts.map(p => `${p.x} ${p.y}`).join(' L ');
    let color = link.customColor || (link.voltage && VOLTAGE_CLASSES[link.voltage] ? VOLTAGE_CLASSES[link.voltage].color : '#22c55e');
    if(link.hasFault && link.faultOn) color = '#ef4444';
    else if(link.hasGround && link.groundOn) color = '#fbbf24';
    let flow = flowPaths.get(link.id);
    if(!flow){
      flow = svgEl('path', { stroke:color, 'stroke-width':flowSettings.width, 'stroke-linecap':'round', class:'wire-flow', opacity:flowSettings.opacity });
      flow.style.pointerEvents = 'none';
      layer.appendChild(flow);
      flowPaths.set(link.id, flow);
    }
    flow.setAttribute('d', d);
    flow.setAttribute('stroke', color);
    flow.setAttribute('stroke-width', flowSettings.width);
    flow.setAttribute('opacity', flowSettings.opacity);
  });
  for(const [id,flow] of flowPaths){
    if(!activeIds.has(id)){ flow.remove(); flowPaths.delete(id); }
  }
}

/* =========================================================
ТОЧКА НА ЛИНИИ ПО ДОЛЕ
========================================================= */
function pointAlongPath(pts, t){
  if(!pts || pts.length < 2) return pts ? pts[0] : {x:0,y:0};
  t = Math.max(0, Math.min(1, t));
  let totalLen = 0;
  const segLens = [];
  for(let i = 0; i < pts.length - 1; i++){
    const len = Math.hypot(pts[i+1].x - pts[i].x, pts[i+1].y - pts[i].y);
    segLens.push(len);
    totalLen += len;
  }
  if(totalLen === 0) return pts[0];
  const targetLen = t * totalLen;
  let acc = 0;
  for(let i = 0; i < segLens.length; i++){
    if(acc + segLens[i] >= targetLen){
      const localT = segLens[i] > 0 ? (targetLen - acc) / segLens[i] : 0;
      return { x:pts[i].x + (pts[i+1].x - pts[i].x) * localT, y:pts[i].y + (pts[i+1].y - pts[i].y) * localT };
    }
    acc += segLens[i];
  }
  return pts[pts.length - 1];
}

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

/* =========================================================
ТЕКСТ
========================================================= */
let textMode = false; let pendingTextPos = null; const textModal = $('#text-modal');
if($('#btn-add-text')) $('#btn-add-text').addEventListener('click', ()=>{
  if(!canEdit()){ toast('Требуются права администратора'); return; }
  textMode = !textMode; $('#btn-add-text').classList.toggle('primary', textMode);
  toast(textMode ? 'Кликните на поле, чтобы добавить текст' : 'Режим текста отключён');
});
canvas.addEventListener('click', e => {
  if(textMode && !e.target.closest('.node-el, .busbar, .tp, .ktp, .stp, .pole-el, .bend-node, .text-el')){
    const rect = canvasWrap.getBoundingClientRect();
    const x = (e.clientX - rect.left - panX) / scale;
    const y = (e.clientY - rect.top - panY) / scale;
    pendingTextPos = {x, y};
    const ti = $('#text-input');
    const tsi = $('#text-size-input');
    const tci = $('#text-color-input');
    if(ti) ti.value = '';
    if(tsi) tsi.value = '14';
    if(tci) tci.value = '#cbd5e1';
    if(textModal) textModal.classList.add('on');
    setTimeout(()=>{ if(ti) ti.focus(); }, 100);
    textMode = false;
    const btn = $('#btn-add-text');
    if(btn) btn.classList.remove('primary');
  }
});
if($('#text-close')) $('#text-close').addEventListener('click', ()=>{ if(textModal) textModal.classList.remove('on'); });
if($('#text-cancel')) $('#text-cancel').addEventListener('click', ()=>{ if(textModal) textModal.classList.remove('on'); });
if(textModal) textModal.addEventListener('click', e => { if(e.target === textModal) textModal.classList.remove('on'); });
if($('#text-ok')) $('#text-ok').onclick = ()=>{
  const ti = $('#text-input');
  const tsi = $('#text-size-input');
  const tci = $('#text-color-input');
  if(!ti || !tsi || !tci || !pendingTextPos){ if(textModal) textModal.classList.remove('on'); return; }
  const txt = ti.value.trim();
  if(!txt){ if(textModal) textModal.classList.remove('on'); return; }
  const fontSize = parseInt(tsi.value, 10) || 14;
  const color = tci.value;
  if(pendingTextPos.editId){ const t = findText(pendingTextPos.editId); if(t){ t.text = txt; t.fontSize = fontSize; t.color = color; } toast('Текст обновлён'); }
  else { state.texts.push({id:uid('t'), x:pendingTextPos.x, y:pendingTextPos.y, text:txt, fontSize, color}); toast('Текст добавлен'); }
  renderTexts(); scheduleSave(); if(textModal) textModal.classList.remove('on'); pendingTextPos = null;
};
function renderTexts(){
  canvas.querySelectorAll('.text-el').forEach(el => el.remove());
  state.texts.forEach(t => {
    const isSelected = state.selected.some(s => s.kind === 'text' && s.id === t.id);
    const isMulti = state.selected.length > 1 && isSelected;
    const el = document.createElement('div');
    el.className = 'text-el' + (isSelected ? (isMulti ? ' multi-selected' : ' selected') : '');
    el.dataset.id = t.id; el.style.left = t.x + 'px'; el.style.top = t.y + 'px';
    el.style.fontSize = t.fontSize + 'px'; el.style.color = t.color; el.textContent = t.text;
    el.addEventListener('mousedown', e => {
      if(!canEdit()) return; e.stopPropagation();
      const sx = e.clientX, sy = e.clientY, ox = t.x, oy = t.y, s = scale || 1;
      let moved = false;
      function mv(ev){ if(Math.abs(ev.clientX - sx) > 2 || Math.abs(ev.clientY - sy) > 2) moved = true; t.x = Math.max(0, ox + (ev.clientX - sx) / s); t.y = Math.max(0, oy + (ev.clientY - sy) / s); el.style.left = t.x + 'px'; el.style.top = t.y + 'px'; }
      function up(){ document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); if(moved){ scheduleSave(); } handleSelectClick(e, {kind:'text', id:t.id}); }
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
    });
    el.addEventListener('click', e => { e.stopPropagation(); handleSelectClick(e, {kind:'text', id:t.id}); });
    el.addEventListener('dblclick', e => {
      e.stopPropagation();
      if(!canEdit()){ toast('Требуются права администратора'); return; }
      pendingTextPos = {x:t.x, y:t.y, editId:t.id};
      const ti = $('#text-input');
      const tsi = $('#text-size-input');
      const tci = $('#text-color-input');
      if(ti) ti.value = t.text;
      if(tsi) tsi.value = t.fontSize;
      if(tci) tci.value = t.color;
      if(textModal) textModal.classList.add('on');
      setTimeout(()=>{ if(ti) ti.focus(); }, 100);
    });
    canvas.appendChild(el);
  });
  updateMinimap();
}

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

/* =========================================================
ПОИСК
========================================================= */
const searchModal = $('#search-modal'), searchInput = $('#search-input'), searchResults = $('#search-results');
function openSearch(){ if(searchModal) searchModal.classList.add('on'); if(searchInput) searchInput.value = ''; if(searchResults) searchResults.innerHTML = ''; setTimeout(()=>{ if(searchInput) searchInput.focus(); }, 100); closeDropdown(); }
function closeSearch(){ if(searchModal) searchModal.classList.remove('on'); }
function doSearch(){ const q = searchInput.value.trim().toLowerCase(); if(!q){ searchResults.innerHTML = '<div class="muted">Введите запрос</div>'; return; } const matches = state.nodes.filter(n => n.type !== 'bend' && (n.name.toLowerCase().includes(q) || (n.num && n.num.toLowerCase().includes(q)) || n.type.toLowerCase().includes(q))); if(matches.length === 0){ searchResults.innerHTML = '<div class="muted">Ничего не найдено</div>'; return; } searchResults.innerHTML = matches.slice(0, 50).map(n => { const def = ELEMENT_TYPES[n.type]; const meta = n.type === 'substation' ? 'Подстанция' : (['transformer','ktp','stp'].includes(n.type) ? n.type.toUpperCase() : (n.type === 'pole' ? 'Опора' : def.label)); return `<div class="search-result-item" data-node-id="${n.id}"><div class="sr-ico">${def.icon}</div><div class="sr-info"><div class="sr-name">${escapeAttr(n.name)}</div><div class="sr-meta">${meta} · ${Math.round(n.x)}, ${Math.round(n.y)}</div></div></div>`; }).join(''); searchResults.querySelectorAll('.search-result-item').forEach(item => { item.addEventListener('click', ()=>{ const id = item.dataset.nodeId; const n = findNode(id); if(!n) return; const wrapRect = canvasWrap.getBoundingClientRect(); panX = -(n.x * scale - wrapRect.width / 2); panY = -(n.y * scale - wrapRect.height / 2); updateCanvasTransform(); selectNode(id); closeSearch(); }); }); }
if($('#btn-search')) $('#btn-search').addEventListener('click', openSearch);
if($('#btn-search-header')) $('#btn-search-header').addEventListener('click', openSearch);
if($('#search-close')) $('#search-close').addEventListener('click', closeSearch);
if(searchModal) searchModal.addEventListener('click', e => { if(e.target === searchModal) closeSearch(); });
if(searchInput) searchInput.addEventListener('input', doSearch);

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

/* =========================================================
КЛАВИШИ
========================================================= */
document.addEventListener('keydown', e => {
  const inInput = ['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName);
  if(e.key === 'F1'){ e.preventDefault(); const h=$('#help-modal'); if(h) h.classList.toggle('on'); return; }
  if((e.ctrlKey || e.metaKey) && e.key === 'f'){ e.preventDefault(); openSearch(); return; }
  if((e.ctrlKey || e.metaKey) && e.key === 'a' && !inInput){
    e.preventDefault();
    state.selected = state.nodes.filter(n => n.type !== 'bend').map(n => ({kind:'node', id:n.id}));
    updateSelectionVisuals();
    renderInspector();
    updateInspectorVisibility();
    toast(`Выделено: ${state.selected.length}`);
    return;
  }
  if((e.ctrlKey || e.metaKey) && e.key === '0'){ e.preventDefault(); zoomToFit(); }
  if((e.ctrlKey || e.metaKey) && e.key === '1'){ e.preventDefault(); selectByType('substation'); }
  if((e.ctrlKey || e.metaKey) && e.key === '2'){ e.preventDefault(); selectByType('transformer'); }
  if((e.ctrlKey || e.metaKey) && e.key === '3'){ e.preventDefault(); selectByType('pole'); }
  if((e.ctrlKey || e.metaKey) && e.key === '4'){ e.preventDefault(); selectByType('city'); }
  if((e.ctrlKey || e.metaKey) && e.key === '5'){ e.preventDefault(); selectByType('bus'); }
  if((e.ctrlKey || e.metaKey) && e.key === 'c' && e.shiftKey){ e.preventDefault(); centerOnSelected(); }
  if(e.key === 'Escape'){
    const hm = $('#help-modal'); if(hm && hm.classList.contains('on')){ hm.classList.remove('on'); return; }
    const cm = $('#confirm-modal'); if(cm && cm.classList.contains('on')){ cm.classList.remove('on'); return; }
    const pm = $('#password-modal'); if(pm && pm.classList.contains('on')){ pm.classList.remove('on'); return; }
    const tm = $('#text-modal'); if(tm && tm.classList.contains('on')){ tm.classList.remove('on'); pendingTextPos = null; return; }
    const sm = $('#search-modal'); if(sm && sm.classList.contains('on')){ closeSearch(); return; }
    const st = $('#stats-modal'); if(st && st.classList.contains('on')){ st.classList.remove('on'); return; }
    const am = $('#admin-modal'); if(am && am.classList.contains('on')){ am.classList.remove('on'); return; }
    const csm = $('#canvas-size-modal'); if(csm && csm.classList.contains('on')){ closeCanvasSizeModal(); return; }
    if(chain.active){ chain.active = false; chain.lastNode = null; chain.lastPort = null; const cb = $('#btn-chain'); if(cb) cb.classList.remove('primary'); clearPending(); renderWires(); return; }
    if(drawing.active){ drawing.active = false; drawing.points = []; if(drawBanner) drawBanner.classList.remove('on'); const db = $('#btn-draw-line'); if(db) db.classList.remove('primary'); renderWires(); return; }
    if(textMode){ textMode = false; const bat = $('#btn-add-text'); if(bat) bat.classList.remove('primary'); return; }
    clearPending(); clearSelection();
  }
  if(e.key === 'Enter' && drawing.active){ canvas.dispatchEvent(new Event('dblclick')); }
  if((e.key === 'Delete' || e.key === 'Backspace') && !inInput){
    if(!state.selected.length) return;
    if(!canEdit()){ toast('Требуются права администратора'); return; }
    if(!confirm(`Удалить выделенные объекты (${state.selected.length})?`)) return;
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
    e.preventDefault();
  }
  if((e.ctrlKey || e.metaKey) && !inInput){
    if(e.key === 'z' && !e.shiftKey){ e.preventDefault(); undo(); }
    else if(e.key === 'y' || (e.key === 'z' && e.shiftKey)){ e.preventDefault(); redo(); }
    else if(e.key === 'd' && e.shiftKey){ e.preventDefault(); duplicateSelected(-40, 0); }
    else if(e.key === 'd' && e.altKey){ e.preventDefault(); duplicateSelected(0, -40); }
    else if(e.key === 'd'){ e.preventDefault(); duplicateSelected(); }
    else if(e.key === 's'){ e.preventDefault(); saveToServer(); playSound('save'); toast('Сохранено'); }
    else if(e.key === 'c'){ e.preventDefault(); copySelected(); }
    else if(e.key === 'v'){ e.preventDefault(); if(!canEdit()){ toast('Требуются права администратора'); return; } pasteFromClipboard(); }
    else if(e.key === 'x'){ e.preventDefault(); if(!canEdit()){ toast('Требуются права администратора'); return; } cutSelected(); }
  }
  if(e.key === 'g' && !inInput && !e.ctrlKey){ const bs = $('#btn-snap'); if(bs) bs.click(); }
});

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

/* =========================================================
ЗУМ — КНОПКИ
========================================================= */
function updateZoomLabel() { const label = $('#zoom-level'); if (label) label.textContent = Math.round(scale * 100) + '%'; }
function zoomIn() { const rect = canvasWrap.getBoundingClientRect(); const centerX = rect.width / 2; const centerY = rect.height / 2; const canvasX = (centerX - panX) / scale; const canvasY = (centerY - panY) / scale; scale = Math.min(3, scale * 1.2); panX = centerX - canvasX * scale; panY = centerY - canvasY * scale; updateCanvasTransform(); updateZoomLabel(); }
function zoomOut() { const rect = canvasWrap.getBoundingClientRect(); const centerX = rect.width / 2; const centerY = rect.height / 2; const canvasX = (centerX - panX) / scale; const canvasY = (centerY - panY) / scale; scale = Math.max(0.2, scale / 1.2); panX = centerX - canvasX * scale; panY = centerY - canvasY * scale; updateCanvasTransform(); updateZoomLabel(); }
function zoomReset() { scale = 1; panX = 0; panY = 0; updateCanvasTransform(); updateZoomLabel(); }
function zoomToFit() {
  const wrapRect = canvasWrap.getBoundingClientRect();
  const padding = 100;
  const availableWidth = wrapRect.width - padding * 2;
  const availableHeight = wrapRect.height - padding * 2;
  const scaleX = availableWidth / canvasWidth;
  const scaleY = availableHeight / canvasHeight;
  scale = Math.min(scaleX, scaleY, 1);
  scale = Math.max(0.2, Math.min(3, scale));
  panX = (wrapRect.width - canvasWidth * scale) / 2;
  panY = (wrapRect.height - canvasHeight * scale) / 2;
  updateCanvasTransform();
  updateZoomLabel();
  toast('Масштаб: ' + Math.round(scale * 100) + '%');
}
function centerOnSelected() {
  if(state.selected.length === 0) { toast('Ничего не выделено'); return; }
  const wrapRect = canvasWrap.getBoundingClientRect();
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  state.selected.forEach(s => {
    if(s.kind === 'node') {
      const n = findNode(s.id);
      if(n) {
        const size = ELEMENT_SIZES[n.type] || {w: 100, h: 70};
        minX = Math.min(minX, n.x);
        minY = Math.min(minY, n.y);
        maxX = Math.max(maxX, n.x + (n.width || size.w));
        maxY = Math.max(maxY, n.y + size.h);
      }
    } else if(s.kind === 'text') {
      const t = findText(s.id);
      if(t) { minX = Math.min(minX, t.x); minY = Math.min(minY, t.y); maxX = Math.max(maxX, t.x + 100); maxY = Math.max(maxY, t.y + 20); }
    }
  });
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  panX = wrapRect.width / 2 - centerX * scale;
  panY = wrapRect.height / 2 - centerY * scale;
  updateCanvasTransform();
  toast('Вид центрирован на выделении');
}
if ($('#zoom-in')) $('#zoom-in').addEventListener('click', zoomIn);
if ($('#zoom-out')) $('#zoom-out').addEventListener('click', zoomOut);
if ($('#zoom-reset')) $('#zoom-reset').addEventListener('click', zoomReset);
if ($('#zoom-fit')) $('#zoom-fit').addEventListener('click', zoomToFit);
updateZoomLabel();

/* =========================================================
БУФЕР ОБМЕНА
========================================================= */
function getClipboard() { try { const data = localStorage.getItem('gb_clipboard'); return data ? JSON.parse(data) : null; } catch(e) { return null; } }
function setClipboard(data) { try { localStorage.setItem('gb_clipboard', JSON.stringify(data)); } catch(e) { toast('Ошибка сохранения в буфер'); } }
function copySelected() {
  if (state.selected.length === 0) { toast('Ничего не выделено'); return; }
  const selectedNodeIds = new Set(state.selected.filter(s => s.kind === 'node').map(s => s.id));
  const selectedTextIds = new Set(state.selected.filter(s => s.kind === 'text').map(s => s.id));
  const nodes = state.nodes.filter(n => selectedNodeIds.has(n.id)).map(n => JSON.parse(JSON.stringify(n)));
  const links = state.links.filter(l => selectedNodeIds.has(l.from.node) && selectedNodeIds.has(l.to.node)).map(l => JSON.parse(JSON.stringify(l)));
  const texts = state.texts.filter(t => selectedTextIds.has(t.id)).map(t => JSON.parse(JSON.stringify(t)));
  const linkIds = new Set(links.map(l => l.id));
  const works = state.works.filter(w => linkIds.has(w.linkId)).map(w => JSON.parse(JSON.stringify(w)));
  const clipboard = { version: 1, nodes, links, texts, works, copiedAt: Date.now(), sourceRoom: currentRoom };
  setClipboard(clipboard);
  const count = nodes.length + texts.length;
  toast(`Скопировано: ${count} элементов (${links.length} связей)`);
  appendJournal({ kind: 'other', text: `Скопировано ${count} элементов в буфер (${ROLE_LABELS[currentRole]})` });
}
function pasteFromClipboard() {
  const clipboard = getClipboard();
  if (!clipboard || !clipboard.nodes) { toast('Буфер обмена пуст'); return; }
  const offsetX = 50, offsetY = 50;
  const nodeIdMap = {}, linkIdMap = {}, textIdMap = {};
  const newNodes = [];
  clipboard.nodes.forEach(n => {
    const newId = uid('n');
    nodeIdMap[n.id] = newId;
    const newNode = { ...JSON.parse(JSON.stringify(n)), id: newId, x: n.x + offsetX, y: n.y + offsetY };
    newNodes.push(newNode);
    state.nodes.push(newNode);
    renderNode(newNode);
  });
  const newLinks = [];
  clipboard.links.forEach(l => {
    const newFromNode = nodeIdMap[l.from.node];
    const newToNode = nodeIdMap[l.to.node];
    if (!newFromNode || !newToNode) return;
    const newId = uid('l');
    linkIdMap[l.id] = newId;
    const newLink = { ...JSON.parse(JSON.stringify(l)), id: newId, from: { node: newFromNode, port: l.from.port }, to: { node: newToNode, port: l.to.port }, switches: (l.switches || []).map(sw => ({ ...sw, id: uid('sw') })) };
    if (l.switches) {
      l.switches.forEach((oldSw, idx) => {
        const newSw = newLink.switches[idx];
        if (state.switchOffTimes[oldSw.id] !== undefined) state.switchOffTimes[newSw.id] = state.switchOffTimes[oldSw.id];
        if (state.switchTrackEnabled[oldSw.id] !== undefined) state.switchTrackEnabled[newSw.id] = state.switchTrackEnabled[oldSw.id];
      });
    }
    newLinks.push(newLink);
    state.links.push(newLink);
  });
  const newTexts = [];
  clipboard.texts.forEach(t => {
    const newId = uid('t');
    textIdMap[t.id] = newId;
    const newText = { ...JSON.parse(JSON.stringify(t)), id: newId, x: t.x + offsetX, y: t.y + offsetY };
    newTexts.push(newText);
    state.texts.push(newText);
  });
  const newWorks = [];
  clipboard.works.forEach(w => {
    const newLinkId = linkIdMap[w.linkId];
    if (!newLinkId) return;
    const newId = uid('w');
    const newWork = { ...JSON.parse(JSON.stringify(w)), id: newId, linkId: newLinkId };
    newWorks.push(newWork);
    state.works.push(newWork);
  });
  state.selected = [ ...newNodes.map(n => ({ kind: 'node', id: n.id })), ...newTexts.map(t => ({ kind: 'text', id: t.id })) ];
  renderWires();
  renderTexts();
  updateSelectionVisuals();
  renderInspector();
  updateInspectorVisibility();
  scheduleSave();
  const count = newNodes.length + newTexts.length;
  toast(`Вставлено: ${count} элементов (${newLinks.length} связей)`);
  appendJournal({ kind: 'other', text: `Вставлено ${count} элементов из буфера (${ROLE_LABELS[currentRole]})` });
}
function cutSelected() {
  if (state.selected.length === 0) { toast('Ничего не выделено'); return; }
  copySelected();
  if (!canEdit()) return;
  [...state.selected].reverse().forEach(s => {
    if (s.kind === 'node') deleteNode(s.id, true);
    else if (s.kind === 'text') deleteText(s.id, true);
  });
  state.selected = [];
  updateSelectionVisuals();
  renderInspector();
  updateInspectorVisibility();
  scheduleSave();
  toast('Вырезано в буфер');
}

/* =========================================================
СЕРИАЛИЗАЦИЯ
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

/* =========================================================
СОХРАНЕНИЕ
========================================================= */
const saveStatusEl = $('#save-status'), saveTextEl = $('#save-text'); let saveTimer = null;
function setSaveStatus(kind, text){ if(!saveStatusEl) return; saveStatusEl.classList.remove('saving', 'error'); if(kind) saveStatusEl.classList.add(kind); if(saveTextEl) saveTextEl.textContent = text; }
function scheduleSave(){ setSaveStatus('saving', 'Сохранение…'); clearTimeout(saveTimer); saveTimer = setTimeout(saveToServer, 400); updateStats(); updateInfoPanel(); }
async function saveToServer(){
  try{ const res = await fetch('api.php?action=save', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({room:currentRoom, state:serialize()})}); const d = await res.json(); if(!d.ok) throw new Error(d.error || 'ошибка'); setSaveStatus('', 'Сохранено ' + new Date().toLocaleTimeString('ru-RU')); }
  catch(e){ setSaveStatus('error', 'Ошибка: ' + e.message); toast('Не сохранилось: ' + e.message); }
}

/* =========================================================
КОМНАТЫ (ярлычки)
========================================================= */
async function loadRooms(){
  const r = await fetch('api.php?action=rooms');
  const d = await r.json();
  if(!d.ok) throw new Error(d.error);
  const tabsContainer = $('#room-tabs');
  if (tabsContainer) {
    tabsContainer.innerHTML = '';
    d.rooms.forEach(room => {
      const tab = document.createElement('button');
      tab.className = 'room-tab' + (room.id === currentRoom ? ' active' : '');
      tab.textContent = room.name;
      tab.dataset.id = room.id;
      tab.title = room.name;
      tab.addEventListener('click', () => {
        if (room.id !== currentRoom) {
          clearTimeout(saveTimer);
          saveToServer().finally(() => loadRoom(room.id));
        }
      });
      tabsContainer.appendChild(tab);
    });
  }
  if(!d.rooms.some(x => x.id === currentRoom)) currentRoom = d.rooms[0]?.id || 'default';
}
async function loadRoom(id){
  currentRoom = id;
  setSaveStatus('saving', 'Загрузка…');
  try{
    const r = await fetch('api.php?action=load&room=' + encodeURIComponent(id));
    const d = await r.json();
    if(!d.ok) throw new Error(d.error);
    deserializeState(d.state);
    loadCanvasSize(id);
    applyCanvasSize();
    applyCanvasBorder();
    setSaveStatus('', 'Загружено');
    document.querySelectorAll('.room-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.id === id);
    });
  } catch(e){
    setSaveStatus('error', 'Ошибка загрузки');
    toast(e.message);
  }
}
if($('#btn-room-new')) $('#btn-room-new').addEventListener('click', async ()=>{ if(!canEdit()){ toast('Требуются права администратора'); return; } const name = prompt('Название схемы:'); if(!name || !name.trim()) return; const r = await fetch('api.php?action=room_create', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name:name.trim()})}); const d = await r.json(); if(!d.ok){ toast(d.error); return; } await loadRooms(); await loadRoom(d.room.id); toast('Создано'); });
if($('#btn-room-rename')) $('#btn-room-rename').addEventListener('click', async ()=>{ if(!canEdit()){ toast('Требуются права администратора'); return; } const activeTab = document.querySelector('.room-tab.active'); const curName = activeTab ? activeTab.textContent : currentRoom; const name = prompt('Новое имя:', curName); if(!name || !name.trim()) return; await fetch('api.php?action=room_rename', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id:currentRoom, name:name.trim()})}); await loadRooms(); toast('Переименовано'); });
if($('#btn-room-delete')) $('#btn-room-delete').addEventListener('click', async ()=>{ if(!canEdit()){ toast('Требуются права администратора'); return; } if(!confirm('Удалить схему?')) return; const r = await fetch('api.php?action=room_delete', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id:currentRoom})}); const d = await r.json(); if(!d.ok){ toast(d.error); return; } await loadRooms(); await loadRoom(currentRoom); toast('Удалено'); });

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
ЖУРНАЛ
========================================================= */
const journalPanel = $('#journal-panel'), journalBody = $('#jp-body');
if($('#btn-journal')) $('#btn-journal').addEventListener('click', async ()=>{ if(journalPanel) journalPanel.classList.toggle('on'); if(journalPanel && journalPanel.classList.contains('on')) await loadJournal(); closeDropdown(); });
if($('#jp-close')) $('#jp-close').addEventListener('click', ()=>{ if(journalPanel) journalPanel.classList.remove('on'); });
async function loadJournal(){ try{ const r = await fetch('api.php?action=journal&room=' + encodeURIComponent(currentRoom)); const d = await r.json(); if(!d.ok) throw new Error(d.error); renderJournal(d.journal || []); } catch(e){ if(journalBody) journalBody.innerHTML = '<div class="muted">Ошибка</div>'; } }
function renderJournal(list){ if(!list.length){ journalBody.innerHTML = '<div class="muted">Записей нет.</div>'; return; } journalBody.innerHTML = list.slice().reverse().map(e => `<div class="jentry kind-${e.kind || 'other'}"><span class="jt">${escapeAttr(e.ts || '')}</span><span class="ja">${escapeAttr(e.text || '')}</span></div>`).join(''); }
async function appendJournal(entry){ try{ await fetch('api.php?action=journal_append', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({room:currentRoom, entry:{...entry, role:currentRole, user:currentUser}})}); if(journalPanel && journalPanel.classList.contains('on')) loadJournal(); } catch(e){} }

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
UNDO/REDO
========================================================= */
const historyStack = { stack:[], redo:[], limit:40, busy:false };
function snapshot(){ if(historyStack.busy) return; const s = JSON.stringify(serialize()); if(historyStack.stack[historyStack.stack.length - 1] === s) return; historyStack.stack.push(s); if(historyStack.stack.length > historyStack.limit) historyStack.stack.shift(); historyStack.redo = []; }
function restore(json){ historyStack.busy = true; try{ deserializeState(JSON.parse(json)); scheduleSave(); } finally { historyStack.busy = false; } }
function undo(){ if(!canEdit()){ toast('Требуются права администратора'); return; } if(historyStack.stack.length < 2){ toast('Нечего отменять'); return; } historyStack.redo.push(historyStack.stack.pop()); restore(historyStack.stack[historyStack.stack.length - 1]); toast('↶ Отмена'); }
function redo(){ if(!canEdit()){ toast('Требуются права администратора'); return; } if(!historyStack.redo.length){ toast('Нечего повторять'); return; } const s = historyStack.redo.pop(); historyStack.stack.push(s); restore(s); toast('↷ Повтор'); }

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

/* =========================================================
ЧАСЫ
========================================================= */
function updateClock() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const y = now.getFullYear();
  const timeEl = $('#clock-time');
  const dateEl = $('#clock-date');
  if (timeEl) timeEl.textContent = `${h}:${m}`;
  if (dateEl) dateEl.textContent = `${d}.${mo}.${y}`;
}
updateClock();
setInterval(updateClock, 1000);
const clockSettings = JSON.parse(localStorage.getItem('gb_clock') || '{}');
const clockWidget = $('#clock-widget');
if (clockWidget) {
  if (clockSettings.top) clockWidget.style.top = clockSettings.top + 'px';
  if (clockSettings.left) clockWidget.style.left = clockSettings.left + 'px';
  if (clockSettings.fontSize) clockWidget.querySelector('.clock-time').style.fontSize = clockSettings.fontSize + 'px';
  if (clockSettings.color) clockWidget.querySelector('.clock-time').style.color = clockSettings.color;
}
let clockDrag = { active: false, startX: 0, startY: 0, origTop: 0, origLeft: 0 };
if (clockWidget) {
  clockWidget.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    clockDrag.active = true;
    clockDrag.startX = e.clientX;
    clockDrag.startY = e.clientY;
    clockDrag.origTop = parseInt(clockWidget.style.top || getComputedStyle(clockWidget).top);
    clockDrag.origLeft = parseInt(clockWidget.style.left || getComputedStyle(clockWidget).left);
    clockWidget.classList.add('dragging');
    e.preventDefault();
  });
  clockWidget.addEventListener('wheel', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const timeEl = clockWidget.querySelector('.clock-time');
    const currentSize = parseInt(getComputedStyle(timeEl).fontSize);
    const delta = e.deltaY > 0 ? -2 : 2;
    const newSize = Math.max(14, Math.min(72, currentSize + delta));
    timeEl.style.fontSize = newSize + 'px';
    saveClockSettings();
  }, { passive: false });
  clockWidget.addEventListener('dblclick', (e) => {
    e.preventDefault();
    const timeEl = clockWidget.querySelector('.clock-time');
    const currentColor = timeEl.style.color || '#fbbf24';
    const input = document.createElement('input');
    input.type = 'color';
    input.value = currentColor;
    input.style.position = 'fixed';
    input.style.top = '-100px';
    document.body.appendChild(input);
    input.addEventListener('input', (ev) => { timeEl.style.color = ev.target.value; saveClockSettings(); });
    input.addEventListener('change', () => input.remove());
    input.click();
  });
}
window.addEventListener('mousemove', (e) => {
  if (!clockDrag.active || !clockWidget) return;
  const newTop = clockDrag.origTop + (e.clientY - clockDrag.startY);
  const newLeft = clockDrag.origLeft + (e.clientX - clockDrag.startX);
  clockWidget.style.top = newTop + 'px';
  clockWidget.style.left = newLeft + 'px';
});
window.addEventListener('mouseup', () => {
  if (clockDrag.active) {
    clockDrag.active = false;
    if (clockWidget) clockWidget.classList.remove('dragging');
    saveClockSettings();
  }
});
let saveClockTimer = null;
function saveClockSettings() {
  if (!clockWidget) return;
  clearTimeout(saveClockTimer);
  saveClockTimer = setTimeout(() => {
    const timeEl = clockWidget.querySelector('.clock-time');
    localStorage.setItem('gb_clock', JSON.stringify({
      top: parseInt(clockWidget.style.top) || 8,
      left: parseInt(clockWidget.style.left) || 220,
      fontSize: parseInt(timeEl.style.fontSize) || 28,
      color: timeEl.style.color || '#fbbf24'
    }));
  }, 300);
}

/* =========================================================
ЭКСПОРТ/ИМПОРТ НАСТРОЕК
========================================================= */
function exportUserSettings() {
  const settings = {
    theme: currentTheme,
    sound: soundEnabled,
    flow: flowSettings,
    minimap: minimapVisible,
    showBorder: showCanvasBorder,
    clock: JSON.parse(localStorage.getItem('gb_clock') || '{}'),
    rooms: Object.keys(localStorage)
      .filter(k => k.startsWith('gb_canvas_w_') || k.startsWith('gb_canvas_h_'))
      .reduce((acc, k) => { acc[k] = localStorage.getItem(k); return acc; }, {})
  };
  const data = JSON.stringify(settings, null, 2);
  const blob = new Blob([data], {type: 'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `settings-${currentUser}-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Настройки экспортированы');
}
function importUserSettings(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const settings = JSON.parse(e.target.result);
      if(settings.theme) { currentTheme = settings.theme; localStorage.setItem('gb_theme', currentTheme); applyTheme(); }
      if(settings.sound !== undefined) { soundEnabled = settings.sound; localStorage.setItem('gb_sound', soundEnabled ? '1' : '0'); updateSoundState(); }
      if(settings.flow) { flowSettings = settings.flow; localStorage.setItem('gb_flow_speed', flowSettings.speed); localStorage.setItem('gb_flow_width', flowSettings.width); localStorage.setItem('gb_flow_opacity', flowSettings.opacity); applyFlowSettings(); }
      if(settings.minimap !== undefined) { minimapVisible = settings.minimap; localStorage.setItem('gb_minimap', minimapVisible ? '1' : '0'); applyMinimapVisibility(); }
      if(settings.showBorder !== undefined) { showCanvasBorder = settings.showBorder; localStorage.setItem('gb_show_border', showCanvasBorder ? '1' : '0'); applyCanvasBorder(); }
      if(settings.clock) localStorage.setItem('gb_clock', JSON.stringify(settings.clock));
      if(settings.rooms) Object.entries(settings.rooms).forEach(([k, v]) => localStorage.setItem(k, v));
      toast('Настройки импортированы. Обновите страницу.');
      setTimeout(() => location.reload(), 1500);
    } catch(err) { toast('Ошибка импорта: ' + err.message); }
  };
  reader.readAsText(file);
}
if($('#btn-export-settings')) $('#btn-export-settings').addEventListener('click', () => { exportUserSettings(); closeDropdown(); });
if($('#btn-import-settings')) $('#btn-import-settings').addEventListener('click', () => { $('#file-import-settings').click(); closeDropdown(); });
if($('#file-import-settings')) $('#file-import-settings').addEventListener('change', e => { const f = e.target.files[0]; if(f) importUserSettings(f); e.target.value = ''; });

/* =========================================================
СТАРТ
========================================================= */
(async function init(){
  try{
    const authOk = await checkAuth();
    if(!authOk){ setSaveStatus('error', 'Не авторизован'); return; }
    await loadRooms();
    loadCanvasSize(currentRoom);
    await loadRoom(currentRoom);
    snapshot();
    updateStats();
    updateInfoPanel();
    updateMinimap();
    checkInfoPanelEvents();
    updateInspectorVisibility();
    applyCanvasSize();
    applyCanvasBorder();
    applyMinimapVisibility();
    if(window.__flowOn){ ensureFlowLayer(); renderWires(); }
  } catch(e){ setSaveStatus('error', 'Сервер недоступен'); toast(e.message); }
  // 🔴 ИСПРАВЛЕННАЯ ИНИЦИАЛИЗАЦИЯ КНОПКИ ИНФОПАНЕЛИ
  // 🔴 ИСПРАВЛЕНИЕ: проверяем и collapsed, и auto-hidden
  if(infoPanelToggle && rightColumn) {
    const isHidden = rightColumn.classList.contains('collapsed') || rightColumn.classList.contains('auto-hidden');
    if(isHidden) {
      infoPanelToggle.classList.remove('panel-open');
      infoPanelToggle.classList.add('panel-closed');
      infoPanelToggle.style.right = '0px';
      infoPanelToggle.title = 'Развернуть инфопанель';
    } else {
      infoPanelToggle.classList.remove('panel-closed');
      infoPanelToggle.classList.add('panel-open');
      infoPanelToggle.style.right = '260px';
      infoPanelToggle.title = 'Свернуть инфопанель';
    }
  }
})();
window.addEventListener('beforeunload', ()=>{ if(saveTimer){ clearTimeout(saveTimer); try{ navigator.sendBeacon('api.php?action=save', new Blob([JSON.stringify({room:currentRoom, state:serialize()})], {type:'application/json'})); } catch(e){} } });
window.addEventListener('resize', ()=>setTimeout(updateMinimap, 100));