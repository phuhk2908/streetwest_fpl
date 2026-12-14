import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildSearchGrams, normalizeSearchText, searchGram } from '../catalog-search.mjs';

test('indexes partial Vietnamese product names, including accentless and short queries', () => {
  const keys = buildSearchGrams('  Áo   Khoác  Đẹp  ');
  assert.equal(normalizeSearchText('  Áo   Khoác  Đẹp  '), 'ao khoac dep');
  for (const query of ['o', 'áo', 'OÁC', 'khoác đẹp']) {
    assert.ok(keys.includes(searchGram(normalizeSearchText(query))));
  }
  assert.equal(new Set(keys).size, keys.length);
  assert.ok(keys.every(key => Array.from(key).length <= 3));
});
