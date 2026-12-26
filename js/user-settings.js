/* =========================================================
ЭКСПОРТ/ИМПОРТ НАСТРОЕК ПОЛЬЗОВАТЕЛЯ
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
