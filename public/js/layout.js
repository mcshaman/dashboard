// Layout model: a binary tree of splits whose leaves are panes.
//
//   pane:  { type: 'pane',  id, url, refresh }      refresh = minutes, 0 = off
//   split: { type: 'split', id, dir, ratio, a, b }
//
// dir 'row'    → a on the left, b on the right (vertical divider)
// dir 'column' → a on top,      b underneath   (horizontal divider)
// ratio is the share of the split given to a (0..1).
//
// Every function here is pure: it never mutates its input and returns a new
// tree. No DOM access, so the module runs under `node --test`.

export const MIN_RATIO = 0.05;
export const MAX_RATIO = 0.95;
export const DIRS = ['row', 'column'];

export function newId() {
  return Math.random().toString(36).slice(2, 10);
}

export function createPane(url = '', refresh = 0) {
  return { type: 'pane', id: newId(), url: normaliseUrl(url), refresh: normaliseRefresh(refresh) };
}

export function clampRatio(ratio) {
  const r = Number(ratio);
  if (!Number.isFinite(r)) return 0.5;
  return Math.min(MAX_RATIO, Math.max(MIN_RATIO, r));
}

function normaliseRefresh(refresh) {
  const n = Number(refresh);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// Turn what a user typed into a URL safe to put in an iframe.
// Only http(s) and same-origin paths are allowed: a javascript: or data: URL
// from an imported layout must never run inside the dashboard's own origin.
export function normaliseUrl(input) {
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
// fn returns the replacement node.
function replaceNode(node, id, fn) {
  if (node.id === id) return fn(node);
  if (node.type === 'split') {
    const a = replaceNode(node.a, id, fn);
    const b = replaceNode(node.b, id, fn);
    return a === node.a && b === node.b ? node : { ...node, a, b };
  }
  return node;
}

export function findNode(node, id) {
  if (node.id === id) return node;
  if (node.type === 'split') return findNode(node.a, id) ?? findNode(node.b, id);
  return null;
}

export function listPanes(node) {
  return node.type === 'pane' ? [node] : [...listPanes(node.a), ...listPanes(node.b)];
}

// Split a pane in two. The existing pane keeps its place (a) and a new empty
// pane appears beside or below it (b).
export function splitPane(root, paneId, dir) {
  if (!DIRS.includes(dir)) throw new Error(`Unknown split direction: ${dir}`);
  const pane = findNode(root, paneId);
  if (!pane || pane.type !== 'pane') throw new Error(`No pane ${paneId}`);
  const fresh = createPane();
  const next = replaceNode(root, paneId, (p) => ({
    type: 'split', id: newId(), dir, ratio: 0.5, a: p, b: fresh,
  }));
  return { root: next, paneId: fresh.id };
}

// Remove a pane; its sibling takes over the parent split's space.
// Removing the only pane leaves a single empty pane.
export function removePane(root, paneId) {
  if (root.type === 'pane') return root.id === paneId ? createPane() : root;
  const walk = (node) => {
    if (node.type !== 'split') return node;
    if (node.a.id === paneId) return node.b;
    if (node.b.id === paneId) return node.a;
    const a = walk(node.a);
    const b = walk(node.b);
    return a === node.a && b === node.b ? node : { ...node, a, b };
  };
  return walk(root);
}

export function updatePane(root, paneId, patch) {
  return replaceNode(root, paneId, (p) => {
    if (p.type !== 'pane') return p;
    const next = { ...p, ...patch, type: 'pane', id: p.id };
    next.url = normaliseUrl(next.url);
    next.refresh = normaliseRefresh(next.refresh);
    return next;
  });
}

export function setRatio(root, splitId, ratio) {
  return replaceNode(root, splitId, (s) => (s.type === 'split' ? { ...s, ratio: clampRatio(ratio) } : s));
}

export function swapSplit(root, splitId) {
  return replaceNode(root, splitId, (s) => (s.type === 'split' ? { ...s, a: s.b, b: s.a } : s));
}

export function rotateSplit(root, splitId) {
  return replaceNode(root, splitId, (s) =>
    s.type === 'split' ? { ...s, dir: s.dir === 'row' ? 'column' : 'row' } : s);
}

// The split that directly contains the node, or null for the root.
export function parentOf(root, id) {
  if (root.type !== 'split') return null;
  if (root.a.id === id || root.b.id === id) return root;
  return parentOf(root.a, id) ?? parentOf(root.b, id);
}

// Lay the tree out in a unit square. Rectangles are fractions (0..1) of the
// whole screen, so the caller can position everything absolutely and never
// has to move an iframe in the DOM (moving one reloads it).
export function computeRects(root, rect = { x: 0, y: 0, w: 1, h: 1 }) {
  const panes = [];
  const dividers = [];
  const walk = (node, r) => {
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

// Validate untrusted data (localStorage, an imported file, layout.json) and
// rebuild it as a clean tree with fresh ids. Throws on a malformed layout.
export function parseLayout(data, depth = 0) {
  if (depth > 32) throw new Error('Layout is nested too deeply');
  if (!data || typeof data !== 'object') throw new Error('Layout node must be an object');
  if (data.type === 'pane') return createPane(data.url, data.refresh);
  if (data.type === 'split') {
    if (!DIRS.includes(data.dir)) throw new Error(`Unknown split direction: ${data.dir}`);
    return {
      type: 'split',
      id: newId(),
      dir: data.dir,
      ratio: clampRatio(data.ratio ?? 0.5),
      a: parseLayout(data.a, depth + 1),
      b: parseLayout(data.b, depth + 1),
    };
  }
  throw new Error(`Unknown layout node type: ${data.type}`);
}
