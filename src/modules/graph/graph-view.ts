import { Network } from 'vis-network/standalone';
import { BaseElement } from '../../core/base-element';
import type { GraphNode } from '../../core/types';
import { nodes, edges, selectedNodeId, subscribeToDataSetChanges } from '../../core/store/graph-state';
import { layoutMode, physicsConfig } from '../../core/store/ui-state';
import { activePlaythroughId } from '../../core/store/playthroughs-state';
import { snapToGrid } from './layout-math';
import { NETWORK_OPTIONS } from './network-options';
import { graphFitViewTrigger, graphFocusNodeTrigger } from '../../core/ui-triggers';
import type { Unsubscribe } from '../../core/base-element';
import { selectNode, updateExplorationStatus } from './graph-actions';

function snapAllNodePositions(network: Network): void {
  const gridSize = physicsConfig.get().manual.gridSize;
  const positionedNodes = nodes.get().filter((n): n is GraphNode & { x: number; y: number } => typeof n.x === 'number' && typeof n.y === 'number');
  const updates = positionedNodes.map((n) => {
    const snappedX = snapToGrid(n.x, gridSize);
    const snappedY = snapToGrid(n.y, gridSize);
    network.moveNode(n.id, snappedX, snappedY);
    return { id: n.id, x: snappedX, y: snappedY };
  });
  if (updates.length > 0) nodes.update(updates);
}

function freezeAllNodePositions(network: Network): void {
  const gridSize = physicsConfig.get().manual.gridSize;
  const positions = network.getPositions();
  const updates = Object.keys(positions).map((idKey) => {
    const id = Number(idKey);
    const snappedX = snapToGrid(positions[idKey]!.x, gridSize);
    const snappedY = snapToGrid(positions[idKey]!.y, gridSize);
    network.moveNode(id, snappedX, snappedY);
    return { id, x: snappedX, y: snappedY };
  });
  if (updates.length > 0) nodes.update(updates);
}

export function applyLayoutMode(network: Network): void {
  const mode = layoutMode.get();
  const config = physicsConfig.get();

  if (mode === 'hierarchical') {
    network.setOptions({
      layout: {
        hierarchical: {
          enabled: true,
          direction: config.hierarchical.direction,
          sortMethod: config.hierarchical.sortMethod,
          levelSeparation: config.hierarchical.levelSeparation,
          nodeSpacing: config.hierarchical.nodeSpacing,
        },
      },
      physics: { enabled: false },
    });
    network.stabilize();
    return;
  }

  const physicsOptions =
    mode === 'manual'
      ? { enabled: false }
      : {
          enabled: true,
          solver: 'forceAtlas2Based' as const,
          forceAtlas2Based: {
            gravitationalConstant: config.auto.gravitationalConstant,
            centralGravity: config.auto.centralGravity,
            springLength: config.auto.springLength,
            springConstant: config.auto.springConstant,
            avoidOverlap: 1,
            damping: 0.8,
          },
        };

  network.setOptions({
    layout: { hierarchical: { enabled: false } },
    physics: physicsOptions,
  });
  if (mode === 'auto') network.stabilize();
}

export class GraphViewElement extends BaseElement {
  static instance: GraphViewElement | null = null;

  network: Network | null = null;
  private container: HTMLDivElement | null = null;
  private unregisterTriggers: Unsubscribe[] = [];
  private unregisterLayoutSubscriptions: Unsubscribe[] = [];

  connectedCallback(): void {
    GraphViewElement.instance = this;
    this.unregisterTriggers = [
      graphFitViewTrigger.register(() => this.fitView()),
      graphFocusNodeTrigger.register((nodeId) => this.focusNode(nodeId)),
    ];
    super.connectedCallback();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    if (GraphViewElement.instance === this) GraphViewElement.instance = null;
    for (const unregister of this.unregisterTriggers) unregister();
    this.unregisterTriggers = [];
    for (const unregister of this.unregisterLayoutSubscriptions) unregister();
    this.unregisterLayoutSubscriptions = [];
    this.network?.destroy();
    this.network = null;
  }

  protected render(): void {
    if (this.network) return;

    this.shadow.innerHTML = `
      <style>
        :host { display: block; width: 100%; height: 100%; }
        .network-wrapper { position: relative; width: 100%; height: 100%; }
        #network { width: 100%; height: 100%; }
      </style>
      <div class="network-wrapper">
        <div id="network"></div>
      </div>
    `;

    this.container = this.shadow.getElementById('network') as HTMLDivElement;
    this.network = new Network(this.container, { nodes, edges }, NETWORK_OPTIONS);
    this.wireNetworkEvents(this.network);
    applyLayoutMode(this.network);
    updateExplorationStatus();

    const reapplyLayoutMode = () => {
      if (this.network) applyLayoutMode(this.network);
    };
    this.unregisterLayoutSubscriptions = [layoutMode.subscribe(reapplyLayoutMode), physicsConfig.subscribe(reapplyLayoutMode)];
    this.unregisterLayoutSubscriptions.push(activePlaythroughId.subscribe(() => updateExplorationStatus()));
    this.watch((onChange) => subscribeToDataSetChanges(nodes, onChange));
  }

  private wireNetworkEvents(network: Network): void {
    network.on('selectNode', (params: { nodes: number[] }) => {
      selectNode(params.nodes[0]!);
    });

    network.on('selectEdge', (params: { nodes: number[] }) => {
      if (params.nodes.length > 0) return;
      const selectedId = selectedNodeId.get();
      if (selectedId != null && nodes.get(selectedId)) {
        network.selectNodes([selectedId]);
      } else {
        network.unselectAll();
      }
    });

    network.on('dragEnd', (params: { nodes: number[] }) => {
      if (layoutMode.get() !== 'manual') return;
      const gridSize = physicsConfig.get().manual.gridSize;
      const positions = network.getPositions(params.nodes);
      const updates = params.nodes.map((nodeId) => {
        const snappedX = snapToGrid(positions[nodeId]!.x, gridSize);
        const snappedY = snapToGrid(positions[nodeId]!.y, gridSize);
        network.moveNode(nodeId, snappedX, snappedY);
        return { id: nodeId, x: snappedX, y: snappedY };
      });
      nodes.update(updates);
    });
  }

  fitView(): void {
    this.network?.fit({ animation: { duration: 400, easingFunction: 'easeInOutQuad' } });
  }

  focusNode(nodeId: number): void {
    this.network?.selectNodes([nodeId]);
    this.network?.focus(nodeId, { scale: 1.0, animation: { duration: 500, easingFunction: 'easeInOutQuad' } });
  }

  setLayoutModeChanged(previousMode: string): void {
    if (!this.network) return;
    if (layoutMode.get() === 'manual' && previousMode !== 'manual') {
      freezeAllNodePositions(this.network);
    }
    applyLayoutMode(this.network);
  }

  resnapForNewGridSize(): void {
    if (this.network && layoutMode.get() === 'manual') snapAllNodePositions(this.network);
  }
}

customElements.define('gt-graph-view', GraphViewElement);
