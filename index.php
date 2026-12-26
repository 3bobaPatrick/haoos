<?php require_once __DIR__ . '/config.php'; ?>
<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Мнемосхема ПРРЭС</title>
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="css/theme.css">
<link rel="stylesheet" href="css/panels.css">
</head>
<body>
<header>
  <h1>⚡ <span>Мнемосхема ПРРЭС</span></h1>
  <div id="clock-widget" class="clock-widget">
    <div class="clock-time" id="clock-time">00:00</div>
    <div class="clock-date" id="clock-date">01.01.2026</div>
  </div>
  <div class="dropdown">
    <button class="btn allow-viewer" id="btn-menu">☰ Меню</button>
    <div class="dropdown-content" id="dropdown-menu">
      <div class="submenu-group">
        <div class="submenu-trigger"><span class="dd-ico">📂</span><span>Импорт и экспорт</span><span class="submenu-arrow">▶</span></div>
        <div class="submenu-content">
          <button class="dropdown-item allow-viewer" id="btn-export"><span class="dd-ico">💾</span>Экспорт JSON</button>
          <button class="dropdown-item allow-viewer" id="btn-import"><span class="dd-ico">📥</span>Импорт JSON</button>
          <button class="dropdown-item allow-viewer" id="btn-png"><span class="dd-ico">🖼</span>Экспорт PNG</button>
          <button class="dropdown-item allow-viewer" id="btn-report"><span class="dd-ico">📄</span>Экспорт отчёта</button>
        </div>
      </div>
      <div class="submenu-divider"></div>
      <div class="submenu-group">
        <div class="submenu-trigger"><span class="dd-ico">📋</span><span>Журналы</span><span class="submenu-arrow">▶</span></div>
        <div class="submenu-content">
          <button class="dropdown-item allow-viewer" id="btn-stats"><span class="dd-ico">📊</span>Статистика схемы</button>
          <button class="dropdown-item allow-viewer" id="btn-journal"><span class="dd-ico">📝</span>Журнал операций</button>
        </div>
      </div>
      <div class="submenu-divider"></div>
      <div class="submenu-group">
        <div class="submenu-trigger"><span class="dd-ico">⚙️</span><span>Настройки и слои</span><span class="submenu-arrow">▶</span></div>
        <div class="submenu-content">
          <button class="dropdown-item allow-viewer" id="btn-theme"><span class="dd-ico" id="theme-icon">🌙</span>Тема: <span id="theme-state">Тёмная</span></button>
          <button class="dropdown-item allow-viewer" id="btn-sound"><span class="dd-ico">🔊</span>Звуки: <span id="sound-state">ВКЛ</span></button>
          <button class="dropdown-item allow-viewer" id="btn-minimap"><span class="dd-ico" id="minimap-icon">🗺️</span>Мини-карта: <span id="minimap-state">ВКЛ</span></button>
          <button class="dropdown-item allow-viewer" id="btn-snap"><span class="dd-ico">⊞</span>Привязка к сетке</button>
          <button class="dropdown-item allow-viewer" id="btn-show-border"><span class="dd-ico">▭</span>Границы карты: <span id="border-state">ВКЛ</span></button>
          <div class="submenu-divider"></div>
          <div class="submenu-group submenu-nested">
            <div class="submenu-trigger"><span class="dd-ico">📑</span><span>Слои</span><span class="submenu-arrow">▶</span></div>
            <div class="submenu-content">
              <div class="layer-row"><input type="checkbox" id="layer-substation" checked><span style="background:var(--accent);width:12px;height:12px;border-radius:3px;"></span><label for="layer-substation">Подстанции</label></div>
              <div class="layer-row"><input type="checkbox" id="layer-tp" checked><span style="background:var(--text);width:12px;height:12px;border-radius:3px;"></span><label for="layer-tp">ТП / КТП / СТП</label></div>
              <div class="layer-row"><input type="checkbox" id="layer-pole" checked><span style="background:var(--accent);width:12px;height:12px;border-radius:3px;"></span><label for="layer-pole">Опоры</label></div>
              <div class="layer-row"><input type="checkbox" id="layer-city" checked><span style="background:var(--text);width:12px;height:12px;border-radius:3px;"></span><label for="layer-city">Потребители</label></div>
              <div class="layer-row"><input type="checkbox" id="layer-lines" checked><span style="background:var(--ok);width:12px;height:12px;border-radius:3px;"></span><label for="layer-lines">Линии</label></div>
              <div class="layer-row"><input type="checkbox" id="layer-text" checked><span style="background:var(--muted);width:12px;height:12px;border-radius:3px;"></span><label for="layer-text">Текст</label></div>
              <div class="layer-row"><input type="checkbox" id="layer-works" checked><span style="background:#fbbf24;width:12px;height:12px;border-radius:3px;"></span><label for="layer-works">Работы на линиях</label></div>
            </div>
          </div>
          <div class="submenu-group submenu-nested">
            <div class="submenu-trigger"><span class="dd-ico">⚡</span><span>Поток</span><span class="submenu-arrow">▶</span></div>
            <div class="submenu-content">
              <button class="dropdown-item allow-viewer" id="btn-flow"><span class="dd-ico">⚡</span>Включить анимацию</button>
              <div class="submenu-divider"></div>
              <div class="setting-row"><span>Скорость:</span><input type="range" id="flow-speed" min="0.3" max="3" step="0.1" value="1"><span class="setting-value" id="flow-speed-val">1.0</span></div>
              <div class="setting-row"><span>Толщина:</span><input type="range" id="flow-width" min="1" max="5" step="0.5" value="2.5"><span class="setting-value" id="flow-width-val">2.5</span></div>
              <div class="setting-row"><span>Яркость:</span><input type="range" id="flow-opacity" min="0.3" max="1" step="0.05" value="0.9"><span class="setting-value" id="flow-opacity-val">0.9</span></div>
            </div>
          </div>
        </div>
      </div>
      <div class="submenu-divider"></div>
      <div class="submenu-group">
        <div class="submenu-trigger"><span class="dd-ico">✏️</span><span>Рисование</span><span class="submenu-arrow">▶</span></div>
        <div class="submenu-content">
          <button class="dropdown-item allow-viewer" id="btn-canvas-size"><span class="dd-ico">📐</span>Размер карты комнаты</button>
          <div class="submenu-divider"></div>
          <button class="dropdown-item allow-viewer" id="btn-chain"><span class="dd-ico">🔗</span>Цепочка</button>
          <button class="dropdown-item allow-viewer" id="btn-draw-line"><span class="dd-ico">✏️</span>Рисование линии</button>
          <button class="dropdown-item allow-viewer" id="btn-demo"><span class="dd-ico">🎯</span>Загрузить демо-схему</button>
        </div>
      </div>
      <div class="submenu-divider"></div>
      <button class="dropdown-item allow-viewer" id="btn-search"><span class="dd-ico">🔍</span>Поиск (Ctrl+F)</button>
      <div class="submenu-divider"></div>
      <button class="dropdown-item allow-viewer" id="btn-admin-panel"><span class="dd-ico">👥</span>Управление пользователями</button>
      <button class="dropdown-item allow-viewer" id="btn-logout"><span class="dd-ico">🚪</span>Выйти</button>
      <div class="submenu-divider"></div>
      <button class="dropdown-item allow-viewer" id="btn-help"><span class="dd-ico">?</span>Подсказки (F1)</button>
    </div>
  </div>
  <div class="room-bar-tabs" id="room-tabs"></div>
  <div class="room-bar-actions">
    <button class="btn small allow-viewer" id="btn-room-new" title="Новая схема">➕</button>
    <button class="btn small allow-viewer" id="btn-room-rename" title="Переименовать">✏️</button>
    <button class="btn small allow-viewer danger" id="btn-room-delete" title="Удалить">🗑</button>
  </div>
  <div class="role-bar" id="role-bar">
    <span class="role-dot"></span>
    <select id="role-select">
      <option value="viewer">👁 Наблюдатель</option>
      <option value="dispatcher">🎛 Диспетчер</option>
      <option value="admin">🔑 Админ</option>
    </select>
    <span class="role-badge viewer" id="role-badge">Наблюдатель</span>
  </div>
  <div class="save-status" id="save-status"><span class="dot"></span><span id="save-text">Готово</span></div>
  <button class="btn icon allow-viewer" id="btn-search-header" title="Поиск (Ctrl+F)">🔍</button>
  <div class="stats-bar" id="stats-bar"></div>
</header>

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

<div id="journal-panel"><div class="jp-head">📋 Журнал операций <span class="close" id="jp-close">✕</span></div><div class="jp-body" id="jp-body"></div></div>

<?php require __DIR__ . '/includes/modals.php'; ?>

<div id="toast"></div>
<input type="file" id="file-import" accept=".json" style="display:none">
<input type="file" id="file-import-settings" accept=".json" class="settings-file-input" style="display:none">


<!-- Ядро и модули приложения (порядок загрузки важен) -->
<script src="js/elements.js"></script>
<script src="js/core.js"></script>
<script src="js/auth.js"></script>
<script src="js/settings.js"></script>
<script src="js/modals.js"></script>
<script src="js/layers.js"></script>
<script src="js/viewport.js"></script>
<script src="js/flow.js"></script>
<script src="js/nodes.js"></script>
<script src="js/texts.js"></script>
<script src="js/links.js"></script>
<script src="js/search.js"></script>
<script src="js/stats.js"></script>
<script src="js/keys.js"></script>
<script src="js/inspector.js"></script>
<script src="js/zoom.js"></script>
<script src="js/clipboard.js"></script>
<script src="js/rooms.js"></script>
<script src="js/palette.js"></script>
<script src="js/journal.js"></script>
<script src="js/ui.js"></script>
<script src="js/history.js"></script>
<script src="js/clock.js"></script>
<script src="js/user-settings.js"></script>
<script src="js/panels.js"></script>
<script src="js/init.js"></script>
</body>
</html>
