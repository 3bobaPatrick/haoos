/* =========================================================
АНИМАЦИЯ ПОТОКА
========================================================= */
let renderWiresRAF = null;
function renderWiresThrottled(){ if(renderWiresRAF) return; renderWiresRAF = requestAnimationFrame(()=>{ renderWires(); renderWiresRAF = null; }); }
let flowLayer = null, flowPaths = new Map();
function ensureFlowLayer(){
  if(!flowLayer){
    flowLayer = svgEl('g', { id:'flow-layer' });
    flowLayer.style.pointerEvents = 'none';
    if(svg.firstChild) svg.insertBefore(flowLayer, svg.firstChild);
    else svg.appendChild(flowLayer);
  }
  return flowLayer;
}
function updateFlowAnimation(en){
  const layer = ensureFlowLayer();
  if(!window.__flowOn){
    for(const [id,flow] of flowPaths) flow.remove();
    flowPaths.clear();
    return;
  }
  layer.style.display = '';
  const activeIds = new Set();
  state.links.forEach(link => {
    const pts = linkPoints(link); if(!pts || pts.length < 2) return;
    if(!en.links.has(link.id) || isLinkBlocking(link)) return;
    const fromNode = findNode(link.from.node);
    const toNode = findNode(link.to.node);
    if(fromNode && fromNode.type === 'substation' && fromNode.mainSwitchOn === false) return;
    if(toNode && toNode.type === 'substation' && toNode.mainSwitchOn === false) return;
    activeIds.add(link.id);
    const d = 'M ' + pts.map(p => `${p.x} ${p.y}`).join(' L ');
    let color = link.customColor || (link.voltage && VOLTAGE_CLASSES[link.voltage] ? VOLTAGE_CLASSES[link.voltage].color : '#22c55e');
    if(link.hasFault && link.faultOn) color = '#ef4444';
    else if(link.hasGround && link.groundOn) color = '#fbbf24';
    let flow = flowPaths.get(link.id);
    if(!flow){
      flow = svgEl('path', { stroke:color, 'stroke-width':flowSettings.width, 'stroke-linecap':'round', class:'wire-flow', opacity:flowSettings.opacity });
      flow.style.pointerEvents = 'none';
      layer.appendChild(flow);
      flowPaths.set(link.id, flow);
    }
    flow.setAttribute('d', d);
    flow.setAttribute('stroke', color);
    flow.setAttribute('stroke-width', flowSettings.width);
    flow.setAttribute('opacity', flowSettings.opacity);
  });
  for(const [id,flow] of flowPaths){
    if(!activeIds.has(id)){ flow.remove(); flowPaths.delete(id); }
  }
}

/* =========================================================
ТОЧКА НА ЛИНИИ ПО ДОЛЕ
========================================================= */
function pointAlongPath(pts, t){
  if(!pts || pts.length < 2) return pts ? pts[0] : {x:0,y:0};
  t = Math.max(0, Math.min(1, t));
  let totalLen = 0;
  const segLens = [];
  for(let i = 0; i < pts.length - 1; i++){
    const len = Math.hypot(pts[i+1].x - pts[i].x, pts[i+1].y - pts[i].y);
    segLens.push(len);
    totalLen += len;
  }
  if(totalLen === 0) return pts[0];
  const targetLen = t * totalLen;
  let acc = 0;
  for(let i = 0; i < segLens.length; i++){
    if(acc + segLens[i] >= targetLen){
      const localT = segLens[i] > 0 ? (targetLen - acc) / segLens[i] : 0;
      return { x:pts[i].x + (pts[i+1].x - pts[i].x) * localT, y:pts[i].y + (pts[i+1].y - pts[i].y) * localT };
    }
    acc += segLens[i];
  }
  return pts[pts.length - 1];
}
