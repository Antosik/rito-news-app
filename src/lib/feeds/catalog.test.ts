import { describe, expect, it } from 'vitest';
import { catalog, feedUrl, formats, getLocales, getRegions } from './catalog';

describe('feed catalog', () => {
  it('lists status regions, including legacy codes', () => {
    expect(getRegions('lol/status').sort()).toEqual([
      'br',
      'eune',
      'euw',
      'jp',
      'kr',
      'lan',
      'las',
      'me',
      'na',
      'oce',
      'pbe',
      'ph',
      'ru',
      'sg',
      'th',
      'tr',
      'tw',
      'vn',
    ]);
    expect(getLocales('lol/status', ['ph']).sort()).toEqual(['en-ph', 'en-us']);
    expect(getLocales('lol/status', ['th'])).toEqual(['en-us', 'th-th']);
    expect(getRegions('lol/news')).toEqual([]);
    expect(getRegions('unknown')).toEqual([]);
  });

  it('returns the union or intersection of status locales', () => {
    const regions = getRegions('lol/status');
    const union = new Set(regions.flatMap((region) => getLocales('lol/status', [region])));
    expect(new Set(getLocales('lol/status'))).toEqual(union);
    expect(getLocales('lol/status', [])).toEqual(getLocales('lol/status'));
    expect(getLocales('lol/status', ['eune', 'euw']).sort()).toEqual(['en-gb', 'en-us']);
    expect(getLocales('lol/status', ['euw', 'invalid'])).toEqual([]);
    expect(getLocales('lol/news', ['euw'])).toEqual(catalog['lol/news']);
    expect(getLocales('unknown')).toEqual([]);
  });
});

describe('feedUrl', () => {
  it('preserves public subscription paths, including legacy locale and server codes', () => {
    expect(feedUrl('lol/news', 'en-pl')).toBe('https://data.rito.news/lol/en-pl/news.rss');
    const subscriptions = [
      ['lol/esports', 'el-gr', '', 'atom', 'lol/el-gr/esports.atom'],
      ['lol/status', 'en-gb', 'euw', 'rss', 'lol/en-gb/status.euw.rss'],
      ['lol/status', 'cs-cz', 'eune', 'jsonfeed', 'lol/cs-cz/status.eune.jsonfeed'],
      ['lor/news', 'en-sg', '', 'rss', 'lor/en-sg/news.rss'],
      ['lor/status', 'es-mx', 'americas', 'json', 'lor/es-mx/status.americas.json'],
      ['riotgames/jobs', 'es-419', '', 'atom', 'riotgames/es-419/jobs.atom'],
      ['riotgames/news', 'zh-hant', '', 'rss', 'riotgames/zh-hant/news.rss'],
      ['tft/news', 'en-ph', '', 'rss', 'tft/en-ph/news.rss'],
      ['val/esports', 'en-us', '', 'json', 'val/en-us/esports.json'],
      ['val/news', 'ar-ae', '', 'jsonfeed', 'val/ar-ae/news.jsonfeed'],
      ['val/status', 'pt-br', 'pbe', 'rss', 'val/pt-br/status.pbe.rss'],
      ['wr/news', 'ms-my', '', 'atom', 'wr/ms-my/news.atom'],
      ['wr/status', 'zh-my', 'mei', 'rss', 'wr/zh-my/status.mei.rss'],
    ] as const;
    for (const [id, locale, region, format, path] of subscriptions) {
      expect(feedUrl(id, locale, region, format)).toBe(`https://data.rito.news/${path}`);
    }
  });

  it('gives every subscription and format a distinct, nonempty URL', () => {
    const urls = new Set<string>();
    for (const [id, entry] of Object.entries(catalog)) {
      const groups = Array.isArray(entry) ? [['', entry] as const] : Object.entries(entry);
      for (const [region, locales] of groups) {
        for (const locale of locales) {
          for (const format of Object.keys(formats)) {
            const url = feedUrl(id, locale, region, format);
            expect(url, `${id} ${locale} ${region} ${format}`).not.toBe('');
            expect(urls.has(url), `Duplicate URL: ${url}`).toBe(false);
            urls.add(url);
          }
        }
      }
    }
  });

  it('rejects invalid IDs, locales, regions and formats', () => {
    expect(feedUrl('constructor', 'en-us')).toBe('');
    expect(feedUrl('lol/unknown', 'en-us')).toBe('');
    expect(feedUrl('lol/news', 'en')).toBe('');
    expect(feedUrl('lol/news', 'en-us', 'euw')).toBe('');
    expect(feedUrl('lol/status', 'en-us')).toBe('');
    expect(feedUrl('lol/status', 'en-us', 'EUW')).toBe('');
    expect(feedUrl('lol/status', 'en-us', 'euw1')).toBe('');
    expect(feedUrl('lol/status', 'en-us', 'constructor')).toBe('');
    expect(feedUrl('lol/status', 'pt-br', 'euw')).toBe('');
    expect(feedUrl('lol/status', 'en-us', 'euw', 'RSS')).toBe('');
    expect(feedUrl('lol/status', 'en-us', 'euw', 'toString')).toBe('');
  });
});
