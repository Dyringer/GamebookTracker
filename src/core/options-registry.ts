export type OptionKind = 'toggle' | 'select' | 'slider';

interface OptionDescriptorBase<T> {
  key: string;
  kind: OptionKind;
  labelKey: string;
  order: number;
  get: () => T;
  set: (value: T) => void;
  visibleWhen?: () => boolean;
}

export interface ToggleOptionDescriptor extends OptionDescriptorBase<boolean> {
  kind: 'toggle';
  isModuleToggle?: boolean;
  children?: OptionDescriptor[];
}

export interface SelectOptionDescriptor extends OptionDescriptorBase<string> {
  kind: 'select';
  choices: Array<{ value: string; labelKey: string }> | (() => Array<{ value: string; labelKey: string }>);
}

export interface SliderOptionDescriptor extends OptionDescriptorBase<number> {
  kind: 'slider';
  min: number;
  max: number;
  step: number;
  hintKey?: string;
}

export type OptionDescriptor = ToggleOptionDescriptor | SelectOptionDescriptor | SliderOptionDescriptor;

export interface OptionGroup {
  moduleId: string;
  labelKey: string;
  descriptors: OptionDescriptor[];
}

const groups = new Map<string, OptionGroup>();
const changeListeners = new Set<() => void>();

export function registerOptions(moduleId: string, labelKey: string, descriptors: OptionDescriptor[]): void {
  const sorted = [...descriptors].sort((a, b) => a.order - b.order);
  groups.set(moduleId, { moduleId, labelKey, descriptors: sorted });
  for (const listener of changeListeners) listener();
}

export function getOptionGroups(): OptionGroup[] {
  return [...groups.values()];
}

export function onOptionsRegistryChange(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => changeListeners.delete(listener);
}
