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
      // 🔴 Синхронизируем права с сервером, чтобы после перезагрузки
      // диспетчеры и наблюдатели не оставались без прав (устаревший localStorage)
      (async () => {
        try {
          const res = await fetch('api.php?action=users_list');
          const d = await res.json();
          if (d.ok) {
            const u = d.users.find(x => x.username === currentUser);
            if (u) {
              currentRole = u.role || savedRole;
              localStorage.setItem('gb_role', currentRole);
              const perms = (u.permissions && u.permissions.length) ? u.permissions : getDefaultPermissions(currentRole);
              localStorage.setItem('gb_user_perms_' + currentUser, JSON.stringify(perms));
              clearPermissionCache();
              applyRole();
            }
          }
        } catch(e) {}
      })();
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
