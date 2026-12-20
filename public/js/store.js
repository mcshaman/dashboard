import { parseLayout, createPane } from './layout.js';

// The layout lives in this browser's localStorage.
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
  return createPane();
}
