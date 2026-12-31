import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { readPriceFile } from '../src/files.js';

test('CSV import preserves quoted delimiters, newlines and leading zeros', async () => {
  const file = new File(['Артикул;Название;Цена\r\n001;"Товар; большой";"1 234,50"\r\n002;"Две\nстроки";0\r\n'], 'prices.csv');
  const sheets = await readPriceFile(file);
  assert.equal(sheets[0].rows.length, 3);
  assert.deepEqual(sheets[0].rows[1], ['001', 'Товар; большой', '1 234,50']);
  assert.equal(sheets[0].rows[2][1], 'Две\nстроки');
});

test('XLSX import reads sheets, cached formulas, text SKU and zero number formats', async () => {
  const workbook = new ExcelJS.Workbook();
  const first = workbook.addWorksheet('Прайс');
  first.addRows([['Артикул','Название','Цена'],['001','Товар',10],[2,'Другой',{ formula: '5+5', result: 10 }]]);
  first.getCell('A3').numFmt = '0000';
  const second = workbook.addWorksheet('Другой лист');
  second.addRows([['Код','Цена'],['q',42]]);
  const file = new File([await workbook.xlsx.writeBuffer()], 'prices.xlsx');
  const sheets = await readPriceFile(file);
  assert.deepEqual(sheets.map(s => s.name), ['Прайс','Другой лист']);
  assert.equal(sheets[0].rows[1][0], '001');
  assert.equal(sheets[0].rows[2][0], '0002');
  assert.equal(sheets[0].rows[2][2], 10);
  assert.equal(sheets[1].rows[1][1], 42);
});

test('unsupported formats and empty CSV have actionable errors', async () => {
  await assert.rejects(readPriceFile(new File(['x'], 'price.xls')), /\.xlsx и \.csv/);
  await assert.rejects(readPriceFile(new File([''], 'price.csv')), /Файл пуст/);
});
