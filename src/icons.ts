// Small inline SVG icons, so the UI does not depend on which glyphs the
// kiosk's fonts happen to have. Strings are static: never interpolate data.

const svg = (body: string): string =>
	`<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const icons = {
	reload: svg('<path d="M13 8a5 5 0 1 1-1.5-3.6"/><path d="M12 1.5V4.5H9"/>'),
	splitRow: svg('<rect x="2" y="3" width="12" height="10" rx="1"/><path d="M8 3v10"/>'),
	splitColumn: svg('<rect x="2" y="3" width="12" height="10" rx="1"/><path d="M2 8h12"/>'),
	swap: svg('<path d="M3 5h10M10 2l3 3-3 3M13 11H3M6 8l-3 3 3 3"/>'),
	rotate: svg('<path d="M3 8a5 5 0 1 0 1.5-3.6"/><path d="M4 1.5V4.5H7"/>'),
	close: svg('<path d="M4 4l8 8M12 4l-8 8"/>'),
	maximise: svg('<path d="M9.5 2.5h4v4M13.5 2.5l-4 4M6.5 13.5h-4v-4M2.5 13.5l4-4"/>'),
	restore: svg('<path d="M13.5 6.5h-4v-4M9.5 6.5l4-4M2.5 9.5h4v4M6.5 9.5l-4 4"/>'),
	edit: svg('<rect x="2" y="2" width="12" height="12" rx="1.5"/><path d="M8 2v12M2 8h6"/>'),
	done: svg('<path d="M3 8.5l3 3 7-7"/>'),
} as const;

export type IconName = keyof typeof icons;
