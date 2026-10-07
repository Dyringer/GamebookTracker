import { BaseElement } from './base-element';
import { uiLayoutMode, panelWidthPx } from './app-shell';
import '../modules/graph/graph-view';
import '../modules/graph/top-bar';
import '../modules/graph/stats-overlay';
import '../modules/panel/panel-layout';
import '../modules/options/options-view';

export class AppShellViewElement extends BaseElement {
  private styleEl: HTMLStyleElement | null = null;

  constructor() {
    super();
    this.watch((onChange) => uiLayoutMode.subscribe(onChange));
    this.watch((onChange) => panelWidthPx.subscribe(onChange));
  }

  protected render(): void {
    if (this.styleEl) {
      this.updateLayoutStyles();
      return;
    }

    this.shadow.innerHTML = `
      <style>
        :host { display: flex; flex-direction: column; width: 100%; height: 100%; }
        .shell { flex: 1; display: flex; min-height: 0; }
        .graph-area { position: relative; flex: 1; min-width: 0; }
        .panel-area { min-height: 0; }
      </style>
      <div class="shell">
        <div class="graph-area">
          <gt-graph-view></gt-graph-view>
          <gt-top-bar></gt-top-bar>
        </div>
        <div class="panel-area"><gt-panel-layout></gt-panel-layout></div>
      </div>
      <gt-stats-overlay></gt-stats-overlay>
      <gt-options-view></gt-options-view>
    `;

    this.styleEl = this.shadow.querySelector('style');
    this.updateLayoutStyles();
  }

  private updateLayoutStyles(): void {
    if (!this.styleEl) return;
    const mode = uiLayoutMode.get();
    const panelWidth = panelWidthPx.get();

    this.styleEl.textContent = `
      :host { display: flex; flex-direction: column; width: 100%; height: 100%; }
      .shell {
        flex: 1;
        display: flex;
        min-height: 0;
        flex-direction: ${mode === 'desktop' ? 'row' : 'column'};
      }
      .graph-area {
        position: relative;
        flex: 1;
        min-height: ${mode === 'mobile' ? '50%' : 'auto'};
        min-width: 0;
      }
      .panel-area {
        ${mode === 'desktop' ? `flex: 0 0 ${panelWidth}px; width: ${panelWidth}px;` : 'flex: 1;'}
        min-height: 0;
        border-top: ${mode === 'mobile' ? '1px solid var(--color-border, #333)' : 'none'};
        border-left: ${mode === 'desktop' ? '1px solid var(--color-border, #333)' : 'none'};
      }
    `;
  }
}

customElements.define('gt-app-shell', AppShellViewElement);
