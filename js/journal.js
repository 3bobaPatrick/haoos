/* =========================================================
ЖУРНАЛ
========================================================= */
const journalPanel = $('#journal-panel'), journalBody = $('#jp-body');
if($('#btn-journal')) $('#btn-journal').addEventListener('click', async ()=>{ if(journalPanel) journalPanel.classList.toggle('on'); if(journalPanel && journalPanel.classList.contains('on')) await loadJournal(); closeDropdown(); });
if($('#jp-close')) $('#jp-close').addEventListener('click', ()=>{ if(journalPanel) journalPanel.classList.remove('on'); });
async function loadJournal(){ try{ const r = await fetch('api.php?action=journal&room=' + encodeURIComponent(currentRoom)); const d = await r.json(); if(!d.ok) throw new Error(d.error); renderJournal(d.journal || []); } catch(e){ if(journalBody) journalBody.innerHTML = '<div class="muted">Ошибка</div>'; } }
function renderJournal(list){ if(!list.length){ journalBody.innerHTML = '<div class="muted">Записей нет.</div>'; return; } journalBody.innerHTML = list.slice().reverse().map(e => `<div class="jentry kind-${e.kind || 'other'}"><span class="jt">${escapeAttr(e.ts || '')}</span><span class="ja">${escapeAttr(e.text || '')}</span></div>`).join(''); }
async function appendJournal(entry){ try{ await fetch('api.php?action=journal_append', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({room:currentRoom, entry:{...entry, role:currentRole, user:currentUser}})}); if(journalPanel && journalPanel.classList.contains('on')) loadJournal(); } catch(e){} }
