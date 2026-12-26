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
