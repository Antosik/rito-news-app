import data from './catalog.json';

export const catalog: Record<string, string[] | Record<string, string[]>> = data;

export const formats = {
  rss: 'RSS',
  atom: 'Atom',
  jsonfeed: 'JSON Feed',
  json: 'JSON',
} as const;

function getOwn<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

export function feedUrl(id: string, locale: string, region = '', format = 'rss'): string {
  const entry = getOwn(catalog, id);
  if (!entry || !Object.hasOwn(formats, format)) return '';
  if (region && Array.isArray(entry)) return '';

  const locales = Array.isArray(entry) ? entry : getOwn(entry, region);
  if (!locales?.includes(locale)) return '';

  const [game, type] = id.split('/');
  return `https://data.rito.news/${game}/${locale}/${type}${region ? `.${region}` : ''}.${format}`;
}

export function getLocales(id: string, regions: string[] = []): string[] {
  const entry = getOwn(catalog, id);
  if (!entry) return [];
  if (Array.isArray(entry)) return [...entry];

  const locales = [...new Set(Object.values(entry).flat())];
  return locales.filter((locale) =>
    regions.every((region) => getOwn(entry, region)?.includes(locale)),
  );
}

export function getRegions(id: string): string[] {
  const entry = getOwn(catalog, id);
  return !entry || Array.isArray(entry) ? [] : Object.keys(entry);
}
