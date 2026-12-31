import Papa from 'papaparse';

export const MAX_ROWS = 20000;
export async function readPriceFile(file, encoding = 'utf-8') {
  if (file.size > 10 * 1024 * 1024) throw new Error('Файл больше 10 МБ. Разделите прайс на несколько файлов.');
  if (/\.csv$/i.test(file.name)) {
    const text = new TextDecoder(encoding).decode(await file.arrayBuffer());
    const parsed = Papa.parse(text, { skipEmptyLines: false, dynamicTyping: false });
    const serious = parsed.errors.filter(x => x.code !== 'UndetectableDelimiter');
    if (serious.length) throw new Error(`Ошибка CSV: ${serious[0].message}. Проверьте разделители и кавычки.`);
    return [{ name: 'CSV', rows: validateRows(parsed.data) }];
  }
  if (!/\.xlsx$/i.test(file.name)) throw new Error('Поддерживаются .xlsx и .csv. Старый .xls сначала сохраните как .xlsx.');
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  if (!workbook.worksheets.length) throw new Error('В книге нет листов.');
  return workbook.worksheets.filter(sheet => sheet.state !== 'veryHidden').map(sheet => {
    if (sheet.rowCount > MAX_ROWS + 100) throw new Error(`В листе «${sheet.name}» слишком много строк. Максимум: ${MAX_ROWS}.`);
    if (sheet.columnCount > 200) throw new Error('В листе больше 200 колонок. Удалите лишние колонки и форматирование.');
    const rows = [];
    for (let r = 1; r <= sheet.rowCount; r++) {
      const row = [];
      for (let c = 1; c <= sheet.columnCount; c++) {
        const cell = sheet.getRow(r).getCell(c);
        const v = cell.value;
        row.push(typeof v === 'number' ? (cell.numFmt && /^0{2,}$/.test(cell.numFmt) ? cell.text.padStart(cell.numFmt.length, '0') : v) : v?.formula || v?.sharedFormula ? (v.result ?? '') : v?.richText ? v.richText.map(t => t.text).join('') : v?.text ?? (v instanceof Date ? v.toISOString().slice(0, 10) : v?.error ? '' : v ?? ''));
      }
      rows.push(row);
    }
    return { name: sheet.name, rows: validateRows(rows) };
  });
}

function validateRows(rows) {
  while (rows.length && rows.at(-1).every(v => String(v ?? '').trim() === '')) rows.pop();
  if (!rows.length) throw new Error('Файл пуст. Нужна строка заголовков и хотя бы один товар.');
  if (rows.length > MAX_ROWS + 100) throw new Error(`Слишком много строк. Максимум: ${MAX_ROWS} товаров.`);
  if (rows.some(row => row.length > 200)) throw new Error('Максимум 200 колонок.');
  return rows;
}

export function downloadBlob(data, filename, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = filename; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCSV(rows, filename) {
  downloadBlob('\uFEFF' + Papa.unparse(rows, { delimiter: ';', escapeFormulae: true }), filename, 'text/csv;charset=utf-8');
}

export async function downloadXLSX(rows, filename) {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Сравнение');
  sheet.columns = Object.keys(rows[0] ?? {}).map(key => ({ header: key, key, width: key === 'Название' ? 45 : 23 }));
  sheet.addRows(rows);
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF24735C' } };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: rows.length + 1, column: sheet.columns.length } };
  downloadBlob(await workbook.xlsx.writeBuffer(), filename, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
