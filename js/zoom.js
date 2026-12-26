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
