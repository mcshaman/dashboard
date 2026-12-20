import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { toPortable } from '../public/js/store.js';
import { parseLayout } from '../public/js/layout.js';

test('toPortable drops ids and round-trips through parseLayout', () => {
  const example = JSON.parse(readFileSync(new URL('../layout.example.json', import.meta.url), 'utf8'));
  const tree = parseLayout(example);
  const portable = toPortable(tree);
  assert.equal(JSON.stringify(portable).includes('"id"'), false);
  assert.deepEqual(toPortable(parseLayout(portable)), portable);
  assert.equal(portable.a.url, 'https://expenses.example.com/overview');
  assert.equal(portable.a.refresh, 15);
});
