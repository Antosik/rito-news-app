import { feedUrl } from '#lib/feeds/catalog.ts';
import { siteOrigin } from '#lib/site.ts';

export const prerender = true;

export function GET() {
  const body = `# rito.news

> An independent reader for Riot Games news, esports, server status and job openings.

## Reader and feed directory

- [News](${siteOrigin}/): Read news and esports updates.
- [Jobs](${siteOrigin}/jobs): Browse Riot Games job openings.
- [Feeds](${siteOrigin}/feeds): Choose a language and format. Server status feeds also require a region.
- [Feed catalog](${siteOrigin}/feeds/catalog.json): Direct URLs for every supported locale and region. Use the feed URLs for current data without JavaScript.

## Example feeds

- [League of Legends news (en-us, RSS)](${feedUrl('lol/news', 'en-us')}): Official news in English.
- [VALORANT esports (en-us, JSON Feed)](${feedUrl('val/esports', 'en-us', '', 'jsonfeed')}): Esports updates in English.
- [League of Legends server status (en-gb, EU West, raw JSON)](${feedUrl('lol/status', 'en-gb', 'euw', 'json')}): Server updates for EU West.
- [Riot Games jobs (en, Atom)](${feedUrl('riotgames/jobs', 'en', '', 'atom')}): Open roles with English links.
`;

  return new Response(body, {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
}
