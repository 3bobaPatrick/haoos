/* =========================================================
УПРАВЛЕНИЕ ПЛАВАЮЩИМИ ПАНЕЛЯМИ
========================================================= */

// Локальная функция $ для panels.js (не зависит от app.js)
const $$ = s => document.querySelector(s);

const panelsState = {
  elementsOpen: false,
  inspectorOpen: false,
  inspectorPinned: false
};

const elementsToggle = $$('#elements-toggle');
const elementsModal = $$('#elements-modal');
const elementsClose = $$('#elements-close');
const inspectorModal = $$('#inspector-modal');
const inspectorClose = $$('#inspector-close');
const inspectorTitle = $$('#inspector-title');

/* ===== Меню элементов (слева) ===== */
function toggleElementsPanel() {
  panelsState.elementsOpen = !panelsState.elementsOpen;
  elementsModal.classList.toggle('open', panelsState.elementsOpen);
  elementsToggle.textContent = panelsState.elementsOpen ? '✕' : '📦';
  elementsToggle.title = panelsState.elementsOpen ? 'Закрыть меню элементов' : 'Открыть меню элементов';
}

if (elementsToggle) {
  elementsToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleElementsPanel();
  });
}

if (elementsClose) {
  elementsClose.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleElementsPanel();
  });
}

/* ===== Инспектор (снизу) ===== */
function openInspector() {
  if (inspectorModal && !inspectorModal.classList.contains('open')) {
    inspectorModal.classList.add('open');
    panelsState.inspectorOpen = true;
  }
}

function closeInspector() {
  if (inspectorModal) {
    inspectorModal.classList.remove('open');
    panelsState.inspectorOpen = false;
    panelsState.inspectorPinned = false;
  }
}

if (inspectorClose) {
  inspectorClose.addEventListener('click', (e) => {
    e.stopPropagation();
    panelsState.inspectorPinned = true;
    closeInspector();
  });
}

/* ===== Закрытие меню элементов при клике вне его ===== */
document.addEventListener('click', (e) => {
  if (panelsState.elementsOpen && 
      elementsModal && !elementsModal.contains(e.target) && 
      elementsToggle && !elementsToggle.contains(e.target)) {
    toggleElementsPanel();
  }
});

/* ===== Закрытие меню элементов по Escape ===== */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (panelsState.elementsOpen) {
      toggleElementsPanel();
    }
  }
});

/* ===== Инициализация ===== */
if (elementsModal) elementsModal.classList.remove('open');
if (inspectorModal) inspectorModal.classList.remove('open');