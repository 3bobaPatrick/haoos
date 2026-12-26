/* =========================================================
БУФЕР ОБМЕНА
========================================================= */
function getClipboard() { try { const data = localStorage.getItem('gb_clipboard'); return data ? JSON.parse(data) : null; } catch(e) { return null; } }
function setClipboard(data) { try { localStorage.setItem('gb_clipboard', JSON.stringify(data)); } catch(e) { toast('Ошибка сохранения в буфер'); } }
function copySelected() {
  if (state.selected.length === 0) { toast('Ничего не выделено'); return; }
  const selectedNodeIds = new Set(state.selected.filter(s => s.kind === 'node').map(s => s.id));
  const selectedTextIds = new Set(state.selected.filter(s => s.kind === 'text').map(s => s.id));
  const nodes = state.nodes.filter(n => selectedNodeIds.has(n.id)).map(n => JSON.parse(JSON.stringify(n)));
  const links = state.links.filter(l => selectedNodeIds.has(l.from.node) && selectedNodeIds.has(l.to.node)).map(l => JSON.parse(JSON.stringify(l)));
  const texts = state.texts.filter(t => selectedTextIds.has(t.id)).map(t => JSON.parse(JSON.stringify(t)));
  const linkIds = new Set(links.map(l => l.id));
  const works = state.works.filter(w => linkIds.has(w.linkId)).map(w => JSON.parse(JSON.stringify(w)));
  const clipboard = { version: 1, nodes, links, texts, works, copiedAt: Date.now(), sourceRoom: currentRoom };
  setClipboard(clipboard);
  const count = nodes.length + texts.length;
  toast(`Скопировано: ${count} элементов (${links.length} связей)`);
  appendJournal({ kind: 'other', text: `Скопировано ${count} элементов в буфер (${ROLE_LABELS[currentRole]})` });
}
function pasteFromClipboard() {
  const clipboard = getClipboard();
  if (!clipboard || !clipboard.nodes) { toast('Буфер обмена пуст'); return; }
  const offsetX = 50, offsetY = 50;
  const nodeIdMap = {}, linkIdMap = {}, textIdMap = {};
  const newNodes = [];
  clipboard.nodes.forEach(n => {
    const newId = uid('n');
    nodeIdMap[n.id] = newId;
    const newNode = { ...JSON.parse(JSON.stringify(n)), id: newId, x: n.x + offsetX, y: n.y + offsetY };
    newNodes.push(newNode);
    state.nodes.push(newNode);
    renderNode(newNode);
  });
  const newLinks = [];
  clipboard.links.forEach(l => {
    const newFromNode = nodeIdMap[l.from.node];
    const newToNode = nodeIdMap[l.to.node];
    if (!newFromNode || !newToNode) return;
    const newId = uid('l');
    linkIdMap[l.id] = newId;
    const newLink = { ...JSON.parse(JSON.stringify(l)), id: newId, from: { node: newFromNode, port: l.from.port }, to: { node: newToNode, port: l.to.port }, switches: (l.switches || []).map(sw => ({ ...sw, id: uid('sw') })) };
    if (l.switches) {
      l.switches.forEach((oldSw, idx) => {
        const newSw = newLink.switches[idx];
        if (state.switchOffTimes[oldSw.id] !== undefined) state.switchOffTimes[newSw.id] = state.switchOffTimes[oldSw.id];
        if (state.switchTrackEnabled[oldSw.id] !== undefined) state.switchTrackEnabled[newSw.id] = state.switchTrackEnabled[oldSw.id];
      });
    }
    newLinks.push(newLink);
    state.links.push(newLink);
  });
  const newTexts = [];
  clipboard.texts.forEach(t => {
    const newId = uid('t');
    textIdMap[t.id] = newId;
    const newText = { ...JSON.parse(JSON.stringify(t)), id: newId, x: t.x + offsetX, y: t.y + offsetY };
    newTexts.push(newText);
    state.texts.push(newText);
  });
  const newWorks = [];
  clipboard.works.forEach(w => {
    const newLinkId = linkIdMap[w.linkId];
    if (!newLinkId) return;
    const newId = uid('w');
    const newWork = { ...JSON.parse(JSON.stringify(w)), id: newId, linkId: newLinkId };
    newWorks.push(newWork);
    state.works.push(newWork);
  });
  state.selected = [ ...newNodes.map(n => ({ kind: 'node', id: n.id })), ...newTexts.map(t => ({ kind: 'text', id: t.id })) ];
  renderWires();
  renderTexts();
  updateSelectionVisuals();
  renderInspector();
  updateInspectorVisibility();
  scheduleSave();
  const count = newNodes.length + newTexts.length;
  toast(`Вставлено: ${count} элементов (${newLinks.length} связей)`);
  appendJournal({ kind: 'other', text: `Вставлено ${count} элементов из буфера (${ROLE_LABELS[currentRole]})` });
}
function cutSelected() {
  if (state.selected.length === 0) { toast('Ничего не выделено'); return; }
  copySelected();
  if (!canEdit()) return;
  [...state.selected].reverse().forEach(s => {
    if (s.kind === 'node') deleteNode(s.id, true);
    else if (s.kind === 'text') deleteText(s.id, true);
  });
  state.selected = [];
  updateSelectionVisuals();
  renderInspector();
  updateInspectorVisibility();
  scheduleSave();
  toast('Вырезано в буфер');
}
