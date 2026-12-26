/* =========================================================
UNDO/REDO
========================================================= */
const historyStack = { stack:[], redo:[], limit:40, busy:false };
function snapshot(){ if(historyStack.busy) return; const s = JSON.stringify(serialize()); if(historyStack.stack[historyStack.stack.length - 1] === s) return; historyStack.stack.push(s); if(historyStack.stack.length > historyStack.limit) historyStack.stack.shift(); historyStack.redo = []; }
function restore(json){ historyStack.busy = true; try{ deserializeState(JSON.parse(json)); scheduleSave(); } finally { historyStack.busy = false; } }
function undo(){ if(!canEdit()){ toast('Требуются права администратора'); return; } if(historyStack.stack.length < 2){ toast('Нечего отменять'); return; } historyStack.redo.push(historyStack.stack.pop()); restore(historyStack.stack[historyStack.stack.length - 1]); toast('↶ Отмена'); }
function redo(){ if(!canEdit()){ toast('Требуются права администратора'); return; } if(!historyStack.redo.length){ toast('Нечего повторять'); return; } const s = historyStack.redo.pop(); historyStack.stack.push(s); restore(s); toast('↷ Повтор'); }
