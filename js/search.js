/* =========================================================
ПОИСК
========================================================= */
const searchModal = $('#search-modal'), searchInput = $('#search-input'), searchResults = $('#search-results');
function openSearch(){ if(searchModal) searchModal.classList.add('on'); if(searchInput) searchInput.value = ''; if(searchResults) searchResults.innerHTML = ''; setTimeout(()=>{ if(searchInput) searchInput.focus(); }, 100); closeDropdown(); }
function closeSearch(){ if(searchModal) searchModal.classList.remove('on'); }
function doSearch(){ const q = searchInput.value.trim().toLowerCase(); if(!q){ searchResults.innerHTML = '<div class="muted">Введите запрос</div>'; return; } const matches = state.nodes.filter(n => n.type !== 'bend' && (n.name.toLowerCase().includes(q) || (n.num && n.num.toLowerCase().includes(q)) || n.type.toLowerCase().includes(q))); if(matches.length === 0){ searchResults.innerHTML = '<div class="muted">Ничего не найдено</div>'; return; } searchResults.innerHTML = matches.slice(0, 50).map(n => { const def = ELEMENT_TYPES[n.type]; const meta = n.type === 'substation' ? 'Подстанция' : (['transformer','ktp','stp'].includes(n.type) ? n.type.toUpperCase() : (n.type === 'pole' ? 'Опора' : def.label)); return `<div class="search-result-item" data-node-id="${n.id}"><div class="sr-ico">${def.icon}</div><div class="sr-info"><div class="sr-name">${escapeAttr(n.name)}</div><div class="sr-meta">${meta} · ${Math.round(n.x)}, ${Math.round(n.y)}</div></div></div>`; }).join(''); searchResults.querySelectorAll('.search-result-item').forEach(item => { item.addEventListener('click', ()=>{ const id = item.dataset.nodeId; const n = findNode(id); if(!n) return; const wrapRect = canvasWrap.getBoundingClientRect(); panX = -(n.x * scale - wrapRect.width / 2); panY = -(n.y * scale - wrapRect.height / 2); updateCanvasTransform(); selectNode(id); closeSearch(); }); }); }
if($('#btn-search')) $('#btn-search').addEventListener('click', openSearch);
if($('#btn-search-header')) $('#btn-search-header').addEventListener('click', openSearch);
if($('#search-close')) $('#search-close').addEventListener('click', closeSearch);
if(searchModal) searchModal.addEventListener('click', e => { if(e.target === searchModal) closeSearch(); });
if(searchInput) searchInput.addEventListener('input', doSearch);
