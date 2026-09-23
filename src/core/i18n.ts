import { Signal } from './store/signal';
import { storageGet, storageSet } from './storage/storage';

export type Language = 'pl' | 'en';
export type StringTable = Record<string, string>;

const LANGUAGE_KEY = 'gamebook-tracker-language';
const DEFAULT_LANGUAGE: Language = 'pl';

const LOCALE_BY_LANG: Record<Language, string> = { pl: 'pl-PL', en: 'en-GB' };

const namespaces = new Map<string, Record<Language, StringTable>>();

export const currentLanguage = new Signal<Language>(DEFAULT_LANGUAGE);

export function registerI18nNamespace(moduleId: string, tables: Record<Language, StringTable>): void {
  namespaces.set(moduleId, tables);
}

function lookup(lang: Language, key: string): string | undefined {
  for (const tables of namespaces.values()) {
    const value = tables[lang]?.[key];
    if (value !== undefined) return value;
  }
  return undefined;
}

export function t(key: string, params?: Record<string, string | number>): string {
  let str = lookup(currentLanguage.get(), key) ?? lookup(DEFAULT_LANGUAGE, key);
  if (str === undefined) return key;

  if (params) {
    for (const paramKey of Object.keys(params)) {
      str = str.split(`{${paramKey}}`).join(String(params[paramKey]));
    }
  }
  return str;
}

export function tAllLanguages(key: string): string[] {
  return (['pl', 'en'] as Language[]).map((lang) => lookup(lang, key) ?? key);
}

export function getLocale(): string {
  return LOCALE_BY_LANG[currentLanguage.get()] ?? LOCALE_BY_LANG[DEFAULT_LANGUAGE];
}

export async function initLanguage(): Promise<void> {
  const lang = await storageGet(LANGUAGE_KEY);
  if (lang === 'pl' || lang === 'en') currentLanguage.set(lang);
}

export async function setLanguage(lang: Language): Promise<void> {
  if (lang === currentLanguage.get()) return;
  currentLanguage.set(lang);
  await storageSet(LANGUAGE_KEY, lang);
}
