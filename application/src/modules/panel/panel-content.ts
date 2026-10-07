import { BaseElement } from '../../core/base-element';
import { COLORS, FONT_BY_STATUS } from '../../core/types';
import type { NodeType, GraphNode } from '../../core/types';
import { nodes, edges, selectedNodeId, START_NODE_ID, subscribeToDataSetChanges } from '../../core/store/graph-state';
import { layoutMode, uiSettings } from '../../core/store/ui-state';
import { gameTitle, setGameTitle } from '../../core/store/game-meta-state';
import { activePlaythroughId, getActiveNodeState, playthroughs, playthroughsWhereVisited, setNodeVisited, setNodeNote, switchActivePlaythrough } from '../../core/store/playthroughs-state';
import { t } from '../../core/i18n';
import { showToast } from '../shared-ui/toast';
import { updateExplorationStatus, highlightPathToSelectedNode, setNodeType, displayStatusForNode } from '../graph/graph-actions';
import { syncInventoryToUnvisitedTargets } from '../inventory/inventory';
import { saveParagraphChoices, parseChoiceTargetIds, deleteNode } from './paragraph';

export class PanelContentElement extends BaseElement {
  private suppressNextNodesRender = false;

  constructor() {
    super();
    this.watch((onChange) => selectedNodeId.subscribe(onChange));
    this.watch((onChange) =>
      subscribeToDataSetChanges(nodes, () => {
        if (this.suppressNextNodesRender) {
          this.suppressNextNodesRender = false;
          return;
        }
        onChange();
      }),
    );
    this.watch((onChange) => uiSettings.subscribe(onChange));
    this.watch((onChange) => activePlaythroughId.subscribe(onChange));
    this.watch((onChange) => playthroughs.subscribe(onChange));
  }

  private updateNodeQuietly(update: Parameters<typeof nodes.update>[0]): void {
    this.suppressNextNodesRender = true;
    nodes.update(update);
  }

  private currentNode(): GraphNode | undefined {
    const id = selectedNodeId.get();
    return id != null ? nodes.get(id) ?? undefined : undefined;
  }

  protected render(): void {
    const node = this.currentNode();
    const nodeId = selectedNodeId.get();
    const status = node ? displayStatusForNode(node) : 'unexplored';
    const isHierarchical = layoutMode.get() === 'hierarchical';
    const showNote = uiSettings.get().showNote;
    const allLayers = playthroughs.get();
    const showLayerRow = allLayers.length > 1;
    const isVisitedInActive = nodeId != null && !!getActiveNodeState(nodeId)?.visited;
    const visitedInLayers = nodeId != null ? playthroughsWhereVisited(nodeId) : [];
    const note = nodeId != null ? getActiveNodeState(nodeId)?.note ?? '' : '';
    const titleColor = status === 'unexplored' ? '#999' : COLORS[status].background;

    this.shadow.innerHTML = `
      <style>
        :host { display: flex; flex-direction: column; gap: 10px; }
        .form-group { display: flex; flex-direction: column; gap: 4px; }
        label { display: block; margin-bottom: 4px; font-size: var(--font-size-sm, 12px); color: var(--color-text-muted, #999); text-transform: uppercase; letter-spacing: 0.5px; }
        .note-section label { color: #d9c98f; }
        input[type="text"], textarea, input[type="number"] {
          width: 100%;
          box-sizing: border-box;
          font: inherit;
          padding: var(--space-sm, 8px);
          border-radius: 6px;
          border: 1px solid var(--color-border, #333);
          background: var(--color-surface-alt, #262626);
          color: var(--color-text, #eee);
        }
        .title-group { position: relative; display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-sm, 8px); min-width: 0; }
        .title-and-number { display: flex; align-items: baseline; gap: 6px; min-width: 0; flex-shrink: 1; }
        #gameTitleInput {
          flex: 0 1 auto;
          min-width: 40px;
          width: auto;
          background: transparent;
          border: none;
          border-bottom: 1px dashed #555;
          border-radius: 0;
          font-size: 1.5rem;
          font-weight: bold;
          padding: 2px 0;
        }
        #gameTitleInput:focus { outline: none; }
        .paragraph-separator { flex-shrink: 0; font-size: 1.5rem; font-weight: bold; }
        .paragraph-number { flex-shrink: 0; font-size: 1.5rem; font-weight: bold; }
        .status-badge { flex-shrink: 0; padding: 3px 6px; border-radius: 4px; background: #424242; font-size: var(--font-size-sm, 12px); }
        button {
          font: inherit;
          font-weight: 600;
          padding: 10px 4px;
          border-radius: 6px;
          border: none;
          cursor: pointer;
          color: #fff;
          background: #333;
          touch-action: manipulation;
        }
        button:active { opacity: 0.7; }
        .status-buttons { display: grid; grid-template-columns: auto 1fr 1fr 1fr 1fr; gap: 4px; align-items: stretch; }
        .visited-toggle { background: #333; }
        .visited-toggle.is-visited { background: #1565c0; }
        .btn-normal { background: #424242; }
        .btn-success { background: #2e7d32; }
        .btn-death { background: #c62828; }
        .btn-special { background: #fbc02d; color: #000; }
        .btn-primary { background: #1565c0; padding: 10px; }
        .btn-add { background: #00838f; margin-top: 4px; padding: 10px; width: 100%; }
        .choice-row { display: flex; gap: 4px; margin-bottom: 4px; }
        .choice-row input { flex: 1; }
        .choice-row button { background: #333; padding: 10px; }
        .actions-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
        .actions-grid .btn-death { background: #b71c1c; }
        .level-override-row { display: flex; gap: 4px; }
        .level-hint { font-size: var(--font-size-sm, 12px); color: var(--color-text-muted, #999); }
        .note-section {
          background: #2e2410;
          border: 1px solid #5c4a1f;
          border-radius: 8px;
          padding: 10px;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .visited-in-section { display: flex; flex-direction: column; gap: 4px; }
        .layer-chips { display: flex; flex-wrap: wrap; gap: 4px; }
        .layer-chip {
          font-size: var(--font-size-sm, 12px);
          padding: 3px 8px;
          border-radius: 10px;
          border: none;
          background: #263238;
          color: #b0bec5;
          cursor: pointer;
          touch-action: manipulation;
        }
        .layer-chip.is-active { background: #01579b; color: #e1f5fe; }
      </style>

      <div class="title-group">
        <div class="title-and-number">
          <input type="text" id="gameTitleInput" size="${Math.max(6, gameTitle.get().length || 12)}" placeholder="${t('panel.gameTitlePlaceholder')}" value="${gameTitle.get()}" style="color:${titleColor};border-bottom-color:${titleColor};">
          <span class="paragraph-separator" style="color:${titleColor}">:</span>
          <span id="selectedNodeLabel" class="paragraph-number" style="color:${titleColor}">${nodeId ?? ''}</span>
        </div>
        <span id="nodeStatusBadge" class="status-badge" style="background:${COLORS[status].background};color:${FONT_BY_STATUS[status]}">${t(`status.badge.${status}`)}</span>
      </div>

      <div class="form-group">
        <div class="status-buttons">
          <button type="button" id="visitedToggleBtn" class="visited-toggle ${isVisitedInActive ? 'is-visited' : ''}" style="display:${showLayerRow ? '' : 'none'}">${t(isVisitedInActive ? 'panel.visitedInLayer' : 'panel.notVisitedInLayer')}</button>
          <button class="btn-normal" data-status="normal">${t('status.button.normal')}</button>
          <button class="btn-success" data-status="success">${t('status.button.success')}</button>
          <button class="btn-death" data-status="death">${t('status.button.death')}</button>
          <button class="btn-special" data-status="special">${t('status.button.special')}</button>
        </div>
        <div id="commentBox" style="display:${status === 'special' ? 'block' : 'none'}">
          <input type="text" id="specialComment" placeholder="${t('panel.commentPlaceholder')}" value="${node?.comment ?? ''}">
        </div>
        <div class="visited-in-section" style="display:${showLayerRow ? 'flex' : 'none'}">
          <label>${t('panel.visitedInLabel')}</label>
          <div class="layer-chips">
            ${visitedInLayers
              .map((p) => `<button type="button" class="layer-chip ${p.id === activePlaythroughId.get() ? 'is-active' : ''}" data-layer-id="${p.id}">${p.name || t('playthroughs.defaultFirstName')}</button>`)
              .join('')}
          </div>
        </div>
      </div>

      <div class="form-group">
        <label>${t('panel.choicesLabel')}</label>
        <div id="choicesContainer"></div>
        <button type="button" id="addChoiceBtn" class="btn-add">${t('panel.addChoice')}</button>
      </div>

      <div class="form-group" id="nodeLevelSection" style="display:${isHierarchical ? '' : 'none'}">
        <label>${t('panel.nodeLevelLabel')}</label>
        <div class="level-override-row">
          <input type="number" id="nodeLevelInput" placeholder="auto" value="${typeof node?.level === 'number' ? node.level : ''}">
          <button type="button" id="nodeLevelAutoBtn">${t('panel.nodeLevelAuto')}</button>
        </div>
        <span class="level-hint">${t('panel.nodeLevelHint')}</span>
      </div>

      <div class="actions-grid">
        <button class="btn-primary" id="saveParagraphBtn">${t('panel.saveParagraph')}</button>
        <button class="btn-death" id="deleteParagraphBtn">${t('panel.deleteParagraph')}</button>
      </div>

      <div class="note-section" id="noteSection" style="display:${showNote ? '' : 'none'}">
        <label>${t('panel.noteLabel')}</label>
        <textarea id="paragraphNote" rows="4" placeholder="${t('panel.notePlaceholder')}">${note}</textarea>
      </div>
    `;

    this.renderChoiceInputs(nodeId);
    this.wireEvents(nodeId);

    updateExplorationStatus();
    highlightPathToSelectedNode();
  }

  private renderChoiceInputs(nodeId: number | null): void {
    const container = this.shadow.getElementById('choicesContainer')!;
    container.innerHTML = '';

    if (nodeId == null) return;

    const outgoingEdges = edges.get({ filter: (e) => e.from === nodeId }).map((e) => e.to);
    if (outgoingEdges.length > 0) {
      outgoingEdges.forEach((targetId) => this.addChoiceInput(String(targetId)));
    } else {
      this.addChoiceInput('');
    }
  }

  private addChoiceInput(value: string): void {
    const container = this.shadow.getElementById('choicesContainer')!;
    const row = document.createElement('div');
    row.className = 'choice-row';
    row.innerHTML = `<input type="number" pattern="[0-9]*" inputmode="numeric" placeholder="${t('panel.choiceTargetPlaceholder')}" class="target-node" value="${value}">
                      <button type="button" data-action="remove-choice">✕</button>`;
    row.querySelector('[data-action="remove-choice"]')?.addEventListener('click', () => row.remove());
    container.appendChild(row);
  }

  private wireEvents(nodeId: number | null): void {
    this.shadow.getElementById('gameTitleInput')?.addEventListener('input', (e) => {
      setGameTitle((e.target as HTMLInputElement).value);
    });

    this.shadow.querySelectorAll('[data-status]').forEach((btn) => {
      btn.addEventListener('click', () => this.setStatus(btn.getAttribute('data-status') as NodeType | 'normal', nodeId));
    });

    this.shadow.getElementById('addChoiceBtn')?.addEventListener('click', () => this.addChoiceInput(''));
    this.shadow.getElementById('saveParagraphBtn')?.addEventListener('click', () => this.saveParagraph(nodeId));
    this.shadow.getElementById('deleteParagraphBtn')?.addEventListener('click', () => this.handleDelete(nodeId));

    this.shadow.getElementById('specialComment')?.addEventListener('input', () => this.updateCommentPreview(nodeId));
    this.shadow.getElementById('paragraphNote')?.addEventListener('input', (e) => {
      if (nodeId != null) setNodeNote(activePlaythroughId.get(), nodeId, (e.target as HTMLTextAreaElement).value);
    });
    this.shadow.getElementById('visitedToggleBtn')?.addEventListener('click', () => {
      if (nodeId == null) return;
      const currentlyVisited = !!getActiveNodeState(nodeId)?.visited;
      const nowVisited = !currentlyVisited;
      setNodeVisited(activePlaythroughId.get(), nodeId, nowVisited);
      if (nowVisited) syncInventoryToUnvisitedTargets(nodeId);
      updateExplorationStatus();
    });
    this.shadow.querySelectorAll<HTMLElement>('[data-layer-id]').forEach((chip) => {
      chip.addEventListener('click', () => switchActivePlaythrough(chip.getAttribute('data-layer-id')!));
    });
    this.shadow.getElementById('nodeLevelInput')?.addEventListener('input', (e) => {
      this.updateNodeLevel(nodeId, (e.target as HTMLInputElement).value);
    });
    this.shadow.getElementById('nodeLevelAutoBtn')?.addEventListener('click', () => {
      const input = this.shadow.getElementById('nodeLevelInput') as HTMLInputElement;
      input.value = '';
      this.updateNodeLevel(nodeId, '');
    });
  }

  private setStatus(status: NodeType | 'normal', nodeId: number | null): void {
    if (nodeId == null) return;
    const node = nodes.get(nodeId);
    if (!node) return;

    if (nodeId === START_NODE_ID && status !== 'normal') {
      showToast(t('toast.startNodeStatusLocked'));
      return;
    }

    let finalType: NodeType = status === 'normal' ? 'normal' : status;
    let comment = '';

    if (status === 'special') {
      const commentInput = this.shadow.getElementById('specialComment') as HTMLInputElement;
      comment = commentInput?.value || t('status.special.defaultComment');
    } else if (status !== 'success' && status !== 'death') {
      finalType = nodeId === START_NODE_ID ? 'start' : 'normal';
    }

    setNodeType(nodeId, finalType, comment);
  }

  private saveParagraph(nodeId: number | null): void {
    if (nodeId == null) return;
    const inputs = Array.from(this.shadow.querySelectorAll<HTMLInputElement>('.target-node'));
    const targetIds = parseChoiceTargetIds(inputs.map((i) => i.value));
    saveParagraphChoices(nodeId, targetIds);
    this.render();
  }

  private handleDelete(nodeId: number | null): void {
    if (nodeId == null) return;
    if (nodeId === START_NODE_ID) {
      showToast(t('toast.cannotDeleteStartNode'));
      return;
    }
    deleteNode(nodeId);
  }

  private updateCommentPreview(nodeId: number | null): void {
    if (nodeId == null) return;
    const commentInput = this.shadow.getElementById('specialComment') as HTMLInputElement;
    const comment = commentInput.value;
    this.updateNodeQuietly({ id: nodeId, comment, label: `${nodeId}\n[${comment}]` });
  }

  private updateNodeLevel(nodeId: number | null, value: string): void {
    if (nodeId == null) return;
    const trimmed = value.trim();
    const level = trimmed === '' ? undefined : parseInt(trimmed, 10);
    if (trimmed !== '' && Number.isNaN(level)) return;
    this.updateNodeQuietly({ id: nodeId, level });
  }
}

customElements.define('gt-panel-content', PanelContentElement);
