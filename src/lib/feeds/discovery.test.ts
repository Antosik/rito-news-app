import { expect, it } from 'vitest';
import { GET as getCatalog } from '../../routes/feeds/catalog.json/+server';
import { GET as getGuide } from '../../routes/llms.txt/+server';
import { catalog } from './catalog';

it('publishes the full set of subscription addresses with the original locale and region codes', async () => {
  const response = getCatalog();
  expect(response.headers.get('content-type')).toContain('application/json');
  const directory = await response.json();
  expect(directory.version).toBe(1);
  expect(directory.formats).toEqual({
    rss: 'RSS',
    atom: 'Atom',
    jsonfeed: 'JSON Feed',
    json: 'Raw JSON',
  });
  expect(directory.feeds.map(({ id }: { id: string }) => id).sort()).toEqual(
    Object.keys(catalog).sort(),
  );
  for (const { id, page, variants } of directory.feeds) {
    expect(page).toBe(`https://rito.news/feeds/${id}`);
    const [game, kind] = id.split('/');
    const locales: Record<string, string[]> = {};
    for (const { locale, region, urls } of variants) {
      (locales[region] ??= []).push(locale);
      const base = `https://data.rito.news/${game}/${locale}/${kind}${region ? `.${region}` : ''}`;
      expect(urls).toEqual({
        rss: `${base}.rss`,
        atom: `${base}.atom`,
        jsonfeed: `${base}.jsonfeed`,
        json: `${base}.json`,
      });
    }
    const entry = catalog[id];
    expect(locales).toEqual(Array.isArray(entry) ? { null: entry } : entry);
  }
});

it('links the guide to the public catalog and valid examples of each format', async () => {
  const response = getGuide();
  expect(response.headers.get('content-type')).toContain('text/plain');
  const guide = await response.text();
  expect(guide).toContain('(https://rito.news/feeds/catalog.json)');
  const examples = guide.match(/https:\/\/data\.rito\.news\/[^)]+/g) ?? [];
  const directory = await getCatalog().json();
  const urls = new Set<string>();
  for (const { variants } of directory.feeds) {
    for (const variant of variants) {
      for (const url of Object.values<string>(variant.urls)) urls.add(url);
    }
  }
  for (const example of examples) expect(urls.has(example), example).toBe(true);
  expect(new Set(examples.map((url) => url.split('.').at(-1)))).toEqual(
    new Set(Object.keys(directory.formats)),
  );
});
