import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../public/css/app.css', import.meta.url), 'utf8');

// Top-level rules as [selector, declarations]. app.css has no @media or
// nesting, so a flat scan is enough; extend this if that changes.
function rules(source: string): Array<[string, string]> {
	const stripped = source.replace(/\/\*[\s\S]*?\*\//g, '');
	return [...stripped.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1]?.trim() ?? '', m[2] ?? '']);
}

test('app.css braces are balanced', () => {
	assert.equal(css.split('{').length, css.split('}').length);
});

test('app.css has no repeated rules', () => {
	// The same selector written twice is how the corner toggle once lost its
	// styles without anyone noticing.
	const seen = new Map<string, number>();
	for (const [selector] of rules(css)) {
		const key = selector.split(',').map((part) => part.trim()).join(', ');
		seen.set(key, (seen.get(key) ?? 0) + 1);
	}
	const repeated = [...seen].filter(([, n]) => n > 1).map(([selector]) => selector);
	assert.deepEqual(repeated, []);
});

test('edit mode makes the corner toggle stand out', () => {
	const editing = rules(css).find(([s]) => s === 'body.editing #controls #toggle');
	assert.ok(editing, 'missing the edit-mode toggle rule');
	assert.match(editing[1], /background:\s*var\(--accent\)/);
	assert.match(editing[1], /opacity:\s*1/);
});
