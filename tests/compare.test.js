import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePrice, comparePrices, exportRows } from '../src/compare.js';
const mapping = { key: '0', name: '1', price: '2' };

test('Russian prices and explicit mixed grouping are parsed, invalid values never become zero', () => {
  assert.equal(parsePrice('1 234,50 ₽'), 1234.5);
  assert.equal(parsePrice('1\u202f234,50 руб.'), 1234.5);
  assert.equal(parsePrice('1,234.50'), 1234.5);
  assert.equal(parsePrice('1.234,50'), 1234.5);
  assert.equal(parsePrice('0'), 0);
  assert.equal(parsePrice(123.456), 123.46);
  for (const invalid of ['', null, undefined, ' ', '-10', '1e3', 'abc', '1,234', '1,2,3', '12,34.00', 'Infinity', NaN, -1, 1e13]) assert.equal(parsePrice(invalid), null, String(invalid));
});

test('all statuses, percentage and total include only comparable goods', () => {
  const result = comparePrices([['a','A',100],['b','B',50],['c','C',10],['d','D',5]], [['a','A',120],['b','B',40],['c','C',10],['e','E',1000]], mapping, mapping);
  assert.deepEqual(result.results.map(r => r.status), ['up','down','same','removed','new']);
  assert.equal(result.results[0].percent, 20);
  assert.equal(result.metrics.delta, 10);
  assert.equal(result.metrics.comparable, 3);
  assert.equal(result.metrics.total, 5);
});

test('duplicates in either file exclude that key from both sides, not falsely removed or new', () => {
  const result = comparePrices([['a','A',10],['A','duplicate',20],['b','B',4]], [['a','A',30],['b','B',5]], mapping, mapping);
  assert.deepEqual(result.results.map(r => r.sku), ['b']);
  assert.equal(result.blocked, 1);
  assert.equal(result.issues.length, 1);
});

test('empty price excludes matched row; missing key is an explicit issue', () => {
  const result = comparePrices([['a','A',10],['','Blank',10]], [['a','A','']], mapping, mapping);
  assert.equal(result.results.length, 0);
  assert.equal(result.issues.length, 2);
  assert.equal(result.blocked, 1);
});

test('zero base has no percentage; leading zeros in keys are preserved', () => {
  const result = comparePrices([['001','A',0]], [['001','A',10],['1','B',2]], mapping, mapping);
  assert.equal(result.results[0].percent, null);
  assert.equal(result.results[0].delta, 10);
  assert.equal(result.results[1].status, 'new');
  assert.equal(exportRows(result.results)[0]['Изменение, %'], '');
});

test('case-sensitive option, whitespace and source row numbers', () => {
  const result = comparePrices([[' A ','One',10],['','',2]], [['a','Two',11]], mapping, mapping, { ignoreCase: false, oldHeaderRow: 4 });
  assert.deepEqual(result.results.map(r => r.status), ['removed','new']);
  assert.equal(result.issues[0].row, 6);
});

test('decimal arithmetic is rounded to cents and unchanged is based on price, not name', () => {
  const result = comparePrices([['a','Old',0.1],['b','Old',1]], [['a','New',0.3],['b','New',1]], mapping, mapping);
  assert.equal(result.results[0].delta, 0.2);
  assert.equal(result.results[1].status, 'same');
});
