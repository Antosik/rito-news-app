import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Usage: node scripts/generate-catalog.mjs [path/to/rito-news-feeds]
const feeds = process.argv[2]
  ? resolve(process.argv[2])
  : fileURLToPath(new URL('../../rito-news-feeds/', import.meta.url));
const output = new URL('../src/lib/feeds/catalog.json', import.meta.url);

const categories = [
  'lol/esports',
  'lol/news',
  'lol/status',
  'lor/news',
  'lor/status',
  'riotgames/jobs',
  'riotgames/news',
  'tft/news',
  'val/esports',
  'val/news',
  'val/status',
  'wr/news',
  'wr/status',
];

async function readConfig(id, name) {
  const path = join(feeds, id, name);
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot read feed config ${path}: ${error.message}`, { cause: error });
  }
}

function normalize(code) {
  return code.toLowerCase().replaceAll('_', '-');
}

function comparePaths(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

async function getCategory(id) {
  const rows = await readConfig(id, 'data.json');
  if (!id.endsWith('/status')) {
    const locales = rows.map(({ locale }) => normalize(locale));
    // Order by the public path segment, where e.g. es-419/ precedes es/.
    return [...new Set(locales)].sort((a, b) => comparePaths(`${a}/`, `${b}/`));
  }

  // LoL lists the locales and public region code per server. The other
  // status feeds publish every configured locale for each region ID.
  const sharedLocales =
    id === 'lol/status'
      ? undefined
      : (await readConfig(id, 'locales.json')).map(({ locale }) => locale);
  const pairs = rows.flatMap(({ id, region, locales }) =>
    (sharedLocales ?? locales).map((locale) => ({
      locale: normalize(locale),
      region: normalize(region ?? id),
    })),
  );
  pairs.sort((a, b) => comparePaths(`${a.locale}/${a.region}`, `${b.locale}/${b.region}`));

  const byRegion = new Map();
  for (const { region, locale } of pairs) {
    if (!byRegion.has(region)) byRegion.set(region, new Set());
    byRegion.get(region).add(locale);
  }
  return Object.fromEntries([...byRegion].map(([region, locales]) => [region, [...locales]]));
}

const catalog = Object.fromEntries(
  await Promise.all(categories.map(async (id) => [id, await getCategory(id)])),
);
await mkdir(new URL('.', output), { recursive: true });
await writeFile(output, `${JSON.stringify(catalog, null, 2)}\n`);
