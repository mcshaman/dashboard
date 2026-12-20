import { icons } from './icons.js';

const REFRESH_CHOICES = [0, 1, 5, 15, 30, 60];

// One pane on screen: an iframe plus a toolbar that only shows in edit mode.
// The pane never moves in the DOM (that would reload the iframe); the app
// just repositions it with setRect().
export class Pane {
  constructor(model, handlers) {
    this.id = model.id;
    this.handlers = handlers;
    this.url = null;
    this.history = [];   // URLs this pane has shown, for back / forward
    this.index = -1;
    this.refresh = 0;
    this.timer = null;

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

    this.backBtn = this.button('back', 'Back', () => this.go(-1));
    this.forwardBtn = this.button('forward', 'Forward', () => this.go(1));
    this.reloadBtn = this.button('reload', 'Reload', () => this.reload());

    this.refreshSelect = document.createElement('select');
    this.refreshSelect.title = 'Auto-refresh';
    this.refreshSelect.setAttribute('aria-label', 'Auto-refresh');
    for (const minutes of REFRESH_CHOICES) {
      this.refreshSelect.add(new Option(minutes ? `${minutes} min` : 'No refresh', String(minutes)));
    }
    this.refreshSelect.addEventListener('change', () =>
      this.handlers.onChange(this.id, { refresh: Number(this.refreshSelect.value) }));

    this.swapBtn = this.button('swap', 'Swap with neighbour', () => this.handlers.onAction('swap', this.id));
    this.rotateBtn = this.button('rotate', 'Rotate split', () => this.handlers.onAction('rotate', this.id));
    this.bar.append(
      this.backBtn,
      this.forwardBtn,
      this.reloadBtn,
      this.input,
      this.refreshSelect,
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
    this.handlers.onChange(this.id, { url: this.input.value });
    this.input.blur();
  }

  update(model) {
    this.model = model;
    if (model.url !== this.url) {
      this.record(model.url);
      this.load(model.url);
    }
    if (model.refresh !== this.refresh) this.schedule(model.refresh);
  }

  // History only covers URLs set from the toolbar: the browser does not let
  // the dashboard see navigation inside a cross-origin iframe.
  record(url) {
    if (!url || this.history[this.index] === url) return;
    this.history = this.history.slice(0, this.index + 1);
    this.history.push(url);
    this.index = this.history.length - 1;
  }

  go(step) {
    const target = this.index + step;
    if (target < 0 || target >= this.history.length) return;
    this.index = target;
    this.handlers.onChange(this.id, { url: this.history[target] });
  }

  // Reloads the pane's URL. A page the user clicked through to inside the
  // iframe is replaced by the pane's URL, which suits a dashboard screen.
  reload() {
    if (this.url) this.frame.src = this.url;
  }

  schedule(minutes) {
    this.refresh = minutes;
    clearInterval(this.timer);
    this.timer = minutes > 0 ? setInterval(() => this.reload(), minutes * 60_000) : null;
    const value = String(minutes);
    if (![...this.refreshSelect.options].some((o) => o.value === value)) {
      this.refreshSelect.add(new Option(`${minutes} min`, value));
    }
    this.refreshSelect.value = value;
  }

  updateButtons() {
    this.backBtn.disabled = this.index <= 0;
    this.forwardBtn.disabled = this.index >= this.history.length - 1;
    this.reloadBtn.disabled = !this.url;
  }

  load(url) {
    this.url = url;
    this.el.classList.toggle('is-empty', !url);
    if (document.activeElement !== this.input) this.input.value = url;
    if (url) this.frame.src = url;
    else this.frame.removeAttribute('src');
    this.updateButtons();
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
    clearInterval(this.timer);
    this.el.remove();
  }
}
