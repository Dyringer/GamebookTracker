import { BaseElement } from '../../core/base-element';
import type { Unsubscribe } from '../../core/base-element';
import { t } from '../../core/i18n';
import { nodes, edges } from '../../core/store/graph-state';
import { statsOverlayTrigger } from '../../core/ui-triggers';
import { totalParagraphs } from '../../core/store/game-meta-state';
import { computeProgress } from '../../core/progress';
import { computeGraphStats } from './stats';

interface StatRowSpec {
  labelKey: string;
  value: string | number;
  warningIfPositive?: boolean;
}

export class StatsOverlayElement extends BaseElement {
  private open = false;
  private unregisterTrigger: Unsubscribe | null = null;

  connectedCallback(): void {
    this.unregisterTrigger = statsOverlayTrigger.register(() => this.show());
    super.connectedCallback();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.unregisterTrigger?.();
    this.unregisterTrigger = null;
  }

  show(): void {
    this.open = true;
    this.render();
  }

  close(): void {
    this.open = false;
    this.render();
  }

  protected render(): void {
    if (!this.open) {
      this.shadow.innerHTML = '';
      return;
    }

    const allNodes = nodes.get();
    const allEdges = edges.get();
    const stats = computeGraphStats(allNodes, allEdges);
    const progress = computeProgress(allNodes, allEdges, totalParagraphs.get());
    const rows: StatRowSpec[] = [
      { labelKey: 'stats.totalParagraphs', value: stats.totalParagraphs },
      { labelKey: 'stats.successEndings', value: stats.successCount },
      { labelKey: 'stats.deaths', value: stats.deathCount },
      { labelKey: 'stats.special', value: stats.specialCount },
      { labelKey: 'stats.maxDepth', value: stats.maxDepth },
      { labelKey: 'stats.avgOutDegree', value: stats.avgOutDegree.toFixed(1) },
      { labelKey: 'stats.unreachable', value: stats.unreachableCount, warningIfPositive: true },
      { labelKey: 'stats.deadEnds', value: stats.deadEndCount, warningIfPositive: true },
    ];
    if (progress.hasDeclaredTotal) {
      rows.unshift(
        { labelKey: 'stats.progress', value: `${progress.percent}% (${progress.explored}/${progress.total})` },
        { labelKey: 'stats.undiscovered', value: progress.undiscovered }
      );
    }

    this.shadow.innerHTML = `
      <style>
        .overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.6);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1500;
        }
        .box {
          background: var(--color-surface, #1e1e1e);
          color: var(--color-text, #eee);
          border-radius: 8px;
          padding: var(--space-lg, 16px);
          min-width: 280px;
          max-width: 90vw;
          max-height: 80vh;
          overflow-y: auto;
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: var(--space-md, 12px);
        }
        .close-btn {
          background: none;
          border: none;
          color: var(--color-text, #eee);
          font-size: var(--font-size-lg, 16px);
          cursor: pointer;
        }
        .stats-row {
          display: flex;
          justify-content: space-between;
          gap: var(--space-md, 12px);
          padding: var(--space-xs, 4px) 0;
          border-bottom: 1px solid var(--color-border, #333);
        }
        .warning-bad { color: var(--color-danger, #c62828); }
      </style>
      <div class="overlay" data-action="backdrop">
        <div class="box">
          <div class="header">
            <span>${t('stats.title')}</span>
            <button class="close-btn" data-action="close" aria-label="${t('stats.close')}">✕</button>
          </div>
          <div class="stats-content">
            ${rows
              .map(
                (row) =>
                  `<div class="stats-row ${row.warningIfPositive && Number(row.value) > 0 ? 'warning-bad' : ''}">
                    <span>${t(row.labelKey)}</span><strong>${row.value}</strong>
                  </div>`
              )
              .join('')}
          </div>
        </div>
      </div>
    `;

    this.shadow.querySelector('[data-action="close"]')?.addEventListener('click', () => this.close());
    this.shadow.querySelector('[data-action="backdrop"]')?.addEventListener('click', (event) => {
      if (event.target === event.currentTarget) this.close();
    });
  }
}

customElements.define('gt-stats-overlay', StatsOverlayElement);
