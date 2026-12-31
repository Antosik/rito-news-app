import { SvelteMap } from 'svelte/reactivity';
import { catalog } from '#lib/feeds/catalog.ts';
import * as m from '#lib/paraglide/messages.js';

export const gameOrder = ['lol', 'val', 'wr', 'lor', 'riotgames', 'tft'] as const;
export const kinds = ['news', 'esports', 'status', 'jobs'] as const;

export type FeedGame = (typeof gameOrder)[number];
export type FeedKind = (typeof kinds)[number];

export const feedEntries = gameOrder.flatMap((game) =>
  kinds.filter((kind) => Object.hasOwn(catalog, `${game}/${kind}`)).map((kind) => ({ game, kind })),
);

export const kindLabels = {
  news: m.feeds_news,
  esports: m.feeds_esports,
  status: m.feeds_status,
  jobs: m.feeds_jobs,
};

export const regionNames: Readonly<Record<string, string>> = {
  br: 'Brazil',
  eune: 'EU Nordic & East',
  euw: 'EU West',
  jp: 'Japan',
  kr: 'Korea',
  lan: 'Latin America North',
  las: 'Latin America South',
  me: 'Middle East',
  na: 'North America',
  oce: 'Oceania',
  pbe: 'Public Beta Environment',
  ph: 'Philippines · legacy',
  ru: 'Russia',
  sg: 'Southeast Asia',
  tw: 'Taiwan, Hong Kong, Macao',
  th: 'Thailand · legacy',
  tr: 'Turkey',
  vn: 'Vietnam',
  ap: 'Asia Pacific',
  eu: 'Europe',
  latam: 'Latin America',
  americas: 'Americas',
  apac: 'Asia Pacific',
  europe: 'Europe',
  mei: 'Middle East & India',
  sea: 'Southeast Asia',
};

const officialNews = {
  lol: 'https://www.leagueoflegends.com/en-us/news/',
  val: 'https://playvalorant.com/en-us/news/',
  wr: 'https://wildrift.leagueoflegends.com/en-us/news/',
  tft: 'https://teamfighttactics.leagueoflegends.com/en-us/news/',
  lor: 'https://playruneterra.com/en-us/news/',
  riotgames: 'https://www.riotgames.com/en/news',
};

export function officialSource(game: FeedGame, kind: FeedKind): string {
  switch (kind) {
    case 'status':
      return `https://status.riotgames.com/${game}`;
    case 'esports':
      return game === 'lol' ? 'https://lolesports.com/' : 'https://valorantesports.com/';
    case 'jobs':
      return 'https://www.riotgames.com/en/work-with-us';
    case 'news':
      return officialNews[game];
  }
}

export const lastQueries = new SvelteMap<string, string>();

export function matches(text: string, query: string): boolean {
  return text.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
}
