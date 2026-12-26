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
