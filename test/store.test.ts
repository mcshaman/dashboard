import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { toPortable } from '../src/store.ts';
import { parseLayout } from '../src/layout.ts';

test('toPortable drops ids and round-trips through parseLayout', () => {
	const example: unknown = JSON.parse(readFileSync(new URL('../layout.example.json', import.meta.url), 'utf8'));
	const portable = toPortable(parseLayout(example));
	assert.equal(JSON.stringify(portable).includes('"id"'), false);
	assert.deepEqual(toPortable(parseLayout(portable)), portable);
	assert.ok(portable.type === 'split' && portable.a.type === 'pane');
	assert.equal(portable.a.url, 'https://expenses.example.com/overview');
	assert.equal(portable.a.refresh, 15);
});
