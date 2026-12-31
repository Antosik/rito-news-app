import { describe, expect, it } from 'vitest';

import type { Article } from '#lib/api/feeds.ts';
import { coverImage, groupStories, type StoryEntry } from '#lib/reader/stories.ts';
import { Source } from '#lib/types/sources.ts';

const original: Article = {
  date: '2026-12-29T11:00:00Z',
  title: 'Season update',
  url: 'https://www.leagueoflegends.com/en-us/news/game-updates/season/',
  description: 'First description',
  image: '',
  category: 'Game updates',
  tags: ['Patch'],
};
const alternate = 'https://www.leagueoflegends.com/news/game-updates/season';

function entry(
  source: Source,
  article: Partial<Article> = {},
  fields: Partial<Omit<StoryEntry, 'article' | 'source'>> = {},
): StoryEntry {
  return {
    source,
    locale: 'en-us',
    english: false,
    pending: false,
    ...fields,
    article: { ...original, ...article },
  };
}

const group = (...entries: StoryEntry[]) =>
  groupStories(entries, (source) =>
    source === Source.LOL_ESPORTS ? 'LoL Esports' : 'League of Legends',
  );

describe('reader story groups', () => {
  it('keeps both original links and both sources’ searchable text', () => {
    const stories = group(
      entry(Source.LOL),
      entry(Source.LOL_ESPORTS, {
        date: '2026-12-29T12:00:00+01:00',
        title: ' Season \n update ',
        url: alternate,
        description: 'Second description',
        tags: ['Playoffs'],
      }),
    );
    expect(stories).toHaveLength(1);
    expect(stories[0]).toMatchObject({
      title: 'Season update',
      links: [
        { source: Source.LOL, url: original.url },
        { source: Source.LOL_ESPORTS, url: alternate },
      ],
    });
    for (const query of [
      'first description',
      'patch',
      'league of legends',
      'second description',
      'playoffs',
      'lol_esports',
      'lol esports',
    ]) {
      expect(stories[0]?.searchText).toContain(query);
    }
  });

  it.each<[string, Partial<Article>]>([
    ['timestamp', { date: '2026-12-29T11:01:00Z' }],
    ['title', { title: 'Season Update' }],
    ['host', { url: 'https://lolesports.com/news/game-updates/season' }],
    ['path', { url: 'https://www.leagueoflegends.com/news/game-updates/another-season' }],
    ['query', { url: `${alternate}?id=2` }],
    ['fragment', { url: `${alternate}#playoffs` }],
  ])('does not merge a different %s', (_dimension, patch) => {
    expect(
      group(entry(Source.LOL), entry(Source.LOL_ESPORTS, { url: alternate, ...patch })),
    ).toHaveLength(2);
  });

  it('does not merge different publication locales', () => {
    expect(
      group(entry(Source.LOL), entry(Source.LOL_ESPORTS, { url: alternate }, { locale: 'en-gb' })),
    ).toHaveLength(2);
  });

  it('deduplicates repeated links but keeps ambiguous variants separate', () => {
    const first = entry(Source.LOL);
    const stories = group(first, first, entry(Source.LOL_ESPORTS, { url: alternate }));
    expect(stories).toHaveLength(1);
    expect(stories[0]?.links).toHaveLength(2);
    expect(
      group(first, entry(Source.LOL, { url: alternate }), entry(Source.LOL_ESPORTS)),
    ).toHaveLength(3);
  });

  it('adds a matching refreshed link without making the existing story pending', () => {
    const known = entry(Source.LOL_ESPORTS, { url: alternate });
    const refreshed = entry(Source.LOL, {}, { pending: true });
    const stories = group(
      refreshed,
      known,
      entry(
        Source.VAL,
        {
          date: '2026-12-30T11:00:00Z',
          url: 'https://playvalorant.com/en-us/news/game-updates/season',
        },
        { pending: true },
      ),
    );
    expect(stories.map(({ pending, source }) => ({ pending, source }))).toEqual([
      { pending: true, source: Source.VAL },
      { pending: false, source: Source.LOL_ESPORTS },
    ]);
    expect(stories[1]?.key).toBe(group(known)[0]?.key);
    expect(stories[1]?.links).toHaveLength(2);
  });

  it('ignores malformed dates, empty titles and unsafe links', () => {
    expect(
      group(
        entry(Source.LOL, { date: 'not a date' }),
        entry(Source.LOL, { title: '   ' }),
        entry(Source.LOL, { url: 'javascript:alert(1)' }),
        entry(Source.LOL, { url: '/relative' }),
      ),
    ).toEqual([]);
  });
});

describe('reader covers', () => {
  it.each(['cmsassets.rgpub.io', 'cdn.sanity.io'])(
    'resizes images from %s and keeps the original',
    (host) => {
      const original = `https://${host}/cover.png?rect=1,2,3,4&w=1920&fm=png`;
      const image = coverImage(original);
      expect(image?.original).toBe(original);
      const params = new URL(image!.resized).searchParams;
      expect(Object.fromEntries(params)).toEqual({ rect: '1,2,3,4', w: '768', fm: 'webp' });
    },
  );

  it('leaves other hosts alone and ignores non-web URLs', () => {
    const image = 'https://cmsassets.rgpub.io.example.com/cover.jpg';
    expect(coverImage(image)).toEqual({ original: image, resized: image });
    expect(coverImage('data:image/svg+xml,test')).toBeUndefined();
  });
});
