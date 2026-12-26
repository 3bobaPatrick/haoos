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
      const user = d.users.find(u => u.id === id);
      try {
        // При смене роли выдаём права по умолчанию для новой роли,
        // иначе у диспетчера/наблюдателя остаются пустые права и ничего не работает
        const res = await fetch('api.php?action=user_role_permissions', {
          method:'POST', headers:{'Content-Type':'application/json'},
          body: JSON.stringify({id, role, permissions: getDefaultPermissions(role)})
        });
        const dd = await res.json();
        if(!dd.ok) throw new Error(dd.error || 'ошибка');
        if(user){
          user.role = role;
          user.permissions = getDefaultPermissions(role);
          localStorage.setItem('gb_user_perms_' + user.username, JSON.stringify(user.permissions));
          if(user.username === currentUser){ currentRole = role; localStorage.setItem('gb_role', role); clearPermissionCache(); applyRole(); }
        }
        toast('Роль и права обновлены');
      } catch(err){ toast('Не удалось обновить роль: ' + err.message); }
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
