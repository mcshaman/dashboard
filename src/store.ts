import { parseLayout, createPane, type Dir, type LayoutNode } from './layout.ts';

// The layout lives in this browser's localStorage. When there is none, the
// optional layout.json next to index.html is the default (mount one into the
// container to pre-configure a screen), and failing that a single empty pane.
const KEY = 'dashboard.layout.v1';

/** A layout as written to a file: no ids, which are regenerated on load. */
export type PortableNode =
	| { type: 'pane'; url: string; refresh: number }
	| { type: 'split'; dir: Dir; ratio: number; a: PortableNode; b: PortableNode };

export function save(root: LayoutNode): void {
	try {
		localStorage.setItem(KEY, JSON.stringify(root));
	} catch (err) {
		console.warn('Could not save layout', err);
	}
}

export async function load(): Promise<LayoutNode> {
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

export async function loadDefault(): Promise<LayoutNode> {
	try {
		const res = await fetch('layout.json', { cache: 'no-store' });
		if (res.ok) return parseLayout(await res.json());
	} catch (err) {
		console.warn('Ignoring unreadable layout.json', err);
	}
	return createPane();
}

export function clear(): void {
	localStorage.removeItem(KEY);
}

export function toPortable(node: LayoutNode): PortableNode {
	return node.type === 'pane'
		? { type: 'pane', url: node.url, refresh: node.refresh }
		: {
			type: 'split',
			dir: node.dir,
			ratio: Math.round(node.ratio * 1000) / 1000,
			a: toPortable(node.a),
			b: toPortable(node.b),
		};
}

export function exportFile(root: LayoutNode): void {
	const json = `${JSON.stringify(toPortable(root), null, '\t')}\n`;
	const link = document.createElement('a');
	link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
	link.download = 'layout.json';
	link.click();
	setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// Resolves with the parsed layout, or rejects if the file is not a layout.
export function importFile(): Promise<LayoutNode> {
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
