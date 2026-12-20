import { parseLayout, createPane } from './layout.js';

// The layout lives in this browser's localStorage. When there is none, the
// optional layout.json next to index.html is the default (mount one into the
// container to pre-configure a screen), and failing that a single empty pane.
const KEY = 'dashboard.layout.v1';

export function save(root) {
  try {
    localStorage.setItem(KEY, JSON.stringify(root));
  } catch (err) {
    console.warn('Could not save layout', err);
  }
}

export async function load() {
  const saved = localStorage.getItem(KEY);
  if (saved) {
    try {
      return parseLayout(JSON.parse(saved));
    } catch (err) {
      console.warn('Ignoring unreadable saved layout', err);
    }
  }
  return loadDefault();
}

export async function loadDefault() {
  try {
    const res = await fetch('layout.json', { cache: 'no-store' });
    if (res.ok) return parseLayout(await res.json());
  } catch (err) {
    console.warn('Ignoring unreadable layout.json', err);
  }
  return createPane();
}

export function clear() {
  localStorage.removeItem(KEY);
}

// Only what a layout file needs: no ids, which are regenerated on load.
export function toPortable(node) {
  return node.type === 'pane'
    ? { type: 'pane', url: node.url, refresh: node.refresh }
    : { type: 'split', dir: node.dir, ratio: Math.round(node.ratio * 1000) / 1000, a: toPortable(node.a), b: toPortable(node.b) };
}

export function exportFile(root) {
  const blob = new Blob([`${JSON.stringify(toPortable(root), null, 2)}\n`], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'layout.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// Resolves with the parsed layout, or rejects if the file is not a layout.
export function importFile() {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        resolve(parseLayout(JSON.parse(await file.text())));
      } catch (err) {
        reject(err);
      }
    });
    input.click();
  });
}
