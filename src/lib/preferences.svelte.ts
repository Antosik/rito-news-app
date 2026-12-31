import { sourceIds, type UI } from './labels.ts';
import { Locale } from './types/locale.ts';

export type Theme = 'system' | 'light' | 'dark';

export const prefs = $state({
  ready: false,
  ui: 'en' as UI,
  locale: 'en-us',
  theme: 'system' as Theme,
  sources: [...sourceIds],
  view: 'list' as 'list' | 'cards',
});

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function parseLocale(value: string | null) {
  return Object.values(Locale).find((code) => code === value?.toLowerCase().replace('_', '-'));
}

export function parseTheme(value: string | null): Theme {
  return value === 'dark' || value === 'light' ? value : 'system';
}

export function initPreferences(url: URL) {
  const query = url.searchParams;
  const requested = url.pathname.startsWith('/feeds/') ? null : query.get('locale');
  prefs.locale = parseLocale(requested) ?? parseLocale(read('locale')) ?? 'en-us';
  const ui = query.get('ui') ?? read('uiLocale');
  prefs.ui = ui === 'en' || ui === 'ru' ? ui : prefs.locale === 'ru-ru' ? 'ru' : 'en';
  prefs.theme = parseTheme(read('theme'));
  prefs.view = read('viewMode') === 'cards' ? 'cards' : 'list';
  const saved = read('sources')?.split(',') ?? [];
  const selected = sourceIds.filter((id) => saved.includes(id));
  prefs.sources = selected.length ? selected : [...sourceIds];
  prefs.ready = true;
}

export function savePreference(key: string, value: string) {
  if (!prefs.ready) return;
  try {
    if (read(key) !== value) localStorage.setItem(key, value);
  } catch {
    // Keep in-memory preferences if storage is blocked or full.
  }
}
