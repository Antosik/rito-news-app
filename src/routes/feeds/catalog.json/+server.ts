import { json } from '@sveltejs/kit';
import { catalog, feedUrl, formats } from '#lib/feeds/catalog.ts';
import { siteOrigin } from '#lib/site.ts';

export const prerender = true;

export function GET() {
  const feeds = Object.entries(catalog).map(([id, entry]) => {
    const groups = Array.isArray(entry) ? { '': entry } : entry;
    const variants = Object.entries(groups).flatMap(([region, locales]) =>
      locales.map((locale) => ({
        locale,
        region: region || null,
        urls: Object.fromEntries(
          Object.keys(formats).map((format) => [format, feedUrl(id, locale, region, format)]),
        ),
      })),
    );

    return { id, page: `${siteOrigin}/feeds/${id}`, variants };
  });

  return json({
    version: 1,
    description:
      'Feed directory for rito.news, an independent reader for Riot Games news, esports, server status and job openings.',
    formats: { ...formats, json: 'Raw JSON' },
    feeds,
  });
}
