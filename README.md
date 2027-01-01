# rito.news

[![Build status](https://github.com/Antosik/rito-news-app/actions/workflows/lint.yaml/badge.svg)](https://github.com/Antosik/rito-news-app/actions/workflows/lint.yaml)

An independent reader for official Riot Games news, server updates and job openings. SvelteKit prerenders the site for Cloudflare Pages. The browser requests fresh JSON from [rito-news-feeds](https://github.com/Antosik/rito-news-feeds) at `https://data.rito.news`.

- `/` loads selected sources independently. A missing translation offers an explicit English option. Refresh keeps the timeline in place until the reader accepts new stories.
- `/feeds` lists all 13 feed categories. Each `/feeds/[game]/[kind]` page links to RSS, Atom, JSON Feed and raw JSON. Example: `/feeds/lol/status?locale=en-gb&region=euw&region=eune&format=atom`. The browser updates discovery links after applying the query; static HTML only advertises default feeds with no required server selection. Use the direct feed URL in a reader.
- `/jobs` shows a list by default. Map view loads Leaflet and OpenStreetMap tiles on demand. Job links follow the content language unless `links` overrides it. Unavailable languages fall back to English.

On `/` and `/jobs`, `?locale=` takes priority over the saved `locale`, then `en-us`. Feed detail pages keep their selection local. The legacy `sources` key holds comma-separated IDs; empty means all. Interface language (`uiLocale`), theme (`theme`) and news view (`viewMode`) are saved separately.

## Development

Use Node.js 24 and npm. `npm ci` generates SvelteKit types and Paraglide messages. Edit English and Russian strings in `messages/`.

```sh
npm ci
npm run dev
```

```sh
npm run lint
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
```

`npm run preview` serves the production build locally. Playwright starts its own preview server and intercepts feed and tile requests. The static output is `build/`.

## Updating the catalog

Run `npm run catalog -- ../rito-news-feeds` against a checked-out publisher revision, review `src/lib/feeds/catalog.json`, and run `npm test`. Commit the generated catalog alongside intentional coverage changes. Regular builds use the committed catalog and require no publisher checkout.

## Attribution

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Inter is distributed under the [SIL Open Font License](static/fonts/OFL.txt). Game artwork and trademarks belong to Riot Games.

This service isn't developed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing League of Legends, Legends of Runeterra, Teamfight Tactics, VALORANT, or Wild Rift. League of Legends, Legends of Runeterra, Teamfight Tactics, VALORANT, Wild Rift and Riot Games are trademarks or registered trademarks of Riot Games, Inc. League of Legends, Legends of Runeterra, Teamfight Tactics, VALORANT, Wild Rift (c) Riot Games, Inc.
