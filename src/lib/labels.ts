import { getLocales } from './feeds/catalog';
import { LOCALE_TO_RIOTGAMES_LOCALE_MAP, type Locale } from './types/locale';
import type { Source } from './types/sources';

export const games: Record<string, string> = {
  lol: 'League of Legends',
  val: 'VALORANT',
  tft: 'Teamfight Tactics',
  wr: 'Wild Rift',
  lor: 'Legends of Runeterra',
  riotgames: 'Riot Games',
};

export const sourceIds: Source[] = [
  'lol',
  'lol_esports',
  'val',
  'val_esports',
  'tft',
  'wr',
  'lor',
  'riotgames',
];

export function sourceName(id: Source) {
  if (id === 'lol_esports') return 'LoL Esports';
  if (id === 'val_esports') return 'VALORANT Esports';
  return games[id];
}

export function sourceFeed(id: Source) {
  return id.endsWith('_esports') ? id.replace('_', '/') : `${id}/news`;
}

export function publicationLocale(feed: string, locale: string) {
  const code = feed.startsWith('riotgames/')
    ? (LOCALE_TO_RIOTGAMES_LOCALE_MAP[locale as Locale] ?? locale)
    : locale;
  return getLocales(feed).includes(code) ? code : '';
}

const names: Record<Locale, string> = {
  'ru-ru': 'Русский',
  'en-us': 'English (US)',
  'en-gb': 'English (UK)',
  'en-au': 'English (AU)',
  'en-ph': 'English (PH)',
  'en-sg': 'English (SG)',
  'en-pl': 'English (PL)',
  'de-de': 'Deutsch',
  'es-es': 'Español (España)',
  'es-mx': 'Español (LATAM)',
  'fr-fr': 'Français',
  'it-it': 'Italiano',
  'pl-pl': 'Polski',
  'pt-br': 'Português (Brasil)',
  'tr-tr': 'Türkçe',
  'ja-jp': '日本語',
  'ko-kr': '한국어',
  'zh-tw': '繁體中文',
  'zh-my': '简体中文 (MY)',
  'th-th': 'ไทย',
  'vi-vn': 'Tiếng Việt',
  'ms-my': 'Bahasa Melayu',
  'ro-ro': 'Română',
  'hu-hu': 'Magyar',
  'cs-cz': 'Čeština',
  'el-gr': 'Ελληνικά',
  'id-id': 'Bahasa Indonesia',
  'ar-ae': 'العربية',
};
const languageNames: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(names).map(([code, name]) => [
      LOCALE_TO_RIOTGAMES_LOCALE_MAP[code as Locale] ?? code,
      name,
    ]),
  ),
  ...names,
  en: 'English',
  'zh-cn': '简体中文',
  'zh-hant': '繁體中文',
  'es-ar': 'Español (Argentina)',
};
export const languageName = (locale: string) => languageNames[locale] ?? locale;

export type UI = 'ru' | 'en';

export function languageOptions(codes: string[], ui: UI) {
  const names = new Intl.DisplayNames(ui, { type: 'language' });
  return codes
    .map((value) => {
      const label = languageName(value);
      const match = `${value} ${names.of(value)} ${label}`.toLocaleLowerCase();
      return { value, label, match };
    })
    .sort((a, b) => a.label.localeCompare(b.label, ui));
}

function dateFormat(options: Intl.DateTimeFormatOptions) {
  const formats = {
    ru: new Intl.DateTimeFormat('ru', options),
    en: new Intl.DateTimeFormat('en', options),
  };
  return (iso: string, ui: UI) => formats[ui].format(new Date(iso)).replace(/\sг\.$/, '');
}
export const dateLabel = dateFormat({ day: 'numeric', month: 'long', year: 'numeric' });
export const timeLabel = dateFormat({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
