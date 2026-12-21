// Layout model: a binary tree of splits whose leaves are panes.
//
// dir 'row'    → a on the left, b on the right (vertical divider)
// dir 'column' → a on top,      b underneath   (horizontal divider)
// ratio is the share of the split given to a (0..1).
//
// Every function here is pure: it never mutates its input and returns a new
// tree. No DOM access, so the module runs under `node --test`.

export type Dir = 'row' | 'column';

export interface PaneNode {
	type: 'pane';
	id: string;
	url: string;
	/** Minutes between automatic reloads; 0 = off. */
	refresh: number;
}

export interface SplitNode {
	type: 'split';
	id: string;
	dir: Dir;
	ratio: number;
	a: LayoutNode;
	b: LayoutNode;
}

export type LayoutNode = PaneNode | SplitNode;

/** What a caller may change on a pane. */
export type PanePatch = Partial<Pick<PaneNode, 'url' | 'refresh'>>;

/** A rectangle in fractions (0..1) of the whole screen. */
export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface PaneRect extends Rect {
	id: string;
}

/** Where a pane goes on screen, and whether a maximised pane covers it. */
export interface PaneView extends PaneRect {
	hidden: boolean;
}

/** A divider line (w or h is 0) and the split rectangle it divides. */
export interface DividerRect extends Rect {
	id: string;
	dir: Dir;
	rect: Rect;
}

export const MIN_RATIO = 0.05;
export const MAX_RATIO = 0.95;
export const DIRS: readonly Dir[] = ['row', 'column'];

const isDir = (value: unknown): value is Dir => DIRS.includes(value as Dir);

export function newId(): string {
	return Math.random().toString(36).slice(2, 10);
}

export function createPane(url: unknown = '', refresh: unknown = 0): PaneNode {
	return { type: 'pane', id: newId(), url: normaliseUrl(url), refresh: normaliseRefresh(refresh) };
}

export function clampRatio(ratio: unknown): number {
	const r = Number(ratio);
	if (!Number.isFinite(r)) return 0.5;
	return Math.min(MAX_RATIO, Math.max(MIN_RATIO, r));
}

function normaliseRefresh(refresh: unknown): number {
	const n = Number(refresh);
	return Number.isFinite(n) && n > 0 ? n : 0;
}

// Turn what a user typed into a URL safe to put in an iframe.
// Only http(s) and same-origin paths are allowed: a javascript: or data: URL
// from an imported layout must never run inside the dashboard's own origin.
export function normaliseUrl(input: unknown): string {
	const text = String(input ?? '').trim();
	if (!text) return '';
	if (text.startsWith('/') && !text.startsWith('//')) return text;
	const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
	try {
		const url = new URL(withScheme);
		return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
	} catch {
		return '';
	}
}

// Return a new tree with fn applied to the node with the given id.
function replaceNode(node: LayoutNode, id: string, fn: (node: LayoutNode) => LayoutNode): LayoutNode {
	if (node.id === id) return fn(node);
	if (node.type === 'split') {
		const a = replaceNode(node.a, id, fn);
		const b = replaceNode(node.b, id, fn);
		return a === node.a && b === node.b ? node : { ...node, a, b };
	}
	return node;
}

export function findNode(node: LayoutNode, id: string): LayoutNode | null {
	if (node.id === id) return node;
	if (node.type === 'split') return findNode(node.a, id) ?? findNode(node.b, id);
	return null;
}

export function findPane(node: LayoutNode, id: string): PaneNode | null {
	const found = findNode(node, id);
	return found?.type === 'pane' ? found : null;
}

export function listPanes(node: LayoutNode): PaneNode[] {
	return node.type === 'pane' ? [node] : [...listPanes(node.a), ...listPanes(node.b)];
}

// Split a pane in two. The existing pane keeps its place (a) and a new empty
// pane appears beside or below it (b).
export function splitPane(root: LayoutNode, paneId: string, dir: Dir): { root: LayoutNode; paneId: string } {
	if (!isDir(dir)) throw new Error(`Unknown split direction: ${dir}`);
	if (!findPane(root, paneId)) throw new Error(`No pane ${paneId}`);
	const fresh = createPane();
	const next = replaceNode(root, paneId, (p): SplitNode => ({
		type: 'split', id: newId(), dir, ratio: 0.5, a: p, b: fresh,
	}));
	return { root: next, paneId: fresh.id };
}

// Remove a pane; its sibling takes over the parent split's space.
// Removing the only pane leaves a single empty pane.
export function removePane(root: LayoutNode, paneId: string): LayoutNode {
	if (root.type === 'pane') return root.id === paneId ? createPane() : root;
	const walk = (node: LayoutNode): LayoutNode => {
		if (node.type !== 'split') return node;
		if (node.a.id === paneId) return node.b;
		if (node.b.id === paneId) return node.a;
		const a = walk(node.a);
		const b = walk(node.b);
		return a === node.a && b === node.b ? node : { ...node, a, b };
	};
	return walk(root);
}

export function updatePane(root: LayoutNode, paneId: string, patch: PanePatch): LayoutNode {
	return replaceNode(root, paneId, (p) => {
		if (p.type !== 'pane') return p;
		return {
			type: 'pane',
			id: p.id,
			url: normaliseUrl(patch.url ?? p.url),
			refresh: normaliseRefresh(patch.refresh ?? p.refresh),
		};
	});
}

export function setRatio(root: LayoutNode, splitId: string, ratio: number): LayoutNode {
	return replaceNode(root, splitId, (s) => (s.type === 'split' ? { ...s, ratio: clampRatio(ratio) } : s));
}

export function swapSplit(root: LayoutNode, splitId: string): LayoutNode {
	return replaceNode(root, splitId, (s) => (s.type === 'split' ? { ...s, a: s.b, b: s.a } : s));
}

export function rotateSplit(root: LayoutNode, splitId: string): LayoutNode {
	return replaceNode(root, splitId, (s) =>
		s.type === 'split' ? { ...s, dir: s.dir === 'row' ? 'column' : 'row' } : s);
}

// The split that directly contains the node, or null for the root.
export function parentOf(root: LayoutNode, id: string): SplitNode | null {
	if (root.type !== 'split') return null;
	if (root.a.id === id || root.b.id === id) return root;
	return parentOf(root.a, id) ?? parentOf(root.b, id);
}

// Lay the tree out in a unit square. Rectangles are fractions (0..1) of the
// whole screen, so the caller can position everything absolutely and never
// has to move an iframe in the DOM (moving one reloads it).
export function computeRects(
	root: LayoutNode,
	rect: Rect = { x: 0, y: 0, w: 1, h: 1 },
): { panes: PaneRect[]; dividers: DividerRect[] } {
	const panes: PaneRect[] = [];
	const dividers: DividerRect[] = [];
	const walk = (node: LayoutNode, r: Rect): void => {
		if (node.type === 'pane') {
			panes.push({ id: node.id, ...r });
			return;
		}
		if (node.dir === 'row') {
			const wa = r.w * node.ratio;
			dividers.push({ id: node.id, dir: node.dir, rect: r, x: r.x + wa, y: r.y, w: 0, h: r.h });
			walk(node.a, { x: r.x, y: r.y, w: wa, h: r.h });
			walk(node.b, { x: r.x + wa, y: r.y, w: r.w - wa, h: r.h });
		} else {
			const ha = r.h * node.ratio;
			dividers.push({ id: node.id, dir: node.dir, rect: r, x: r.x, y: r.y + ha, w: r.w, h: 0 });
			walk(node.a, { x: r.x, y: r.y, w: r.w, h: ha });
			walk(node.b, { x: r.x, y: r.y + ha, w: r.w, h: r.h - ha });
		}
	};
	walk(root, rect);
	return { panes, dividers };
}

// Give one pane the whole screen and mark the others hidden. Hidden panes keep
// their own rectangle, so the sites in them do not even see a resize. With no
// maximised pane, or an id that is not in the list, nothing changes.
export function maximiseRects(panes: PaneRect[], maximisedId: string | null): PaneView[] {
	const active = panes.some((p) => p.id === maximisedId);
	return panes.map((p) => {
		if (active && p.id === maximisedId) return { id: p.id, x: 0, y: 0, w: 1, h: 1, hidden: false };
		return { ...p, hidden: active };
	});
}

// Validate untrusted data (localStorage, an imported file, layout.json) and
// rebuild it as a clean tree with fresh ids. Throws on a malformed layout.
export function parseLayout(data: unknown, depth = 0): LayoutNode {
	if (depth > 32) throw new Error('Layout is nested too deeply');
	if (!data || typeof data !== 'object') throw new Error('Layout node must be an object');
	const node = data as Record<string, unknown>;
	if (node.type === 'pane') return createPane(node.url, node.refresh);
	if (node.type === 'split') {
		if (!isDir(node.dir)) throw new Error(`Unknown split direction: ${String(node.dir)}`);
		return {
			type: 'split',
			id: newId(),
			dir: node.dir,
			ratio: clampRatio(node.ratio ?? 0.5),
			a: parseLayout(node.a, depth + 1),
			b: parseLayout(node.b, depth + 1),
		};
	}
	throw new Error(`Unknown layout node type: ${String(node.type)}`);
}
