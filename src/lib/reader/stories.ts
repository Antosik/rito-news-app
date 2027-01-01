import type { Article } from '../api/feeds';
import type { Source } from '../types/sources';

export interface StoryEntry {
  article: Article;
  source: Source;
  locale: string;
  english: boolean;
  pending: boolean;
}

export interface StoryLink {
  source: Source;
  url: string;
  english: boolean;
}

export interface Story extends Article {
  key: string;
  source: Source;
  locale: string;
  links: StoryLink[];
  searchText: string;
  pending: boolean;
}

function webUrl(value: string) {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

function articleTitle(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

export function groupStories(
  entries: StoryEntry[],
  sourceName: (source: Source) => string,
): Story[] {
  type Item = { entry: StoryEntry; title: string; url: URL; timestamp: number };
  const groups = new Map<string, Item[]>();

  for (const entry of entries) {
    const { article, locale } = entry;
    const title = articleTitle(article.title);
    const timestamp = Date.parse(article.date);
    const url = webUrl(article.url);
    if (!title || !Number.isFinite(timestamp) || !url) continue;
    const path = url.pathname.replace(/^\/[a-z]{2}-[a-z]{2}(?=\/news\/)/i, '').replace(/\/$/, '');
    const key = JSON.stringify([locale, timestamp, title, url.host, path, url.search, url.hash]);
    const group = groups.get(key);
    const item = { entry, title, url, timestamp };
    if (group) group.push(item);
    else groups.set(key, [item]);
  }

  function makeStory(key: string, first: Item, items: Item[]): Story {
    const links = items.map(({ entry }) => ({
      source: entry.source,
      url: entry.article.url,
      english: entry.english,
    }));
    const searchText = items
      .flatMap(({ entry, title }) => {
        const { description, category, categories = [], tags } = entry.article;
        return [
          title,
          description,
          category,
          ...categories,
          ...tags,
          entry.source,
          sourceName(entry.source),
        ];
      })
      .join(' ')
      .toLocaleLowerCase();
    return {
      ...first.entry.article,
      key,
      title: first.title,
      source: first.entry.source,
      locale: first.entry.locale,
      pending: items.every(({ entry }) => entry.pending),
      links,
      searchText,
    };
  }

  const stories: { story: Story; timestamp: number }[] = [];
  for (const [key, items] of groups) {
    const unique = new Map<string, Item>();
    for (const item of items) {
      const linkKey = JSON.stringify([item.entry.source, item.url.href]);
      const known = unique.get(linkKey);
      if (!known || (known.entry.pending && !item.entry.pending)) unique.set(linkKey, item);
    }
    const links = [...unique.values()];

    // Two different URLs from one source make it ambiguous which copy the other source matches.
    if (new Set(links.map(({ entry }) => entry.source)).size !== links.length) {
      for (const [linkKey, item] of unique) {
        stories.push({
          story: makeStory(JSON.stringify([key, linkKey]), item, [item]),
          timestamp: item.timestamp,
        });
      }
      continue;
    }
    const first = links.find(({ entry }) => !entry.pending) ?? links[0]!;
    stories.push({ story: makeStory(key, first, links), timestamp: first.timestamp });
  }
  return stories.sort((a, b) => b.timestamp - a.timestamp).map(({ story }) => story);
}

export function coverImage(value: string): { original: string; resized: string } | undefined {
  const url = webUrl(value);
  if (!url) return;
  const original = url.href;
  if (url.hostname === 'cmsassets.rgpub.io' || url.hostname === 'cdn.sanity.io') {
    url.searchParams.set('w', '768');
    url.searchParams.set('fm', 'webp');
  }
  return { original, resized: url.href };
}

const officialHosts = new Set([
  'wildrift.leagueoflegends.com',
  'leagueoflegends.com',
  'teamfighttactics.leagueoflegends.com',
  'playvalorant.com',
  'playruneterra.com',
  'riotgames.com',
  'valorantesports.com',
  'lolesports.com',
]);

export function storyDestination(value: string) {
  const host = webUrl(value)?.hostname.replace(/^www\./, '') ?? '';
  if (officialHosts.has(host)) return '';
  if (host === 'youtube.com' || host === 'youtu.be') return 'YouTube';
  return host;
}
