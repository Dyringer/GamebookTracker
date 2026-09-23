import type { Options } from 'vis-network/standalone';

export const EDGE_COLOR_DEFAULT = '#444';
export const EDGE_COLOR_PATH = '#29b6f6';
export const EDGE_COLOR_OUTGOING = '#fbc02d';

export const NETWORK_OPTIONS: Options = {
  nodes: {
    shape: 'box',
    margin: { top: 6, right: 6, bottom: 6, left: 6 },
    font: { size: 11, face: 'system-ui' },
    borderWidth: 1.5,
    borderWidthSelected: 1.5,
    shapeProperties: { borderRadius: 4 },
  },
  edges: {
    arrows: 'to',
    smooth: { enabled: true, type: 'continuous', roundness: 0.15 },
    color: EDGE_COLOR_DEFAULT,
    width: 1,
  },
  layout: {
    hierarchical: { enabled: false },
  },
  interaction: {
    selectConnectedEdges: false,
  },
  physics: {
    enabled: true,
    solver: 'forceAtlas2Based',
    forceAtlas2Based: {
      gravitationalConstant: -50,
      centralGravity: 0.01,
      springLength: 100,
      springConstant: 0.15,
      avoidOverlap: 1,
      damping: 0.8,
    },
    stabilization: {
      enabled: true,
      iterations: 250,
    },
  },
};
