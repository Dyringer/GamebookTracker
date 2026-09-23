import { Signal } from './signal';
import type { LayoutMode, PhysicsConfig, UiSettings } from '../types';

export function createDefaultUiSettings(): UiSettings {
  return { showNote: true, showStats: true, showInventory: true, showCopyFrom: true, showFindings: true, showDice: true, combatEnabled: false };
}

const SPREAD_PRESETS: ReadonlyArray<{ gravitationalConstant: number; springLength: number; springConstant: number }> = [
  { gravitationalConstant: -20, springLength: 40, springConstant: 0.3 },
  { gravitationalConstant: -30, springLength: 55, springConstant: 0.25 },
  { gravitationalConstant: -40, springLength: 70, springConstant: 0.22 },
  { gravitationalConstant: -50, springLength: 85, springConstant: 0.2 },
  { gravitationalConstant: -60, springLength: 100, springConstant: 0.18 },
  { gravitationalConstant: -75, springLength: 115, springConstant: 0.16 },
  { gravitationalConstant: -90, springLength: 130, springConstant: 0.14 },
  { gravitationalConstant: -105, springLength: 150, springConstant: 0.12 },
  { gravitationalConstant: -125, springLength: 175, springConstant: 0.1 },
  { gravitationalConstant: -150, springLength: 200, springConstant: 0.08 },
];

export function resolveSpreadPreset(level: number): Omit<PhysicsConfig['auto'], 'centralGravity'> {
  const preset = SPREAD_PRESETS[Math.min(Math.max(Math.round(level), 1), SPREAD_PRESETS.length) - 1]!;
  return { spreadLevel: level, ...preset };
}

export function createDefaultPhysicsConfig(): PhysicsConfig {
  return {
    auto: { centralGravity: 0.01, ...resolveSpreadPreset(5) },
    hierarchical: { direction: 'LR', sortMethod: 'directed', levelSeparation: 150, nodeSpacing: 100 },
    manual: { gridSize: 40, avoidOverlap: true },
  };
}

export const uiSettings = new Signal<UiSettings>(createDefaultUiSettings());
export const layoutMode = new Signal<LayoutMode>('auto');
export const physicsConfig = new Signal<PhysicsConfig>(createDefaultPhysicsConfig());

export function setUiSetting<K extends keyof UiSettings>(key: K, value: UiSettings[K]): void {
  uiSettings.update((current) => ({ ...current, [key]: value }));
}

export function setLayoutMode(mode: LayoutMode): void {
  layoutMode.set(mode);
}

export function applySpreadPreset(level: number): void {
  physicsConfig.update((current) => ({
    ...current,
    auto: { ...current.auto, ...resolveSpreadPreset(level) },
  }));
}

export function setAutoCentralGravity(centralGravity: number): void {
  physicsConfig.update((current) => ({ ...current, auto: { ...current.auto, centralGravity } }));
}

export function setHierarchicalConfig(patch: Partial<PhysicsConfig['hierarchical']>): void {
  physicsConfig.update((current) => ({ ...current, hierarchical: { ...current.hierarchical, ...patch } }));
}

export function setManualConfig(patch: Partial<PhysicsConfig['manual']>): void {
  physicsConfig.update((current) => ({ ...current, manual: { ...current.manual, ...patch } }));
}

export function mergePhysicsConfig(saved: Partial<PhysicsConfig> | undefined): PhysicsConfig {
  const defaults = createDefaultPhysicsConfig();
  if (!saved) return defaults;

  const savedAuto = saved.auto;
  const auto = {
    ...defaults.auto,
    ...(typeof savedAuto?.spreadLevel === 'number' ? resolveSpreadPreset(savedAuto.spreadLevel) : null),
    ...(typeof savedAuto?.centralGravity === 'number' ? { centralGravity: savedAuto.centralGravity } : null),
  };

  return {
    auto,
    hierarchical: { ...defaults.hierarchical, ...saved.hierarchical },
    manual: { ...defaults.manual, ...saved.manual },
  };
}

export function resetUiState(next: { uiSettings: UiSettings; layoutMode: LayoutMode; physicsConfig: PhysicsConfig }): void {
  uiSettings.set(next.uiSettings);
  layoutMode.set(next.layoutMode);
  physicsConfig.set(next.physicsConfig);
}
