import { games, type UI } from './labels.ts';
import * as m from './paraglide/messages.js';
import { siteOrigin } from './site.ts';
import { feedEntries, kindLabels } from './subscriptions/catalog.ts';

const feedMessages = {
  news: { title: m.feeds_title_news, description: m.feeds_meta_news },
  esports: { title: m.feeds_title_esports, description: m.feeds_meta_esports },
  status: { title: m.feeds_title_status, description: m.feeds_meta_status },
  jobs: { title: m.feeds_title_jobs, description: m.feeds_meta_jobs },
};

function pageContent(path: string, locale: UI) {
  const options = { locale };
  if (path === '/') {
    return {
      name: m.reader_meta_title({}, options),
      description: m.reader_meta_description({}, options),
      image: 'news',
      schema: {
        '@type': 'WebSite',
        name: 'rito.news',
        mainEntity: {
          '@type': 'WebApplication',
          name: 'rito.news',
          url: `${siteOrigin}/`,
          applicationCategory: 'NewsApplication',
          operatingSystem: 'Any',
        },
      },
    };
  }
  if (path === '/jobs') {
    return {
      name: m.jobs_meta_title({}, options),
      description: m.jobs_meta_description({}, options),
      image: 'jobs',
      schema: { '@type': 'CollectionPage' },
    };
  }
  if (path === '/feeds') {
    return {
      name: m.feeds_meta_title({}, options),
      description: m.feeds_meta_description({}, options),
      image: 'feeds',
      schema: {
        '@type': 'CollectionPage',
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: feedEntries.map(({ game, kind }, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: `${kindLabels[kind]({}, options)} · ${games[game]}`,
            url: `${siteOrigin}/feeds/${game}/${kind}`,
          })),
        },
      },
    };
  }

  const entry = feedEntries.find(({ game, kind }) => path === `/feeds/${game}/${kind}`);
  if (!entry) return;
  const { game, kind } = entry;
  const messages = feedMessages[kind];
  const name = messages.title({ game: games[game] }, options);
  return {
    name,
    description: messages.description({ game: games[game] }, options),
    image: game,
    schema: {
      '@type': 'WebPage',
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: m.nav_feeds({}, options),
            item: `${siteOrigin}/feeds`,
          },
          { '@type': 'ListItem', position: 2, name, item: `${siteOrigin}${path}` },
        ],
      },
    },
  };
}

export function pageMetadata(path: string, locale: UI) {
  const content = pageContent(path, locale);
  if (!content) return;
  const { name, description, schema } = content;
  const url = `${siteOrigin}${path}`;
  const image = `${siteOrigin}/social/${content.image}.jpg`;
  const game = games[content.image];
  const title = `${name} · rito.news`;
  const data = {
    '@context': 'https://schema.org',
    name,
    url,
    description,
    image,
    inLanguage: locale,
    ...schema,
  };
  return {
    title,
    description,
    url,
    image,
    imageAlt: game ? `${game} RSS feeds · rito.news` : title,
    // Keep HTML end tags out of the JSON-LD script, including in translations.
    jsonLd: JSON.stringify(data).replaceAll('<', '\\u003c'),
  };
}
