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
