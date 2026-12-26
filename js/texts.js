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
