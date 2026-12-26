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
