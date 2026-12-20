import * as L from './layout.js';
import { Pane } from './pane.js';
import * as store from './store.js';
import { icons } from './icons.js';

const stage = document.getElementById('stage');
const toggle = document.getElementById('toggle');

const panes = new Map();     // pane id  -> Pane
const dividers = new Map();  // split id -> divider element
let root;

const paneHandlers = {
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
    }
  },
};

function setRoot(next, { persist = true } = {}) {
  root = next;
  if (persist) store.save(root);
  render();
}

// Reconcile the DOM with the tree. Elements are keyed by id and only ever
// repositioned, so splitting, closing or resizing never reloads an iframe.
function render() {
  const layout = L.computeRects(root);

  const livePanes = new Set();
  for (const rect of layout.panes) {
    livePanes.add(rect.id);
    const model = L.findNode(root, rect.id);
    let pane = panes.get(rect.id);
    if (pane) {
      pane.update(model);
    } else {
      pane = new Pane(model, paneHandlers);
      panes.set(rect.id, pane);
      stage.append(pane.el);
    }
    pane.setRect(rect);
    pane.setHasParent(root.type === 'split');
  }
  for (const [id, pane] of panes) {
    if (!livePanes.has(id)) { pane.destroy(); panes.delete(id); }
  }

  const liveDividers = new Set();
  for (const info of layout.dividers) {
    liveDividers.add(info.id);
    let el = dividers.get(info.id);
    if (!el) {
      el = createDivider();
      dividers.set(info.id, el);
      stage.append(el);
    }
    placeDivider(el, info);
  }
  for (const [id, el] of dividers) {
    if (!liveDividers.has(id)) { el.remove(); dividers.delete(id); }
  }
}

function createDivider() {
  const el = document.createElement('div');
  el.addEventListener('pointerdown', (e) => startDrag(e, el));
  el.addEventListener('dblclick', () => setRoot(L.setRatio(root, el.info.id, 0.5)));
  return el;
}

function placeDivider(el, info) {
  el.info = info;
  el.classList.add('divider');
  el.classList.toggle('row', info.dir === 'row');
  el.classList.toggle('column', info.dir === 'column');
  el.title = 'Drag to resize, double-click to even out';
  const s = el.style;
  s.left = `${info.x * 100}%`;
  s.top = `${info.y * 100}%`;
  s.width = info.dir === 'row' ? '' : `${info.w * 100}%`;
  s.height = info.dir === 'column' ? '' : `${info.h * 100}%`;
}

function startDrag(e, el) {
  if (e.button !== 0) return;
  e.preventDefault();
  el.setPointerCapture(e.pointerId);
  el.classList.add('active');
  document.body.classList.add('dragging');
  const bounds = stage.getBoundingClientRect();

  const move = (ev) => {
    const { id, dir, rect } = el.info;
    const ratio = dir === 'row'
      ? ((ev.clientX - bounds.left) / bounds.width - rect.x) / rect.w
      : ((ev.clientY - bounds.top) / bounds.height - rect.y) / rect.h;
    setRoot(L.setRatio(root, id, ratio), { persist: false });
  };
  const end = () => {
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
function setEditing(on) {
  document.body.classList.toggle('editing', on);
  toggle.innerHTML = on ? icons.done : icons.edit;
  toggle.title = on ? 'Done editing' : 'Edit layout';
  toggle.setAttribute('aria-pressed', String(on));
}

toggle.addEventListener('click', () => setEditing(!document.body.classList.contains('editing')));

document.getElementById('export').addEventListener('click', () => store.exportFile(root));

document.getElementById('import').addEventListener('click', async () => {
  try {
    setRoot(await store.importFile());
  } catch (err) {
    alert(`That file is not a dashboard layout.\n\n${err.message}`);
  }
});

document.getElementById('reset').addEventListener('click', async () => {
  if (!confirm('Replace this layout with the default one?')) return;
  store.clear();
  setRoot(await store.loadDefault(), { persist: false });
});

let idleTimer;
function wake() {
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
