/* =========================================================
ЧАСЫ
========================================================= */
function updateClock() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const y = now.getFullYear();
  const timeEl = $('#clock-time');
  const dateEl = $('#clock-date');
  if (timeEl) timeEl.textContent = `${h}:${m}`;
  if (dateEl) dateEl.textContent = `${d}.${mo}.${y}`;
}
updateClock();
setInterval(updateClock, 1000);
const clockSettings = JSON.parse(localStorage.getItem('gb_clock') || '{}');
const clockWidget = $('#clock-widget');
if (clockWidget) {
  if (clockSettings.top) clockWidget.style.top = clockSettings.top + 'px';
  if (clockSettings.left) clockWidget.style.left = clockSettings.left + 'px';
  if (clockSettings.fontSize) clockWidget.querySelector('.clock-time').style.fontSize = clockSettings.fontSize + 'px';
  if (clockSettings.color) clockWidget.querySelector('.clock-time').style.color = clockSettings.color;
}
let clockDrag = { active: false, startX: 0, startY: 0, origTop: 0, origLeft: 0 };
if (clockWidget) {
  clockWidget.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    clockDrag.active = true;
    clockDrag.startX = e.clientX;
    clockDrag.startY = e.clientY;
    clockDrag.origTop = parseInt(clockWidget.style.top || getComputedStyle(clockWidget).top);
    clockDrag.origLeft = parseInt(clockWidget.style.left || getComputedStyle(clockWidget).left);
    clockWidget.classList.add('dragging');
    e.preventDefault();
  });
  clockWidget.addEventListener('wheel', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const timeEl = clockWidget.querySelector('.clock-time');
    const currentSize = parseInt(getComputedStyle(timeEl).fontSize);
    const delta = e.deltaY > 0 ? -2 : 2;
    const newSize = Math.max(14, Math.min(72, currentSize + delta));
    timeEl.style.fontSize = newSize + 'px';
    saveClockSettings();
  }, { passive: false });
  clockWidget.addEventListener('dblclick', (e) => {
    e.preventDefault();
    const timeEl = clockWidget.querySelector('.clock-time');
    const currentColor = timeEl.style.color || '#fbbf24';
    const input = document.createElement('input');
    input.type = 'color';
    input.value = currentColor;
    input.style.position = 'fixed';
    input.style.top = '-100px';
    document.body.appendChild(input);
    input.addEventListener('input', (ev) => { timeEl.style.color = ev.target.value; saveClockSettings(); });
    input.addEventListener('change', () => input.remove());
    input.click();
  });
}
window.addEventListener('mousemove', (e) => {
  if (!clockDrag.active || !clockWidget) return;
  const newTop = clockDrag.origTop + (e.clientY - clockDrag.startY);
  const newLeft = clockDrag.origLeft + (e.clientX - clockDrag.startX);
  clockWidget.style.top = newTop + 'px';
  clockWidget.style.left = newLeft + 'px';
});
window.addEventListener('mouseup', () => {
  if (clockDrag.active) {
    clockDrag.active = false;
    if (clockWidget) clockWidget.classList.remove('dragging');
    saveClockSettings();
  }
});
let saveClockTimer = null;
function saveClockSettings() {
  if (!clockWidget) return;
  clearTimeout(saveClockTimer);
  saveClockTimer = setTimeout(() => {
    const timeEl = clockWidget.querySelector('.clock-time');
    localStorage.setItem('gb_clock', JSON.stringify({
      top: parseInt(clockWidget.style.top) || 8,
      left: parseInt(clockWidget.style.left) || 220,
      fontSize: parseInt(timeEl.style.fontSize) || 28,
      color: timeEl.style.color || '#fbbf24'
    }));
  }, 300);
}
