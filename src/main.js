import '@fontsource/manrope/cyrillic-400.css';
import '@fontsource/manrope/cyrillic-500.css';
import '@fontsource/manrope/cyrillic-600.css';
import '@fontsource/manrope/latin-400.css';
import '@fontsource/manrope/latin-500.css';
import '@fontsource/manrope/latin-600.css';
import './style.css';
import { comparePrices, exportRows, statusLabels } from './compare.js';
import { readPriceFile, downloadCSV, downloadXLSX, MAX_ROWS } from './files.js';

const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const money = value => value === null ? '—' : new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value);
let saved = {};
try { saved = JSON.parse(localStorage.getItem('pricelupa-settings') || '{}'); } catch { /* Storage is optional. */ }
const state = { old: null, next: null, report: null, filter: 'all', search: '', page: 1, ignoreCase: saved.ignoreCase !== false, sort: 'status' };
$('#app').innerHTML = `
  <header class="topbar"><div class="container nav"><a href="/" class="brand">ПрайсЛупа</a><nav aria-label="Главное меню"><a href="#how">Помощь</a><a href="#pricing">Тарифы</a></nav></div></header>
  <main>
    <section id="workspace" class="container workspace" aria-labelledby="page-title">
      <div class="page-heading"><div><h1 id="page-title">Сравнение прайс-листов</h1><p>Найдите изменения цен, новые и удалённые товары по артикулу.</p></div><button class="button secondary" id="demo-top">Загрузить пример</button></div>
      <div class="upload-grid"><div id="old-slot"></div><div id="next-slot"></div></div>
      <div class="compare-bar"><div><label class="checkbox-label"><input id="ignore-case" type="checkbox" ${state.ignoreCase ? 'checked' : ''}> Не учитывать регистр артикулов</label><p class="muted small">Пробелы по краям артикула не учитываются. Все цены в рублях.</p></div><button id="compare" class="button primary" disabled>Сравнить прайсы</button></div>
      <div id="message" role="status" aria-live="polite"></div>
      <div id="results"></div>
    </section>
    <div class="container ad-wrap" id="ad-wrap" hidden></div>
    <section id="how" class="container faq-section" aria-labelledby="help-title"><div><h2 id="help-title">Работа с файлами</h2><p class="section-description">Файлы не отправляются на сервер. После обновления страницы их нужно загрузить заново.</p><button class="text-button" id="demo">Загрузить пример</button></div><div class="faq-list">
      <details><summary>Форматы и ограничения</summary><p>XLSX и CSV до 10 МБ, до 20 000 товаров и 200 колонок. Выберите строку заголовков, если она не первая. В Excel можно выбрать лист, для CSV доступны кодировки UTF-8 и Windows-1251. Для старого XLS используйте «Сохранить как → XLSX» в Excel.</p></details>
      <details><summary>Дубликаты и некорректные цены</summary><p>Артикулы с повторениями и невалидной ценой исключаются из обоих прайсов, чтобы не создавать ложные новинки или удаления. Строки без артикула пропускаются. Список ошибок можно скачать отдельно. Одинаковая цена означает «Без изменений», даже если название товара поменялось.</p></details>
      <details><summary>Общая разница цен</summary><p>Сумма разниц за одну единицу каждого сопоставленного товара, без новых и удалённых позиций. Она не учитывает объёмы закупки, скидки, НДС или разные валюты и не является прогнозом экономии.</p></details>
      <details><summary>Формат цен и артикулов</summary><p>Введите неотрицательную цену до 1 трлн рублей. Допустимо до двух знаков после запятой: например, 1 250,50 ₽ или 1250.50. Ноль допустим; процентное изменение относительно нуля не рассчитывается. Артикулы 001 и 1 различаются: храните коды как текст. Формулы Excel читаются по сохранённому результату, не вычисляются.</p></details>
    </div></section>
    <section id="pricing" class="pricing-section" aria-labelledby="pricing-title"><div class="container pricing-layout"><div class="pricing-intro"><h2 id="pricing-title">Тарифы</h2><p class="section-description">Все функции текущей версии бесплатны. Подписка планируется, оплата ещё не подключена.</p><p class="section-description small">Для бесплатного тарифа предусмотрена реклама РСЯ. Она появится только после подключения и с вашего разрешения.</p></div><article class="plan"><h3>Бесплатный</h3><div class="plan-price">0 ₽</div><ul><li>До 20 000 товаров в каждом прайсе</li><li>Фильтры и проверка проблемных строк</li><li>Экспорт CSV и Excel без водяных знаков</li><li>Без регистрации и загрузки на сервер</li></ul><a href="#workspace" class="text-button">Перейти к сравнению</a></article><article class="plan pro"><h3>ПрайсЛупа Pro</h3><div class="plan-price">490 ₽ <span>/ месяц</span></div><p class="plan-note">Планируемый тариф</p><ul><li>Сохранённые профили поставщиков</li><li>Пакетная сверка нескольких прайсов</li><li>История цен и уведомления об изменениях</li><li>Рабочее пространство без рекламы</li></ul><button class="text-button" id="pro-info">О будущей подписке</button></article></div></section>
  </main>
  <footer><div class="container footer-inner"><a href="/" class="brand">ПрайсЛупа</a><div class="footer-tools"><a href="https://labels.sorokintech.ru">Ценники и этикетки</a><a href="https://smeta.sorokintech.ru">Сметы на ремонт</a></div><div class="footer-settings"><button class="text-button" id="privacy">Конфиденциальность</button><button class="text-button" id="clear-settings">Сбросить настройки</button></div></div></footer>
  <dialog id="info-dialog"><div class="dialog-header"><h2 id="dialog-title"></h2><button class="icon-button" id="close-dialog" aria-label="Закрыть">×</button></div><div id="dialog-content"></div><button class="button primary" id="dialog-ok">Понятно</button></dialog>`;

function showDialog(title, content) { $('#dialog-title').textContent = title; $('#dialog-content').innerHTML = content; $('#info-dialog').showModal(); }
$('#close-dialog').onclick = $('#dialog-ok').onclick = () => $('#info-dialog').close();
$('#info-dialog').onclick = e => { if (e.target === $('#info-dialog')) { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close(); } };
$('#pro-info').onclick = () => showDialog('Будущая подписка Pro', '<p>Планируемая цена: <strong>490 ₽ в месяц</strong>. Он объединит профили поставщиков, пакетную обработку, историю цен и отсутствие рекламы.</p><p>Это описание будущего продукта, а не предложение оплатить подписку. Регистрация, облачное хранение и оплата пока не подключены. Все доступные сейчас функции бесплатны.</p>');
$('#privacy').onclick = () => showDialog('Конфиденциальность', '<p>Ваши прайс-листы читаются и сравниваются в памяти браузера. Мы не загружаем файлы, их названия и содержимое на сервер. После закрытия или обновления страницы данные удаляются.</p><p>В localStorage сохраняется только настройка учёта регистра артикулов. Кнопка «Сбросить настройки» удаляет её. Сервер хостинга может записывать технические журналы запросов страницы, включая IP-адрес, время и браузер.</p><p>По умолчанию аналитика и рекламные скрипты отключены. Если владелец сайта подключит РСЯ, рекламный блок будет загружаться только после вашего нажатия «Разрешить рекламу»; тогда Яндекс получит технические данные вашего посещения и может использовать cookies согласно своей политике. Файлы прайсов рекламным системам не передаются. Вы можете отключить рекламу в любой момент.</p>');
$('#clear-settings').onclick = () => { try { localStorage.removeItem('pricelupa-settings'); } catch {} state.ignoreCase = true; $('#ignore-case').checked = true; invalidate(); message('Настройки сброшены.'); };

function message(text, isError = false) { $('#message').textContent = text; $('#message').className = text ? `notice ${isError ? 'error' : ''}` : ''; }
function renderEmptyResults() { $('#results').innerHTML = '<div class="initial-result"><h2>Результат сравнения</h2><p>Загрузите оба файла, проверьте колонки и нажмите «Сравнить прайсы».</p></div>'; }
function invalidate() { state.report = null; renderEmptyResults(); $('#compare').disabled = !(state.old && state.next); }

function guessMapping(headers) {
  const pick = re => headers.findIndex(x => re.test(String(x)));
  const key = pick(/артикул|sku|код|article/i), price = pick(/цена|price|стоимость/i), name = pick(/наимен|назван|name|товар/i);
  return { key: key >= 0 ? String(key) : '0', price: price >= 0 ? String(price) : String(Math.max(0, headers.length - 1)), name: name >= 0 ? String(name) : '' };
}
function getTable(data) { const rows = data.sheets[data.sheet].rows; return { headers: rows[data.headerRow - 1] ?? [], rows: rows.slice(data.headerRow) }; }

function renderSlot(side) {
  const data = state[side], isOld = side === 'old', title = isOld ? 'Старый прайс' : 'Новый прайс';
  const slot = $(`#${side}-slot`);
  slot.className = `upload-card ${data ? 'loaded' : ''}`;
  slot.innerHTML = `<div class="upload-title"><h3>${title}</h3><span class="file-type">XLSX / CSV</span></div><div class="drop-zone" id="drop-${side}"><input type="file" id="file-${side}" class="file-input" accept=".xlsx,.csv" aria-label="Загрузить ${title.toLowerCase()}"><label for="file-${side}"><strong>${data ? esc(data.filename) : 'Выбрать файл'}</strong><span>${data ? 'Заменить файл' : 'или перетащить в эту область'}</span></label></div><p class="file-limit">До 10 МБ, до 20 000 товаров.</p><div class="file-options"><label>Кодировка CSV<select id="encoding-${side}"><option value="utf-8" ${data?.encoding !== 'windows-1251' ? 'selected' : ''}>UTF-8</option><option value="windows-1251" ${data?.encoding === 'windows-1251' ? 'selected' : ''}>Windows-1251</option></select></label>${data ? `<label>Лист<select id="sheet-${side}">${data.sheets.map((s, i) => `<option value="${i}" ${i === data.sheet ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label><label>Строка заголовков<input type="number" id="header-${side}" min="1" max="100" value="${data.headerRow}"></label>` : '<span class="muted small">Для CSV с нечитаемыми буквами выберите Windows-1251.</span>'}</div><div id="mapping-${side}"></div>`;
  $(`#file-${side}`).onchange = e => { if (e.target.files[0]) loadFile(side, e.target.files[0]); };
  const drop = $(`#drop-${side}`);
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('dragover'); };
  drop.ondragleave = () => drop.classList.remove('dragover');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('dragover'); if (e.dataTransfer.files[0]) loadFile(side, e.dataTransfer.files[0]); };
  $(`#encoding-${side}`).onchange = () => { if (state[side]?.file && /\.csv$/i.test(state[side].filename)) loadFile(side, state[side].file); };
  if (data) {
    $(`#sheet-${side}`).onchange = e => { data.sheet = Number(e.target.value); data.headerRow = 1; data.mapping = guessMapping(getTable(data).headers); renderSlot(side); invalidate(); };
    $(`#header-${side}`).onchange = e => { const val = Number(e.target.value); if (!Number.isInteger(val) || val < 1 || val > Math.min(100, data.sheets[data.sheet].rows.length - 1)) { e.target.value = data.headerRow; message('Укажите существующую строку заголовков, после которой есть данные (от 1 до 100).', true); return; } data.headerRow = val; data.mapping = guessMapping(getTable(data).headers); renderMapping(side); invalidate(); };
    renderMapping(side);
  }
}
function renderMapping(side) {
  const data = state[side], table = getTable(data);
  const options = selected => table.headers.map((value, i) => `<option value="${i}" ${String(i) === String(selected) ? 'selected' : ''}>${i + 1}. ${esc(value || 'Без названия')}</option>`).join('');
  $(`#mapping-${side}`).innerHTML = `<div class="mapping-heading"><strong>Сопоставьте колонки</strong><span>${table.rows.filter(row => row.some(v => String(v ?? '').trim())).length.toLocaleString('ru-RU')} строк</span></div><div class="mapping-grid"><label>Артикул<select data-field="key">${options(data.mapping.key)}</select></label><label>Название<select data-field="name"><option value="">Не использовать</option>${options(data.mapping.name)}</select></label><label>Цена, ₽<select data-field="price">${options(data.mapping.price)}</select></label></div><div class="mini-preview"><span>Пример первой строки</span><p>${esc(table.rows[0]?.[data.mapping.key] ?? '—')} <span>·</span> ${esc(table.rows[0]?.[data.mapping.name] ?? 'Без названия')} <span>·</span> ${esc(table.rows[0]?.[data.mapping.price] ?? '—')} ₽</p></div>`;
  $(`#mapping-${side}`).querySelectorAll('select').forEach(select => { select.onchange = e => { data.mapping[e.target.dataset.field] = e.target.value; renderMapping(side); invalidate(); }; });
}

let loadSequence = { old: 0, next: 0 };
async function loadFile(side, file) {
  const seq = ++loadSequence[side];
  const encoding = $(`#encoding-${side}`).value;
  state[side] = null; invalidate();
  $(`#${side}-slot`).setAttribute('aria-busy', 'true');
  message(`Читаем «${file.name}»…`);
  try {
    const sheets = await readPriceFile(file, encoding);
    if (seq !== loadSequence[side]) return;
    if (!sheets.length || sheets[0].rows.length < 2) throw new Error('В первом листе нужна строка заголовков и хотя бы одна строка данных.');
    state[side] = { filename: file.name, file, sheets, sheet: 0, headerRow: 1, encoding, mapping: guessMapping(sheets[0].rows[0]) };
    renderSlot(side); invalidate(); message('Файл готов. Проверьте колонки артикула и цены.');
  } catch (error) { if (seq === loadSequence[side]) { renderSlot(side); message(`Не удалось открыть файл. ${error.message}`, true); } }
  finally { if (seq === loadSequence[side]) $(`#${side}-slot`).removeAttribute('aria-busy'); }
}

$('#ignore-case').onchange = e => { state.ignoreCase = e.target.checked; try { localStorage.setItem('pricelupa-settings', JSON.stringify({ ignoreCase: state.ignoreCase })); } catch {} invalidate(); };
function runCompare() {
  if (!state.old || !state.next) return;
  const before = getTable(state.old), after = getTable(state.next);
  if ([state.old, state.next].some(data => data.mapping.key === data.mapping.price)) { message('Артикул и цена должны быть разными колонками.', true); return; }
  if ([before, after].some(table => table.rows.length > MAX_ROWS)) { message(`Максимум ${MAX_ROWS.toLocaleString('ru-RU')} строк данных в одном прайсе.`, true); return; }
  state.report = comparePrices(before.rows, after.rows, state.old.mapping, state.next.mapping, { ignoreCase: state.ignoreCase, oldHeaderRow: state.old.headerRow, newHeaderRow: state.next.headerRow });
  state.page = 1; state.filter = 'all'; state.search = ''; state.sort = 'status';
  message(`Сравнение готово. Позиций в отчёте: ${state.report.results.length.toLocaleString('ru-RU')}. ${state.report.issues.length ? `Проблемных строк: ${state.report.issues.length}. Проверьте список ниже.` : 'Проблемных строк нет.'}`);
  renderResults();
}
$('#compare').onclick = runCompare;

function visibleRows() {
  if (!state.report) return [];
  const search = state.search.toLocaleLowerCase('ru');
  const order = { up: 0, down: 1, new: 2, removed: 3, same: 4 };
  return state.report.results.filter(row => (state.filter === 'all' || state.filter === 'changed' && ['up', 'down'].includes(row.status) || state.filter === row.status) && (!search || `${row.sku} ${row.name}`.toLocaleLowerCase('ru').includes(search))).sort((a, b) => state.sort === 'sku' ? a.sku.localeCompare(b.sku, 'ru', { numeric: true }) : state.sort === 'delta' ? Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0) : order[a.status] - order[b.status]);
}
function renderResults() {
  const { metrics: m, issues, blocked } = state.report;
  $('#results').innerHTML = `<div class="results-heading"><h2>Результат сравнения</h2><span class="result-count">${m.total.toLocaleString('ru-RU')} позиций</span></div><div class="stats"><div class="stat"><span>Подорожали</span><strong>${m.up.toLocaleString('ru-RU')}</strong></div><div class="stat"><span>Подешевели</span><strong>${m.down.toLocaleString('ru-RU')}</strong></div><div class="stat"><span>Новые товары</span><strong>${m.new.toLocaleString('ru-RU')}</strong></div><div class="stat"><span>Удалены</span><strong>${m.removed.toLocaleString('ru-RU')}</strong></div></div><div class="summary-line"><span>Без изменения цены: <strong>${m.same.toLocaleString('ru-RU')}</strong></span><span>Разница за 1 шт. каждого совпавшего товара: <strong class="${m.delta > 0 ? 'text-up' : 'text-down'}">${m.delta > 0 ? '+' : ''}${money(m.delta)} ₽</strong></span></div>${issues.length ? `<details class="issues"><summary>Проблемные строки: ${issues.length}</summary><p>Исключено артикулов: ${blocked}. Артикулы с ошибкой или повторением исключены из обоих прайсов. Строки без артикула пропущены. Исправьте данные в исходном файле и загрузите его снова.</p><button class="button secondary compact" id="export-issues">Скачать все ошибки CSV</button><div class="table-scroll"><table><thead><tr><th>Источник</th><th>Строка</th><th>Артикул</th><th>Причина</th></tr></thead><tbody>${issues.slice(0, 100).map(issue => `<tr><td>${esc(issue.source)}</td><td>${issue.row}</td><td>${esc(issue.key || '—')}</td><td>${esc(issue.reason)}</td></tr>`).join('')}</tbody></table></div>${issues.length > 100 ? '<p>Показаны первые 100 ошибок. Полный список доступен в CSV.</p>' : ''}</details>` : ''}<div class="report-panel"><div class="report-toolbar"><div class="filter-tabs" role="group" aria-label="Фильтр по статусу">${[['all','Все'],['changed','Изменения'],['new','Новые'],['removed','Удалённые'],['same','Без изменений']].map(([id,label]) => `<button data-filter="${id}" class="filter-tab ${state.filter === id ? 'active' : ''}" aria-pressed="${state.filter === id}">${label}</button>`).join('')}</div><div class="export-actions"><button class="button secondary compact" id="export-csv">Скачать CSV</button><button class="button secondary compact" id="export-xlsx">Скачать Excel</button></div></div><div class="search-toolbar"><label class="search-field"><span>Поиск по артикулу или названию</span><input id="search" type="search" aria-label="Поиск по артикулу или названию" value="${esc(state.search)}"></label><label class="sort-field">Сортировка<select id="sort"><option value="status">По статусу</option><option value="delta">По размеру изменения</option><option value="sku">По артикулу</option></select></label></div><p class="export-note">CSV и Excel включают все найденные строки с учётом фильтра и поиска.</p><div id="table-area"></div></div>`;
  document.querySelectorAll('[data-filter]').forEach(button => { button.onclick = () => { state.filter = button.dataset.filter; state.page = 1; document.querySelectorAll('[data-filter]').forEach(item => { item.classList.toggle('active', item === button); item.setAttribute('aria-pressed', item === button); }); renderTable(); }; });
  $('#search').oninput = e => { state.search = e.target.value; state.page = 1; renderTable(); };
  $('#sort').value = state.sort;
  $('#sort').onchange = e => { state.sort = e.target.value; state.page = 1; renderTable(); };
  $('#export-csv').onclick = () => { const rows = visibleRows(); if (rows.length) downloadCSV(exportRows(rows), 'pricelupa-report.csv'); };
  $('#export-xlsx').onclick = async () => { const rows = visibleRows(); if (!rows.length) return; const button = $('#export-xlsx'); button.disabled = true; button.textContent = 'Готовим…'; try { await downloadXLSX(exportRows(rows), 'pricelupa-report.xlsx'); } catch (error) { message(`Не удалось сохранить Excel: ${error.message}`, true); } finally { button.disabled = false; button.textContent = 'Скачать Excel'; } };
  if ($('#export-issues')) $('#export-issues').onclick = () => downloadCSV(issues.map(issue => ({ 'Источник': issue.source, 'Строка': issue.row, 'Артикул': issue.key, 'Причина': issue.reason })), 'pricelupa-errors.csv');
  renderTable();
}
function renderTable() {
  const rows = visibleRows(), pageSize = 50, pages = Math.max(1, Math.ceil(rows.length / pageSize));
  state.page = Math.min(state.page, pages);
  $('#export-csv').disabled = $('#export-xlsx').disabled = rows.length === 0;
  $('#table-area').innerHTML = rows.length ? `<div class="table-scroll"><table class="result-table"><thead><tr><th>Товар / артикул</th><th class="numeric">Было, ₽</th><th class="numeric">Стало, ₽</th><th class="numeric">Разница, ₽</th><th class="numeric">Изменение</th><th>Статус</th></tr></thead><tbody>${rows.slice((state.page - 1) * pageSize, state.page * pageSize).map(row => `<tr><td><strong class="product-name">${esc(row.name || 'Без названия')}</strong><span class="sku">${esc(row.sku)}</span></td><td class="numeric old-price">${money(row.oldPrice)}</td><td class="numeric current-price">${money(row.newPrice)}</td><td class="numeric ${row.delta > 0 ? 'text-up' : row.delta < 0 ? 'text-down' : ''}">${row.delta > 0 ? '+' : ''}${money(row.delta)}</td><td class="numeric">${row.percent === null ? '—' : `${row.percent > 0 ? '+' : ''}${money(Math.round(row.percent * 100) / 100)}%`}</td><td><span class="badge ${row.status}">${statusLabels[row.status]}</span></td></tr>`).join('')}</tbody></table></div><div class="pagination"><span>Показано ${(state.page - 1) * pageSize + 1}–${Math.min(state.page * pageSize, rows.length)} из ${rows.length.toLocaleString('ru-RU')}</span><div><button id="prev-page" class="icon-button" aria-label="Предыдущая страница" ${state.page === 1 ? 'disabled' : ''}>←</button><span>${state.page} / ${pages}</span><button id="next-page" class="icon-button" aria-label="Следующая страница" ${state.page === pages ? 'disabled' : ''}>→</button></div></div>` : `<div class="empty-state"><h3>Таких позиций нет</h3><p>${state.report.results.length ? 'Попробуйте другой фильтр или поисковый запрос.' : 'Проверьте выбранные колонки и список ошибок выше.'}</p></div>`;
  if ($('#prev-page')) { $('#prev-page').onclick = () => { state.page--; renderTable(); }; $('#next-page').onclick = () => { state.page++; renderTable(); }; }
}

function loadDemo() {
  const before = [['Артикул','Наименование','Цена'],['ST-101','Бумага А4, 500 листов',380],['ST-102','Ручка шариковая, синяя',25],['ST-103','Папка-регистратор 75 мм',210],['ST-104','Блокнот А5, 80 листов',250],['ST-105','Стикеры 76 × 76 мм',89],['ST-106','Маркер перманентный',65],['ST-107','Скрепки, 100 шт.',40],['ST-108','Степлер №24/6',320]];
  const after = [['Артикул','Наименование','Цена'],['ST-101','Бумага А4, 500 листов',420],['ST-102','Ручка шариковая, синяя',25],['ST-103','Папка-регистратор 75 мм',225],['ST-104','Блокнот А5, 80 листов',220],['ST-105','Стикеры 76 × 76 мм',79],['ST-107','Скрепки, 100 шт.',40],['ST-108','Степлер №24/6',350],['ST-109','Набор текстовыделителей',190],['ST-110','Лоток для документов',280]];
  for (const [side, rows] of [['old',before],['next',after]]) { loadSequence[side]++; state[side] = { filename: side === 'old' ? 'Старые цены.csv' : 'Новые цены.csv', sheets: [{ name: 'Прайс', rows }], sheet: 0, headerRow: 1, encoding: 'utf-8', mapping: guessMapping(rows[0]) }; renderSlot(side); }
  invalidate(); runCompare(); $('#workspace').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
$('#demo').onclick = $('#demo-top').onclick = loadDemo;
renderSlot('old'); renderSlot('next'); renderEmptyResults();

const adBlock = import.meta.env.VITE_RSYA_BLOCK_ID;
if (adBlock && /^R-A-\d+-\d+$/.test(adBlock)) {
  const wrap = $('#ad-wrap'); wrap.hidden = false;
  wrap.innerHTML = '<div class="ad-consent"><span><strong>Реклама РСЯ</strong><small>С вашего разрешения загрузим блок РСЯ. Яндекс получит технические данные посещения.</small></span><button id="enable-ads" class="button secondary compact">Разрешить рекламу</button></div>';
  $('#enable-ads').onclick = () => {
    wrap.innerHTML = '<div class="ad-label">Реклама РСЯ <button class="text-button" id="disable-ads">Отключить</button></div><div id="yandex_rtb"></div>';
    window.yaContextCb = window.yaContextCb || [];
    window.yaContextCb.push(() => window.Ya.Context.AdvManager.render({ blockId: adBlock, renderTo: 'yandex_rtb', disableGrab: true }));
    const script = document.createElement('script'); script.src = 'https://yandex.ru/ads/system/context.js'; script.async = true; document.head.append(script);
    $('#disable-ads').onclick = () => location.reload();
  };
}


