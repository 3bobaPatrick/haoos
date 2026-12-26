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
