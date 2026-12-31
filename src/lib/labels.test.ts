import { expect, it } from 'vitest';
import { catalog, getLocales } from './feeds/catalog';
import { languageName, publicationLocale, sourceFeed, sourceIds } from './labels';
import { Locale } from './types/locale';
import { Source } from './types/sources';

it('keeps saved source IDs linked to their original feeds', () => {
  const feeds = Object.fromEntries(sourceIds.map((id) => [id, sourceFeed(id)]));
  expect(feeds).toMatchObject({
    lol: 'lol/news',
    lol_esports: 'lol/esports',
    val: 'val/news',
    val_esports: 'val/esports',
    tft: 'tft/news',
    wr: 'wr/news',
    lor: 'lor/news',
    riotgames: 'riotgames/news',
  });
});

it('lets readers select every game publication language and labels all feed languages', () => {
  const locales = Object.values(Locale);
  for (const source of sourceIds) {
    if (source === Source.RIOTGAMES) continue;
    const feed = sourceFeed(source);
    for (const code of getLocales(feed)) {
      expect(locales).toContain(code);
      expect(publicationLocale(feed, code)).toBe(code);
    }
  }
  for (const id of Object.keys(catalog)) {
    for (const locale of getLocales(id)) expect(languageName(locale)).not.toBe(locale);
  }
});

it('uses corporate aliases only for Riot feeds and never silently switches to English', () => {
  expect(publicationLocale('riotgames/news', 'es-mx')).toBe('es-419');
  expect(publicationLocale('riotgames/jobs', 'zh-my')).toBe('zh-hant');
  expect(publicationLocale('riotgames/jobs', 'en-gb')).toBe('en');
  expect(publicationLocale('lol/news', 'en-gb')).toBe('en-gb');
  expect(publicationLocale('riotgames/news', 'ar-ae')).toBe('');
  expect(publicationLocale('lol/esports', 'en-pl')).toBe('');
});
