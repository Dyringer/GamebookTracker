import './core/tokens.css';
import './modules/shared-ui/toast';
import './modules/shared-ui/modal';
import './core/app-shell-view';
import './modules/menu/menu-view';
import './modules/findings-list/findings-list-view';
import { BaseElement } from './core/base-element';
import { registerI18nNamespace, initLanguage, currentLanguage } from './core/i18n';
import { registerGameMetaOptions } from './core/game-meta-options';
import { registerGraphOptions } from './modules/graph/graph-options';
import { registerPanelOptions } from './modules/panel/panel-options';
import { registerAppShellOptions, initAppShellPreferences } from './core/app-shell';
import { currentScreen, showScreen } from './core/screen';
import { onBackToMenu } from './modules/graph/top-bar';
import { wireAutosave, tryLoadAutosave } from './modules/menu/autosave';
import { migrateLegacyAutosaveIfNeeded, getActiveGameId } from './modules/menu/games';
import type { MenuViewElement } from './modules/menu/menu-view';
import type { FindingsListViewElement } from './modules/findings-list/findings-list-view';

import coreEn from './core/i18n/en.json';
import corePl from './core/i18n/pl.json';
import sharedUiEn from './modules/shared-ui/i18n/en.json';
import sharedUiPl from './modules/shared-ui/i18n/pl.json';
import graphEn from './modules/graph/i18n/en.json';
import graphPl from './modules/graph/i18n/pl.json';
import panelEn from './modules/panel/i18n/en.json';
import panelPl from './modules/panel/i18n/pl.json';
import inventoryEn from './modules/inventory/i18n/en.json';
import inventoryPl from './modules/inventory/i18n/pl.json';
import diceEn from './modules/dice/i18n/en.json';
import dicePl from './modules/dice/i18n/pl.json';
import combatEn from './modules/combat/i18n/en.json';
import combatPl from './modules/combat/i18n/pl.json';
import optionsEn from './modules/options/i18n/en.json';
import optionsPl from './modules/options/i18n/pl.json';
import menuEn from './modules/menu/i18n/en.json';
import menuPl from './modules/menu/i18n/pl.json';
import findingsListEn from './modules/findings-list/i18n/en.json';
import findingsListPl from './modules/findings-list/i18n/pl.json';

registerI18nNamespace('core', { en: coreEn, pl: corePl });
registerI18nNamespace('shared-ui', { en: sharedUiEn, pl: sharedUiPl });
registerI18nNamespace('graph', { en: graphEn, pl: graphPl });
registerI18nNamespace('panel', { en: panelEn, pl: panelPl });
registerI18nNamespace('inventory', { en: inventoryEn, pl: inventoryPl });
registerI18nNamespace('dice', { en: diceEn, pl: dicePl });
registerI18nNamespace('combat', { en: combatEn, pl: combatPl });
registerI18nNamespace('options', { en: optionsEn, pl: optionsPl });
registerI18nNamespace('menu', { en: menuEn, pl: menuPl });
registerI18nNamespace('findings-list', { en: findingsListEn, pl: findingsListPl });

registerGraphOptions();
registerPanelOptions();
registerGameMetaOptions();
registerAppShellOptions();

class AppRoot extends BaseElement {
  private menuEl: HTMLElement | null = null;
  private graphEl: HTMLElement | null = null;
  private findingsListEl: HTMLElement | null = null;
  private lastScreen: ReturnType<typeof currentScreen.get> = null;

  constructor() {
    super();
    this.watch((onChange) => currentScreen.subscribe(onChange));
    this.watch((onChange) => currentLanguage.subscribe(onChange));
    onBackToMenu(() => {
      showScreen('menu');
      const menuView = this.shadow.querySelector('gt-menu-view') as MenuViewElement | null;
      void menuView?.refresh();
    });
  }

  protected render(): void {
    if (!this.menuEl) {
      this.shadow.innerHTML = `
        <style>
          :host { display: block; width: 100%; height: 100%; }
          .screen { width: 100%; height: 100%; }
        </style>
        <div class="screen"><gt-menu-view></gt-menu-view></div>
        <div class="screen"><gt-app-shell></gt-app-shell></div>
        <div class="screen"><gt-findings-list-view></gt-findings-list-view></div>
      `;
      const screens = this.shadow.querySelectorAll<HTMLElement>('.screen');
      [this.menuEl, this.graphEl, this.findingsListEl] = screens;
    }

    this.updateVisibleScreen();
  }

  private updateVisibleScreen(): void {
    const screen = currentScreen.get();
    if (this.menuEl) this.menuEl.style.display = screen === 'menu' ? 'block' : 'none';
    if (this.graphEl) this.graphEl.style.display = screen === 'graph' ? 'block' : 'none';
    if (this.findingsListEl) this.findingsListEl.style.display = screen === 'findings-list' ? 'block' : 'none';

    if (screen === 'findings-list' && this.lastScreen !== 'findings-list') {
      (this.findingsListEl?.querySelector('gt-findings-list-view') as FindingsListViewElement | null)?.reset();
    }
    this.lastScreen = screen;
  }
}

customElements.define('gt-app-root', AppRoot);

async function boot(): Promise<void> {
  await Promise.all([initLanguage(), initAppShellPreferences()]);
  wireAutosave();

  const app = document.getElementById('app');
  if (app) app.appendChild(document.createElement('gt-app-root'));

  await migrateLegacyAutosaveIfNeeded();

  const activeId = await getActiveGameId();
  if (activeId) {
    const loaded = await tryLoadAutosave();
    if (loaded) {
      showScreen('graph');
      return;
    }
  }

  showScreen('menu');
}

void boot();
