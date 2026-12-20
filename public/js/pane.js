import { icons } from './icons.js';

// One pane on screen: an iframe plus a toolbar that only shows in edit mode.
// The pane never moves in the DOM (that would reload the iframe); the app
// just repositions it with setRect().
export class Pane {
  constructor(model, handlers) {
    this.id = model.id;
    this.handlers = handlers;
    this.url = null;

    this.el = document.createElement('section');
    this.el.className = 'pane';

    this.bar = document.createElement('div');
    this.bar.className = 'pane-bar';

    this.input = document.createElement('input');
    this.input.type = 'text';
    this.input.placeholder = 'Enter a URL';
    this.input.spellcheck = false;
    this.input.autocapitalize = 'off';
    this.input.setAttribute('aria-label', 'Page address');
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.submit();
      if (e.key === 'Escape') { this.input.value = this.url ?? ''; this.input.blur(); }
    });
    this.input.addEventListener('blur', () => { this.input.value = this.url ?? ''; });

    this.swapBtn = this.button('swap', 'Swap with neighbour', () => this.handlers.onAction('swap', this.id));
    this.rotateBtn = this.button('rotate', 'Rotate split', () => this.handlers.onAction('rotate', this.id));
    this.bar.append(
      this.input,
      this.button('splitRow', 'Split left / right', () => this.handlers.onAction('split-row', this.id)),
      this.button('splitColumn', 'Split top / bottom', () => this.handlers.onAction('split-column', this.id)),
      this.swapBtn,
      this.rotateBtn,
      this.button('close', 'Close pane', () => this.handlers.onAction('close', this.id)),
    );

    this.frame = document.createElement('iframe');
    this.frame.allow = 'fullscreen; autoplay; clipboard-write';
    this.frame.title = 'Dashboard pane';

    this.empty = document.createElement('div');
    this.empty.className = 'pane-empty';
    this.empty.textContent = 'Empty pane';

    this.el.append(this.bar, this.frame, this.empty);
    this.update(model);
  }

  button(icon, title, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.title = title;
    btn.setAttribute('aria-label', title);
    btn.innerHTML = icons[icon];
    btn.addEventListener('click', onClick);
    return btn;
  }

  submit() {
    this.handlers.onNavigate(this.id, this.input.value);
    this.input.blur();
  }

  update(model) {
    this.model = model;
    if (model.url !== this.url) this.load(model.url);
  }

  load(url) {
    this.url = url;
    this.el.classList.toggle('is-empty', !url);
    if (document.activeElement !== this.input) this.input.value = url;
    if (url) this.frame.src = url;
    else this.frame.removeAttribute('src');
  }

  setHasParent(hasParent) {
    this.swapBtn.disabled = !hasParent;
    this.rotateBtn.disabled = !hasParent;
  }

  setRect({ x, y, w, h }) {
    const s = this.el.style;
    s.left = `${x * 100}%`;
    s.top = `${y * 100}%`;
    s.width = `${w * 100}%`;
    s.height = `${h * 100}%`;
  }

  focusInput() {
    this.input.focus();
  }

  destroy() {
    this.el.remove();
  }
}
