if (typeof vis === 'undefined') {
    document.body.innerHTML =
        '<div style="padding:24px;color:#fff;font-family:system-ui,sans-serif;">' +
        '⚠️ Nie udało się wczytać biblioteki <strong>vis-network</strong> (sprawdź połączenie internetowe).<br>' +
        '⚠️ Failed to load the <strong>vis-network</strong> library (check your internet connection).' +
        '</div>';
    throw new Error('vis-network nie został załadowany / vis-network failed to load.');
}
const COLORS = {
    unexplored: { background: '#181818', border: '#2c2c2c' },
    explored:   { background: '#424242', border: '#757575' },
    start:      { background: '#0288d1', border: '#01579b' },
    success:    { background: '#2e7d32', border: '#1b5e20' },
    death:      { background: '#c62828', border: '#b71c1c' },
    special:    { background: '#fbc02d', border: '#f57f17' }
};

const FONT_BY_STATUS = {
    unexplored: '#666',
    explored: '#fff',
    start: '#fff',
    success: '#fff',
    death: '#fff',
    special: '#000'
};

const EDGE_COLOR_DEFAULT = '#444';
const EDGE_COLOR_PATH = '#29b6f6';

const START_NODE_ID = 1;

const NETWORK_OPTIONS = {
    nodes: {
        shape: 'box',
        margin: 6,
        font: { size: 11, face: 'system-ui' },
        borderWidth: 1.5,
        shapeProperties: { borderRadius: 4 }
    },
    edges: {
        arrows: 'to',
        smooth: { type: 'continuous', roundness: 0.15 },
        color: EDGE_COLOR_DEFAULT,
        width: 1
    },
    layout: {
        hierarchical: { enabled: false }
    },
    interaction: {
        selectConnectedEdges: false
    },
    physics: {
        enabled: true,
        solver: 'forceAtlas2Based',
        forceAtlas2Based: {
            gravitationalConstant: -50,
            centralGravity: 0.01,
            springLength: 100,
            springConstant: 0.15,
            avoidOverlap: 1
        },
        stabilization: {
            enabled: true,
            iterations: 250
        }
    }
};

function createStartNode() {
    return { id: START_NODE_ID, label: `${START_NODE_ID}\n[${t('node.label.start')}]`, status: 'start', color: COLORS.start, font: { color: FONT_BY_STATUS.start } };
}

function createDefaultPlayerItems() {
    return [
        { id: 1, name: t('item.defaultHp'), value: 10 },
        { id: 2, name: t('item.defaultGold'), value: 0 },
        { id: 3, name: t('item.defaultKeys'), value: 0 }
    ];
}

const SPREAD_PRESETS = [
    { gravitationalConstant: -20,  springLength: 40,  springConstant: 0.30 },
    { gravitationalConstant: -30,  springLength: 55,  springConstant: 0.25 },
    { gravitationalConstant: -40,  springLength: 70,  springConstant: 0.22 },
    { gravitationalConstant: -50,  springLength: 85,  springConstant: 0.20 },
    { gravitationalConstant: -60,  springLength: 100, springConstant: 0.18 },
    { gravitationalConstant: -75,  springLength: 115, springConstant: 0.16 },
    { gravitationalConstant: -90,  springLength: 130, springConstant: 0.14 },
    { gravitationalConstant: -105, springLength: 150, springConstant: 0.12 },
    { gravitationalConstant: -125, springLength: 175, springConstant: 0.10 },
    { gravitationalConstant: -150, springLength: 200, springConstant: 0.08 }
];

function resolveSpreadPreset(auto, level) {
    const preset = SPREAD_PRESETS[level - 1];
    auto.spreadLevel = level;
    auto.gravitationalConstant = preset.gravitationalConstant;
    auto.springLength = preset.springLength;
    auto.springConstant = preset.springConstant;
}

function applySpreadPreset(level) {
    resolveSpreadPreset(physicsConfig.auto, level);
}

function createDefaultUiSettings() {
    return { showNote: true, showInventory: true, showDice: true, showCombat: false };
}

// Single source of truth for the persisted save shape. Anything that writes a save
// (autosave, new game, import) must go through one of these two so a new field can't
// be added in one call site and forgotten in another.
function buildSaveObject(overrides) {
    return {
        gameTitle: defaultGameTitle(),
        nodes: nodes.get(),
        edges: edges.get(),
        uiSettings: uiSettings,
        layoutMode: layoutMode,
        physicsConfig: physicsConfig,
        ...overrides
    };
}

// Same shape as buildSaveObject, but for a brand-new game that has no live state yet.
function buildFreshSaveObject(title) {
    return {
        gameTitle: (title || '').trim() || t('menu.defaultNewGameTitle'),
        nodes: [createStartNode()],
        edges: [],
        uiSettings: createDefaultUiSettings(),
        layoutMode: 'auto',
        physicsConfig: createDefaultPhysicsConfig()
    };
}

function createDefaultPhysicsConfig() {
    const auto = { centralGravity: 0.01 };
    resolveSpreadPreset(auto, 5);
    return {
        auto: auto,
        hierarchical: { direction: 'LR', sortMethod: 'directed', levelSeparation: 150, nodeSpacing: 100 },
        manual: { gridSize: 40, avoidOverlap: true }
    };
}

let nodes = new vis.DataSet([createStartNode()]);
let edges = new vis.DataSet([]);
let selectedNodeId = START_NODE_ID;

let playerItems = createDefaultPlayerItems();
let uiSettings = createDefaultUiSettings();
let layoutMode = 'auto';
let physicsConfig = createDefaultPhysicsConfig();

const networkContainer = document.getElementById('network');
const network = new vis.Network(networkContainer, { nodes, edges }, NETWORK_OPTIONS);
