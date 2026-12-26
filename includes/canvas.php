<main>
  <button id="elements-toggle" class="panel-float-toggle left" title="Элементы">📦</button>
  <div class="zoom-controls">
    <button id="zoom-in" class="zoom-btn" title="Приблизить">🔍+</button>
    <button id="zoom-out" class="zoom-btn" title="Отдалить">🔍−</button>
    <button id="zoom-reset" class="zoom-btn" title="Сбросить масштаб">⊙</button>
    <button id="zoom-fit" class="zoom-btn" title="Вписать в экран (Ctrl+0)">⊡</button>
    <span id="zoom-level" class="zoom-label">100%</span>
  </div>
  <div id="elements-modal" class="floating-panel left">
    <div class="panel-header"><h3>Элементы</h3><button class="panel-close" id="elements-close" title="Закрыть">✕</button></div>
    <div class="panel-content">
      <div class="palette" id="palette"></div>
      <button class="btn allow-viewer" id="btn-add-text" style="width:100%; margin-bottom:12px;">🔤 Добавить текст</button>
    </div>
  </div>
  <div id="canvas-wrap">
    <div id="canvas">
      <svg id="wires"></svg>
      <div class="canvas-border" id="canvas-border"><div class="canvas-border-label" id="canvas-border-label">3200 × 2000 px</div></div>
    </div>
    <div id="selection-rect"></div>
    <div class="draw-banner" id="draw-banner">Режим рисования — кликайте точки, Enter/двойной клик — завершить, Esc — отмена.</div>
    <div id="minimap">
      <div class="mm-label">Мини-карта</div>
      <canvas id="minimap-canvas" width="440" height="280"></canvas>
      <div class="viewport-rect" id="minimap-viewport"></div>
      <button class="minimap-close" id="minimap-close" title="Скрыть мини-карту">✕</button>
    </div>
    <button id="minimap-restore" class="minimap-restore-btn" title="Показать мини-карту">🗺️</button>
  </div>
  <div class="right-column" id="right-column">
    <div id="info-panel">
      <div class="ip-head">⚠ Состояние сети</div>
      <div class="ip-body" id="ip-body"><div class="ip-empty">Загрузка…</div></div>
    </div>
  </div>
  <div class="info-panel-toggle panel-open" id="info-panel-toggle" title="Свернуть инфопанель" style="right: 260px;">›</div>
  <div id="inspector-modal" class="floating-panel bottom">
    <div class="panel-header"><h3 id="inspector-title">Свойства</h3><button class="panel-close" id="inspector-close" title="Закрыть">✕</button></div>
    <div class="panel-content"><div id="inspector-body" class="muted">Выберите элемент или линию.</div></div>
  </div>
</main>
