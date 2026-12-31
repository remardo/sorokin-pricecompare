export function parsePrice(value) {
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0 && value <= 1e12 ? Math.round((value + Number.EPSILON) * 100) / 100 : null;
  let text = String(value ?? '').trim().replace(/(?:₽|руб\.?|RUB)$/iu, '').trim().replace(/[\s\u00a0\u202f]/g, '');
  // Both separators: the rightmost is decimal, the other must group triples.
  if (text.includes(',') && text.includes('.')) {
    const decimal = text.lastIndexOf(',') > text.lastIndexOf('.') ? ',' : '.';
    const group = decimal === ',' ? '.' : ',';
    const parts = text.split(decimal);
    if (parts.length !== 2 || !/^\d{1,2}$/.test(parts[1])) return null;
    const grouped = parts[0].split(group);
    if (!/^\d{1,3}$/.test(grouped[0]) || grouped.slice(1).some(x => !/^\d{3}$/.test(x))) return null;
    text = `${grouped.join('')}.${parts[1]}`;
  } else text = text.replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const number = Number(text);
  return number <= 1e12 ? Math.round((number + Number.EPSILON) * 100) / 100 : null;
}

export function normalizeKey(value, ignoreCase = true) {
  const key = String(value ?? '').normalize('NFC').trim();
  return ignoreCase ? key.toLocaleLowerCase('ru') : key;
}

export function indexRows(rows, mapping, options = {}) {
  const index = new Map(), blocked = new Set(), issues = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (row.every(v => String(v ?? '').trim() === '')) continue;
    const key = normalizeKey(row[mapping.key], options.ignoreCase);
    const rowNumber = (options.headerRow ?? 1) + i + 1;
    if (!key) { issues.push({ row: rowNumber, key: '', reason: 'Пустой артикул' }); continue; }
    if (index.has(key) || blocked.has(key)) {
      blocked.add(key); index.delete(key);
      issues.push({ row: rowNumber, key: String(row[mapping.key]), reason: 'Повторяющийся артикул — все его строки исключены' });
      continue;
    }
    const price = parsePrice(row[mapping.price]);
    if (price === null) {
      blocked.add(key);
      issues.push({ row: rowNumber, key: String(row[mapping.key]), reason: 'Некорректная или пустая цена (нужна неотрицательная цена, до двух знаков после запятой)' });
      continue;
    }
    index.set(key, { key, sku: String(row[mapping.key]).trim(), name: mapping.name === '' ? '' : String(row[mapping.name] ?? '').trim(), price });
  }
  return { index, blocked, issues };
}

export function comparePrices(oldRows, newRows, oldMapping, newMapping, options = {}) {
  const before = indexRows(oldRows, oldMapping, { ...options, headerRow: options.oldHeaderRow });
  const after = indexRows(newRows, newMapping, { ...options, headerRow: options.newHeaderRow });
  const blocked = new Set([...before.blocked, ...after.blocked]);
  const results = [];
  for (const key of new Set([...before.index.keys(), ...after.index.keys()])) {
    if (blocked.has(key)) continue;
    const old = before.index.get(key), next = after.index.get(key);
    const delta = old && next ? Math.round((next.price - old.price) * 100) / 100 : null;
    const status = !old ? 'new' : !next ? 'removed' : delta > 0 ? 'up' : delta < 0 ? 'down' : 'same';
    results.push({ key, sku: next?.sku ?? old.sku, name: next?.name || old?.name || '', oldPrice: old?.price ?? null, newPrice: next?.price ?? null, delta, percent: old && next && old.price !== 0 ? delta / old.price * 100 : null, status });
  }
  const metrics = { total: results.length, new: 0, removed: 0, up: 0, down: 0, same: 0, delta: 0, comparable: 0 };
  for (const row of results) {
    metrics[row.status]++;
    if (row.delta !== null) { metrics.delta += row.delta; metrics.comparable++; }
  }
  metrics.delta = Math.round(metrics.delta * 100) / 100;
  return { results, metrics, issues: [...before.issues.map(x => ({ ...x, source: 'Старый прайс' })), ...after.issues.map(x => ({ ...x, source: 'Новый прайс' }))], blocked: blocked.size };
}

export const statusLabels = { new: 'Новый', removed: 'Удалён', up: 'Подорожал', down: 'Подешевел', same: 'Без изменений' };

export function exportRows(rows) {
  return rows.map(row => ({ 'Артикул': row.sku, 'Название': row.name, 'Старая цена, ₽': row.oldPrice ?? '', 'Новая цена, ₽': row.newPrice ?? '', 'Изменение, ₽': row.delta ?? '', 'Изменение, %': row.percent === null ? '' : Math.round(row.percent * 100) / 100, 'Статус': statusLabels[row.status] }));
}
