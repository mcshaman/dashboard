import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	createPane, splitPane, removePane, updatePane, setRatio, swapSplit, rotateSplit,
	computeRects, maximiseRects, parseLayout, normaliseUrl, listPanes, findNode, findPane, parentOf, clampRatio,
} from '../src/layout.ts';
import type { Dir, LayoutNode, PaneNode, PanePatch, SplitNode } from '../src/layout.ts';

// Narrow a node, failing the test if it has the wrong type.
function asSplit(node: LayoutNode | null | undefined): SplitNode {
	assert.ok(node?.type === 'split', 'expected a split');
	return node;
}

function asPane(node: LayoutNode | null | undefined): PaneNode {
	assert.ok(node?.type === 'pane', 'expected a pane');
	return node;
}

test('normaliseUrl adds https and rejects unsafe schemes', () => {
	assert.equal(normaliseUrl('example.com'), 'https://example.com/');
	assert.equal(normaliseUrl(' http://grafana.local:3000/d/x '), 'http://grafana.local:3000/d/x');
	assert.equal(normaliseUrl('/local/page'), '/local/page');
	assert.equal(normaliseUrl(''), '');
	assert.equal(normaliseUrl('javascript:alert(1)'), '');
	assert.equal(normaliseUrl('data:text/html,hi'), '');
	assert.equal(normaliseUrl('//evil.example'), 'https://evil.example/');
});

test('splitPane keeps the original pane first and adds an empty one', () => {
	const root = createPane('a.example');
	const { root: result, paneId } = splitPane(root, root.id, 'row');
	const next = asSplit(result);
	assert.equal(next.dir, 'row');
	assert.equal(next.ratio, 0.5);
	assert.equal(next.a, root);
	assert.equal(next.b.id, paneId);
	assert.equal(asPane(next.b).url, '');
	assert.equal(root.type, 'pane', 'input is not mutated');
});

test('splitPane rejects bad input', () => {
	const root = createPane();
	assert.throws(() => splitPane(root, root.id, 'diagonal' as Dir));
	assert.throws(() => splitPane(root, 'missing', 'row'));
});

test('removePane promotes the sibling', () => {
	const p = createPane('a.example');
	const { root: s1, paneId: q } = splitPane(p, p.id, 'row');
	const { root: s2, paneId: r } = splitPane(s1, q, 'column');
	const after = removePane(s2, r);
	assert.deepEqual(listPanes(after).map((n) => n.id), [p.id, q]);
	assert.equal(asSplit(after).b.id, q, 'q replaced the nested split');
	const single = removePane(after, q);
	assert.equal(single, p);
});

test('removing the last pane leaves an empty pane', () => {
	const p = createPane('a.example');
	const after = asPane(removePane(p, p.id));
	assert.equal(after.url, '');
	assert.notEqual(after.id, p.id);
});

test('updatePane normalises url and refresh, and ignores id and type', () => {
	const p = createPane();
	const hostile = { url: 'example.com', refresh: '5', id: 'hijack', type: 'split' } as unknown as PanePatch;
	const next = asPane(updatePane(p, p.id, hostile));
	assert.equal(next.url, 'https://example.com/');
	assert.equal(next.refresh, 5);
	assert.equal(next.id, p.id);
	assert.equal(asPane(updatePane(next, p.id, { url: '' })).url, '');
});

test('setRatio clamps, swap and rotate', () => {
	const p = createPane('a.example');
	const root = asSplit(splitPane(p, p.id, 'row').root);
	assert.equal(asSplit(setRatio(root, root.id, 2)).ratio, 0.95);
	assert.equal(asSplit(setRatio(root, root.id, -1)).ratio, 0.05);
	assert.equal(asSplit(setRatio(root, root.id, 0.3)).ratio, 0.3);
	assert.equal(clampRatio('nope'), 0.5);
	const swapped = asSplit(swapSplit(root, root.id));
	assert.equal(swapped.a, root.b);
	assert.equal(swapped.b, root.a);
	assert.equal(asSplit(rotateSplit(root, root.id)).dir, 'column');
});

test('computeRects tiles the unit square', () => {
	const p = createPane();
	const { root: s1, paneId: q } = splitPane(p, p.id, 'row');
	const r1 = setRatio(s1, s1.id, 0.25);
	const { root: s2 } = splitPane(r1, q, 'column');
	const { panes, dividers } = computeRects(s2);
	assert.equal(panes.length, 3);
	assert.deepEqual(panes[0], { id: p.id, x: 0, y: 0, w: 0.25, h: 1 });
	assert.deepEqual(panes[1], { id: q, x: 0.25, y: 0, w: 0.75, h: 0.5 });
	assert.equal(panes[2]?.y, 0.5);
	const area = panes.reduce((sum, r) => sum + r.w * r.h, 0);
	assert.ok(Math.abs(area - 1) < 1e-9);
	assert.equal(dividers.length, 2);
	assert.equal(dividers[0]?.x, 0.25);
	assert.equal(dividers[1]?.y, 0.5);
});

test('maximiseRects fills the screen with one pane and hides the others in place', () => {
	const p = createPane();
	const { root, paneId: q } = splitPane(p, p.id, 'row');
	const { panes } = computeRects(root);
	assert.deepEqual(maximiseRects(panes, q), [
		{ id: p.id, x: 0, y: 0, w: 0.5, h: 1, hidden: true },
		{ id: q, x: 0, y: 0, w: 1, h: 1, hidden: false },
	]);
	const normal = panes.map((r) => ({ ...r, hidden: false }));
	assert.deepEqual(maximiseRects(panes, null), normal);
	assert.deepEqual(maximiseRects(panes, 'nope'), normal, 'an unknown pane hides nothing');
});

test('parentOf, findNode and findPane', () => {
	const p = createPane();
	const { root, paneId } = splitPane(p, p.id, 'row');
	assert.equal(parentOf(root, paneId), root);
	assert.equal(parentOf(root, root.id), null);
	assert.equal(findNode(root, paneId)?.type, 'pane');
	assert.equal(findNode(root, 'nope'), null);
	assert.equal(findPane(root, root.id), null, 'a split is not a pane');
});

test('parseLayout validates and rebuilds untrusted data', () => {
	const tree = asSplit(parseLayout({
		type: 'split', dir: 'column', ratio: 7,
		a: { type: 'pane', url: 'grafana.local' },
		b: { type: 'pane', url: 'javascript:alert(1)', refresh: 5 },
	}));
	assert.equal(tree.ratio, 0.95);
	assert.equal(asPane(tree.a).url, 'https://grafana.local/');
	assert.equal(asPane(tree.b).url, '');
	assert.equal(asPane(tree.b).refresh, 5);
	assert.ok(tree.a.id && tree.b.id && tree.id);
	assert.throws(() => parseLayout(null));
	assert.throws(() => parseLayout({ type: 'split', dir: 'row', a: { type: 'pane' } }));
	assert.throws(() => parseLayout({ type: 'iframe' }));
});
