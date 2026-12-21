import { icons, type IconName } from './icons.ts';
import type { PaneNode, PanePatch, Rect } from './layout.ts';

const REFRESH_CHOICES = [0, 1, 5, 15, 30, 60];

export type PaneAction = 'split-row' | 'split-column' | 'close' | 'swap' | 'rotate' | 'maximise';

export interface PaneHandlers {
	onChange(id: string, patch: PanePatch): void;
	onAction(action: PaneAction, id: string): void;
}

// One pane on screen: an iframe plus a toolbar that only shows in edit mode.
// The pane never moves in the DOM (that would reload the iframe); the app
// just repositions it with setRect().
export class Pane {
	readonly id: string;
	readonly el: HTMLElement;

	private readonly handlers: PaneHandlers;
	private url: string | null = null;
	private refresh = 0;
	private timer: ReturnType<typeof setInterval> | undefined;

	private readonly input: HTMLInputElement;
	private readonly frame: HTMLIFrameElement;
	private readonly refreshSelect: HTMLSelectElement;
	private readonly reloadBtn: HTMLButtonElement;
	private readonly swapBtn: HTMLButtonElement;
	private readonly rotateBtn: HTMLButtonElement;
	private readonly maximiseBtn: HTMLButtonElement;

	constructor(model: PaneNode, handlers: PaneHandlers) {
		this.id = model.id;
		this.handlers = handlers;

		this.el = document.createElement('section');
		this.el.className = 'pane';

		const bar = document.createElement('div');
		bar.className = 'pane-bar';

		this.input = document.createElement('input');
		this.input.type = 'text';
		this.input.placeholder = 'Enter a URL';
		this.input.spellcheck = false;
		this.input.autocapitalize = 'off';
		this.input.setAttribute('aria-label', 'Page address');
		this.input.addEventListener('keydown', (e) => {
			if (e.key === 'Enter') this.submit();
			if (e.key === 'Escape') {
				this.input.value = this.url ?? '';
				this.input.blur();
			}
		});
		this.input.addEventListener('blur', () => {
			this.input.value = this.url ?? '';
		});

		this.reloadBtn = this.button('reload', 'Back to this pane\'s URL', () => this.reload());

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
		bar.append(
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

		const empty = document.createElement('div');
		empty.className = 'pane-empty';
		empty.textContent = 'Empty pane';

		this.maximiseBtn = this.button('maximise', 'Maximise pane', () => this.handlers.onAction('maximise', this.id));
		this.maximiseBtn.className = 'pane-maximise';

		this.el.append(bar, this.frame, empty, this.maximiseBtn);
		this.update(model);
	}

	private button(icon: IconName, title: string, onClick: () => void): HTMLButtonElement {
		const btn = document.createElement('button');
		btn.type = 'button';
		btn.title = title;
		btn.setAttribute('aria-label', title);
		btn.innerHTML = icons[icon];
		btn.addEventListener('click', onClick);
		return btn;
	}

	private submit(): void {
		this.handlers.onChange(this.id, { url: this.input.value });
		this.input.blur();
	}

	update(model: PaneNode): void {
		if (model.url !== this.url) this.load(model.url);
		if (model.refresh !== this.refresh) this.schedule(model.refresh);
	}

	// Reloads the pane's URL. A page the user clicked through to inside the
	// iframe is replaced by the pane's URL, which suits a dashboard screen.
	private reload(): void {
		if (this.url) this.navigate(this.url);
	}

	// Point the iframe at a URL without adding a browser history entry.
	//
	// The browser keeps one history for the page and all its frames, and its
	// Back button is how a user undoes an accidental click inside a pane. If
	// the dashboard's own navigation (new URL, reload, auto-refresh) added
	// entries, Back would undo those instead. location.replace() is one of the
	// few things a page may do to a cross-origin frame, and it adds no entry.
	// Before the iframe is in the document there is no window yet, and setting
	// src for that first load adds no entry either.
	private navigate(url: string): void {
		const win = this.frame.contentWindow;
		if (win) win.location.replace(url);
		else this.frame.src = url;
	}

	private schedule(minutes: number): void {
		this.refresh = minutes;
		clearInterval(this.timer);
		this.timer = minutes > 0 ? setInterval(() => this.reload(), minutes * 60_000) : undefined;
		const value = String(minutes);
		if (![...this.refreshSelect.options].some((o) => o.value === value)) {
			this.refreshSelect.add(new Option(`${minutes} min`, value));
		}
		this.refreshSelect.value = value;
	}

	private load(url: string): void {
		this.url = url;
		this.el.classList.toggle('is-empty', !url);
		if (document.activeElement !== this.input) this.input.value = url;
		this.navigate(url || 'about:blank');
		this.reloadBtn.disabled = !url;
	}

	setHasParent(hasParent: boolean): void {
		this.swapBtn.disabled = !hasParent;
		this.rotateBtn.disabled = !hasParent;
		this.maximiseBtn.hidden = !hasParent;
	}

	setMaximised(on: boolean): void {
		const title = on ? 'Restore pane' : 'Maximise pane';
		this.maximiseBtn.innerHTML = on ? icons.restore : icons.maximise;
		this.maximiseBtn.title = title;
		this.maximiseBtn.setAttribute('aria-label', title);
	}

	// Hidden with visibility, not display: the iframe keeps its size, page and
	// connections, so showing it again is instant.
	setHidden(hidden: boolean): void {
		this.el.classList.toggle('is-hidden', hidden);
	}

	setRect({ x, y, w, h }: Rect): void {
		const s = this.el.style;
		s.left = `${x * 100}%`;
		s.top = `${y * 100}%`;
		s.width = `${w * 100}%`;
		s.height = `${h * 100}%`;
	}

	focusInput(): void {
		this.input.focus();
	}

	destroy(): void {
		clearInterval(this.timer);
		this.el.remove();
	}
}
