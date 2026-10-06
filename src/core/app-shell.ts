import { Signal } from './store/signal';
import { registerOptions } from './options-registry';
import { storageGet, storageSet } from './storage/storage';

export type UiLayoutMode = 'mobile' | 'desktop';

const DEFAULT_PANEL_WIDTH_PX = 380;
const MIN_PANEL_WIDTH_PX = 260;
const MAX_PANEL_WIDTH_PX = 640;

const LAYOUT_MODE_KEY = 'gamebook-tracker-ui-layout-mode';
const PANEL_WIDTH_KEY = 'gamebook-tracker-panel-width-px';

export const uiLayoutMode = new Signal<UiLayoutMode>('mobile');
export const panelWidthPx = new Signal<number>(DEFAULT_PANEL_WIDTH_PX);

export function setUiLayoutMode(mode: UiLayoutMode): void {
  uiLayoutMode.set(mode);
  void storageSet(LAYOUT_MODE_KEY, mode);
}

export function setPanelWidthPx(width: number): void {
  const clamped = Math.min(MAX_PANEL_WIDTH_PX, Math.max(MIN_PANEL_WIDTH_PX, width));
  panelWidthPx.set(clamped);
  void storageSet(PANEL_WIDTH_KEY, String(clamped));
}

export async function initAppShellPreferences(): Promise<void> {
  const [mode, width] = await Promise.all([storageGet(LAYOUT_MODE_KEY), storageGet(PANEL_WIDTH_KEY)]);
  if (mode === 'mobile' || mode === 'desktop') uiLayoutMode.set(mode);
  const parsedWidth = width != null ? Number(width) : NaN;
  if (!Number.isNaN(parsedWidth)) panelWidthPx.set(Math.min(MAX_PANEL_WIDTH_PX, Math.max(MIN_PANEL_WIDTH_PX, parsedWidth)));
}

export function registerAppShellOptions(): void {
  registerOptions('app-shell', 'options.categoryAppShell', 3, [
    {
      key: 'uiLayoutMode',
      kind: 'select',
      labelKey: 'appShell.layoutModeLabel',
      order: -10,
      get: () => uiLayoutMode.get(),
      set: (value) => setUiLayoutMode(value as UiLayoutMode),
      choices: [
        { value: 'mobile', labelKey: 'appShell.layoutModeMobile' },
        { value: 'desktop', labelKey: 'appShell.layoutModeDesktop' },
      ],
    },
    {
      key: 'panelWidthPx',
      kind: 'slider',
      labelKey: 'appShell.panelWidthLabel',
      order: -9,
      min: MIN_PANEL_WIDTH_PX,
      max: MAX_PANEL_WIDTH_PX,
      step: 10,
      visibleWhen: () => uiLayoutMode.get() === 'desktop',
      get: () => panelWidthPx.get(),
      set: (value) => setPanelWidthPx(value),
    },
  ]);
}
