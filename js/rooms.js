/* =========================================================
СОХРАНЕНИЕ НА СЕРВЕРЕ И КОМНАТЫ (ярлычки)
========================================================= */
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
