import * as L from './layout.ts';
import type { DividerRect, LayoutNode } from './layout.ts';
import { Pane, type PaneHandlers } from './pane.ts';
import * as store from './store.ts';
import { icons } from './icons.ts';

interface Divider {
	el: HTMLDivElement;
	info: DividerRect;
}

function byId<T extends HTMLElement>(id: string): T {
	const el = document.getElementById(id);
	if (!el) throw new Error(`Missing #${id} in index.html`);
	return el as T;
}

const stage = byId<HTMLElement>('stage');
const toggle = byId<HTMLButtonElement>('toggle');

const panes = new Map<string, Pane>(); // pane id  -> Pane
const dividers = new Map<string, Divider>(); // split id -> divider
let root: LayoutNode = L.createPane();
let maximisedId: string | null = null; // view state only: never saved or exported

const paneHandlers: PaneHandlers = {
	onChange(id, patch) {
		setRoot(L.updatePane(root, id, patch));
	},
	onAction(action, id) {
		const parent = L.parentOf(root, id);
		switch (action) {
			case 'split-row':
			case 'split-column': {
				const { root: next, paneId } = L.splitPane(root, id, action === 'split-row' ? 'row' : 'column');
				setRoot(next);
				panes.get(paneId)?.focusInput();
				break;
			}
			case 'close':
				setRoot(L.removePane(root, id));
				break;
			case 'swap':
				if (parent) setRoot(L.swapSplit(root, parent.id));
				break;
			case 'rotate':
				if (parent) setRoot(L.rotateSplit(root, parent.id));
				break;
			case 'maximise':
				setMaximised(maximisedId === id ? null : id);
				break;
		}
	},
};

function setRoot(next: LayoutNode, { persist = true } = {}): void {
	root = next;
	if (persist) store.save(root);
	render();
}

function setMaximised(id: string | null): void {
	maximisedId = id;
	render();
}

// Reconcile the DOM with the tree. Elements are keyed by id and only ever
// repositioned, so splitting, closing or resizing never reloads an iframe.
function render(): void {
	const layout = L.computeRects(root);

	const livePanes = new Set<string>();
	for (const rect of L.maximiseRects(layout.panes, maximisedId)) {
		const model = L.findPane(root, rect.id);
		if (!model) continue;
		livePanes.add(rect.id);
		let pane = panes.get(rect.id);
		if (pane) {
			pane.update(model);
		} else {
			pane = new Pane(model, paneHandlers);
			panes.set(rect.id, pane);
			stage.append(pane.el);
		}
		pane.setRect(rect);
		pane.setHidden(rect.hidden);
		pane.setMaximised(rect.id === maximisedId);
		pane.setHasParent(root.type === 'split');
	}
	for (const [id, pane] of panes) {
		if (!livePanes.has(id)) {
			pane.destroy();
			panes.delete(id);
		}
	}

	const liveDividers = new Set<string>();
	for (const info of layout.dividers) {
		liveDividers.add(info.id);
		let divider = dividers.get(info.id);
		if (!divider) {
			divider = createDivider(info);
			dividers.set(info.id, divider);
			stage.append(divider.el);
		}
		placeDivider(divider, info);
	}
	for (const [id, divider] of dividers) {
		if (!liveDividers.has(id)) {
			divider.el.remove();
			dividers.delete(id);
		}
	}
}

function createDivider(info: DividerRect): Divider {
	const divider: Divider = { el: document.createElement('div'), info };
	divider.el.classList.add('divider');
	divider.el.title = 'Drag to resize, double-click to even out';
	divider.el.addEventListener('pointerdown', (e) => startDrag(e, divider));
	divider.el.addEventListener('dblclick', () => setRoot(L.setRatio(root, divider.info.id, 0.5)));
	return divider;
}

function placeDivider(divider: Divider, info: DividerRect): void {
	divider.info = info;
	const { el } = divider;
	el.classList.toggle('row', info.dir === 'row');
	el.classList.toggle('column', info.dir === 'column');
	const s = el.style;
	s.left = `${info.x * 100}%`;
	s.top = `${info.y * 100}%`;
	s.width = info.dir === 'row' ? '' : `${info.w * 100}%`;
	s.height = info.dir === 'column' ? '' : `${info.h * 100}%`;
}

function startDrag(e: PointerEvent, divider: Divider): void {
	if (e.button !== 0) return;
	e.preventDefault();
	const { el } = divider;
	el.setPointerCapture(e.pointerId);
	el.classList.add('active');
	document.body.classList.add('dragging');
	const bounds = stage.getBoundingClientRect();

	const move = (ev: PointerEvent): void => {
		const { id, dir, rect } = divider.info;
		const ratio = dir === 'row'
			? ((ev.clientX - bounds.left) / bounds.width - rect.x) / rect.w
			: ((ev.clientY - bounds.top) / bounds.height - rect.y) / rect.h;
		setRoot(L.setRatio(root, id, ratio), { persist: false });
	};
	const end = (): void => {
		el.removeEventListener('pointermove', move);
		el.removeEventListener('pointerup', end);
		el.removeEventListener('pointercancel', end);
		el.classList.remove('active');
		document.body.classList.remove('dragging');
		store.save(root);
	};
	el.addEventListener('pointermove', move);
	el.addEventListener('pointerup', end);
	el.addEventListener('pointercancel', end);
}

// Edit mode shows the pane toolbars and dividers; view mode shows only the
// pages and a faint toggle button that fades out when the screen is idle.
function setEditing(on: boolean): void {
	// Editing needs every pane and divider in its real place.
	if (on && maximisedId) setMaximised(null);
	document.body.classList.toggle('editing', on);
	toggle.innerHTML = on ? icons.done : icons.edit;
	toggle.title = on ? 'Done editing' : 'Edit layout';
	toggle.setAttribute('aria-pressed', String(on));
}

toggle.addEventListener('click', () => setEditing(!document.body.classList.contains('editing')));

// Key presses inside a framed site never reach this page, so Esc only works
// while the dashboard itself has focus (as it does after tapping maximise).
document.addEventListener('keydown', (e) => {
	if (e.key !== 'Escape' || !maximisedId) return;
	setMaximised(null);
	// The key press turns on the button's focus ring, which would stop it fading.
	if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
});

byId('export').addEventListener('click', () => store.exportFile(root));

byId('import').addEventListener('click', async () => {
	try {
		setRoot(await store.importFile());
	} catch (err) {
		alert(`That file is not a dashboard layout.\n\n${err instanceof Error ? err.message : String(err)}`);
	}
});

byId('reset').addEventListener('click', async () => {
	if (!confirm('Replace this layout with the default one?')) return;
	store.clear();
	setRoot(await store.loadDefault(), { persist: false });
});

let idleTimer: ReturnType<typeof setTimeout> | undefined;
function wake(): void {
	document.body.classList.remove('idle');
	clearTimeout(idleTimer);
	idleTimer = setTimeout(() => document.body.classList.add('idle'), 3000);
}
document.addEventListener('pointermove', wake);
document.addEventListener('pointerdown', wake);

root = await store.load();
render();
setEditing(L.listPanes(root).every((p) => !p.url));
wake();
