<!-- =========================================================
МОДАЛЬНЫЕ ОКНА: вход, админ-панель, подсказки, подтверждение,
пароль, текст, поиск, статистика, размер карты
========================================================= -->
<div class="modal-overlay" id="login-modal">
  <div class="modal" style="width:400px">
    <div class="modal-head"><span>🔐 Вход в систему</span></div>
    <div class="modal-body">
      <form class="login-form" autocomplete="off" onsubmit="return false;">
        <div class="field"><label>Пользователь</label><select id="login-username" autocomplete="off"><option value="">— выберите —</option></select></div>
        <div class="field"><label>Пароль</label><input type="password" id="login-password" placeholder="Введите пароль..." autocomplete="new-password"></div>
        <div id="login-error" style="color:var(--danger); font-size:12px; display:none; margin-top:8px;">❌ Неверное имя пользователя или пароль</div>
        <button class="btn primary" id="login-submit" type="button">Войти</button>
        <div class="muted" style="font-size:11px; text-align:center; margin-top:8px;">Админ по умолчанию: <b>admin</b> / <b>admin123</b></div>
      </form>
    </div>
  </div>
</div>

<div class="modal-overlay" id="admin-modal">
  <div class="modal" style="width:600px">
    <div class="modal-head"><span>👥 Управление пользователями</span><span class="close" id="admin-close">✕</span></div>
    <div class="modal-body">
      <h3>Добавить пользователя</h3>
      <div class="login-form" style="max-width:100%;">
        <div class="field"><label>Имя пользователя</label><input type="text" id="new-username" placeholder="ivanov" autocomplete="off"></div>
        <div class="field"><label>Пароль</label><input type="password" id="new-password" placeholder="Введите пароль..." autocomplete="new-password"></div>
        <div class="field"><label>Роль</label><select id="new-role"><option value="viewer">👁 Наблюдатель</option><option value="dispatcher">🎛 Диспетчер</option><option value="admin">🔑 Админ</option></select></div>
        <button class="btn primary" id="btn-create-user">Создать пользователя</button>
      </div>
      <h3>Список пользователей</h3>
      <div class="users-list" id="users-list"></div>
    </div>
  </div>
</div>

<div class="modal-overlay" id="help-modal">
  <div class="modal">
    <div class="modal-head"><span>📘 Подсказки</span><span class="close" id="help-close">✕</span></div>
    <div class="modal-body">
      <h3>Панели</h3>
      <ul><li><b>📦 Ярлычок слева</b> — открыть меню элементов</li><li><b>Кнопка › справа</b> — свернуть или развернуть инфопанель</li><li>Инфопанель автоматически открывается при появлении событий</li></ul>
      <h3>Навигация</h3>
      <ul><li><b>Колесо мыши</b> — зум к курсору</li><li><b>ПКМ + движение</b> — перемещение поля схемы</li><li><b>Мини-карта</b> — клик по пустому месту = переход; перетаскивание рамки = навигация</li></ul>
      <h3>Размер карты</h3>
      <ul><li><b>☰ Меню → ✏️ Рисование → 📐 Размер карты</b> — открыть диалог настройки</li><li>Размер сохраняется для каждой комнаты отдельно</li><li>Диапазон: от 1000×1000 до 10000×10000 px</li></ul>
      <h3>Роли и права</h3>
      <ul><li><b>🔑 Админ</b> — полное редактирование + управление пользователями (сессия 5 мин)</li><li><b>🎛 Диспетчер</b> — рубильники и примечания (бесконечная сессия)</li><li><b>👁 Наблюдатель</b> — только просмотр (бесконечная сессия)</li></ul>
      <h3>Горячие клавиши</h3>
      <ul><li><kbd>Ctrl</kbd>+<kbd>0</kbd> — вписать схему в экран</li><li><kbd>Ctrl</kbd>+<kbd>1..5</kbd> — выделить все элементы типа (ПС/ТП/Опоры/Потребители/Шины)</li><li><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> — центрировать вид на выделении</li><li><kbd>Ctrl</kbd>+<kbd>D</kbd> — дублировать вправо</li><li><kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> — дублировать влево</li><li><kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>D</kbd> — дублировать вверх</li></ul>
    </div>
  </div>
</div>

<div class="modal-overlay" id="confirm-modal">
  <div class="modal" style="width:440px">
    <div class="modal-head"><span id="confirm-title">Подтверждение</span></div>
    <div class="modal-body" style="padding:24px;">
      <p id="confirm-message" style="margin-bottom:16px; font-size:14px; text-align:center;"></p>
      <div id="confirm-options" style="margin-bottom:16px;"></div>
      <div style="display:flex; gap:12px; justify-content:center;"><button class="btn primary" id="confirm-ok">Подтвердить</button><button class="btn" id="confirm-cancel">Отмена</button></div>
    </div>
  </div>
</div>

<div class="modal-overlay" id="password-modal">
  <div class="modal" style="width:400px">
    <div class="modal-head"><span>🔑 Вход в режим администратора</span></div>
    <div class="modal-body">
      <p class="muted" style="margin-bottom:12px;">Введите пароль администратора.</p>
      <div class="field"><label>Пароль</label><input type="password" id="admin-password" placeholder="Введите пароль..." autocomplete="off"></div>
      <div id="password-error" style="color:var(--danger); font-size:12px; display:none; margin-top:8px;">❌ Неверный пароль</div>
    </div>
    <div class="modal-footer"><button class="btn" id="pwd-cancel">Отмена</button><button class="btn primary" id="pwd-ok">Войти</button></div>
  </div>
</div>

<div class="modal-overlay" id="text-modal">
  <div class="modal" style="width:460px">
    <div class="modal-head"><span>🔤 Текст на схеме</span><span class="close" id="text-close">✕</span></div>
    <div class="modal-body">
      <div class="field"><label>Текст</label><textarea id="text-input" rows="3" placeholder="Введите текст..."></textarea></div>
      <div class="field"><label>Размер шрифта (px)</label><input type="number" id="text-size-input" value="14" min="8" max="72"></div>
      <div class="field"><label>Цвет</label><input type="color" id="text-color-input" value="#cbd5e1" style="height:40px;"></div>
    </div>
    <div class="modal-footer"><button class="btn" id="text-cancel">Отмена</button><button class="btn primary" id="text-ok">Добавить</button></div>
  </div>
</div>

<div class="modal-overlay" id="search-modal">
  <div class="modal" style="width:520px">
    <div class="modal-head"><span>🔍 Поиск по элементам</span><span class="close" id="search-close">✕</span></div>
    <div class="modal-body">
      <div class="field"><input type="text" id="search-input" placeholder="Введите имя элемента..." autofocus></div>
      <div class="search-results" id="search-results"></div>
    </div>
  </div>
</div>

<div class="modal-overlay" id="stats-modal">
  <div class="modal" style="width:520px">
    <div class="modal-head"><span>📊 Статистика схемы</span><span class="close" id="stats-close">✕</span></div>
    <div class="modal-body" id="stats-body"></div>
  </div>
</div>

<div class="modal-overlay" id="canvas-size-modal">
  <div class="modal" style="width:520px">
    <div class="modal-head"><span>📐 Размер карты комнаты</span><span class="close" id="canvas-size-close">✕</span></div>
    <div class="modal-body">
      <div class="muted" style="margin-bottom:12px;">Текущий размер: <b id="current-canvas-size">3200 × 2000 px</b><br>Комната: <b id="current-room-name">—</b></div>
      <h3>Быстрый выбор</h3>
      <div class="canvas-presets">
        <button class="btn canvas-preset-btn" data-w="3200" data-h="2000">3200 × 2000 <span class="muted">по умолчанию</span></button>
        <button class="btn canvas-preset-btn" data-w="4000" data-h="3000">4000 × 3000 <span class="muted">средняя</span></button>
        <button class="btn canvas-preset-btn" data-w="5000" data-h="4000">5000 × 4000 <span class="muted">большая</span></button>
        <button class="btn canvas-preset-btn" data-w="6000" data-h="4000">6000 × 4000 <span class="muted">широкая</span></button>
        <button class="btn canvas-preset-btn" data-w="8000" data-h="6000">8000 × 6000 <span class="muted">очень большая</span></button>
        <button class="btn canvas-preset-btn" data-w="10000" data-h="8000">10000 × 8000 <span class="muted">максимум</span></button>
      </div>
      <h3>Произвольный размер</h3>
      <div class="canvas-size-custom">
        <div class="canvas-size-row"><label>Ширина (px):</label><input type="number" id="canvas-width-modal" min="1000" max="10000" step="100" value="3200"></div>
        <div class="canvas-size-row"><label>Высота (px):</label><input type="number" id="canvas-height-modal" min="1000" max="10000" step="100" value="2000"></div>
      </div>
      <div class="muted" style="font-size:11px; margin-top:12px; line-height:1.5;">⚠️ Размер применяется только к текущей комнате.<br>💾 Настройки сохраняются в браузере и загружаются при следующем открытии.<br>📏 Диапазон: от 1000×1000 до 10000×10000 px.</div>
    </div>
    <div class="modal-footer"><button class="btn" id="canvas-size-cancel">Отмена</button><button class="btn primary" id="canvas-size-apply">Применить</button></div>
  </div>
</div>
