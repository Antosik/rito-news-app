import { expect, test, type Page } from '@playwright/test';

const dataOrigin = 'https://data.rito.news';
const feedPages = [
  'lol/news',
  'lol/esports',
  'lol/status',
  'val/news',
  'val/esports',
  'val/status',
  'wr/news',
  'wr/status',
  'lor/news',
  'lor/status',
  'riotgames/news',
  'riotgames/jobs',
  'tft/news',
];

const articles = Array.from({ length: 4 }, (_, index) => ({
  title: `Practice mode update ${index + 1}`,
  description: 'Changes to practice mode.',
  date: `2026-12-${31 - index}T12:00:00Z`,
  url: `https://example.test/updates/${index + 1}`,
}));
const job = {
  title: 'Gameplay Engineer',
  office: { id: '1', name: 'Los Angeles' },
  url: 'https://example.test/jobs/1',
};
const fixtures: Record<string, unknown[]> = {
  '/lol/en-us/news.json': articles,
  '/lol/en-us/status.euw.json': articles,
  '/lol/en-us/status.jp.json': [{ ...articles[0], title: 'Japan maintenance' }],
  '/lol/ja-jp/status.jp.json': [{ ...articles[0], title: 'Japan maintenance' }],
  '/riotgames/en/jobs.json': [job],
};

test.beforeEach(async ({ page }) => {
  await page.route(
    (url) => url.hostname === 'data.rito.news',
    async (route) => {
      const { pathname } = new URL(route.request().url());
      await route.fulfill({
        status: pathname.endsWith('.json') ? 200 : 404,
        headers: { 'access-control-allow-origin': '*' },
        json: fixtures[pathname] ?? [],
      });
    },
  );
});

function addresses(page: Page) {
  return page.locator('.address code');
}

async function expectAlternates(page: Page, ...stems: string[]) {
  const expected = stems
    .flatMap((stem) => [
      `application/rss+xml ${dataOrigin}${stem}.rss`,
      `application/atom+xml ${dataOrigin}${stem}.atom`,
      `application/feed+json ${dataOrigin}${stem}.jsonfeed`,
    ])
    .sort();
  const links = page.locator(`head link[rel="alternate"][href^="${dataOrigin}/"]`);
  await expect
    .poll(() =>
      links.evaluateAll((elements) =>
        elements.map((link) => `${link.getAttribute('type')} ${link.getAttribute('href')}`).sort(),
      ),
    )
    .toEqual(expected);
}

function servers(page: Page) {
  return page.getByRole('dialog', { name: 'Servers', exact: true });
}

test('links to every feed page and filters the directory', async ({ page }) => {
  await page.goto('/feeds');
  await expect(page.getByRole('heading', { level: 1, name: 'Feeds', exact: true })).toBeVisible();
  await expect(page).toHaveTitle('Riot Games RSS & Atom Feeds · rito.news');
  const links = page.locator('main a[href^="/feeds/"]');
  await expect(links).toHaveCount(feedPages.length);
  for (const id of feedPages) {
    const path = `/feeds/${id}`;
    await expect(links.and(page.locator(`[href="${path}"]`))).toBeVisible();
  }

  await page.getByRole('button', { name: 'Esports', exact: true }).click();
  await expect(links).toHaveCount(2);
  const search = page.getByRole('searchbox', { name: 'Search by game or feed type' });
  await search.fill('valorant');
  await expect(links).toHaveCount(1);
  await expect(links).toHaveAttribute('href', '/feeds/val/esports');
  await search.fill('teamfight');
  await expect(page.getByRole('heading', { name: 'No feeds found' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(search).toHaveValue('');
  await expect(links).toHaveCount(feedPages.length);
});

test('localizes metadata independently of the subscription and updates it on navigation', async ({
  page,
}) => {
  await page.goto('/feeds/lol/news?locale=en-us&format=atom&ui=ru');
  await expect(page).toHaveTitle('RSS-лента новостей League of Legends · rito.news');
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'ru_RU');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute(
    'href',
    'https://rito.news/feeds/lol/news',
  );
  await expectAlternates(page, '/lol/en-us/news');
  const schema = () =>
    page
      .locator('script[type="application/ld+json"]')
      .evaluate((script) => JSON.parse(script.textContent!));
  expect(await schema()).toMatchObject({ inLanguage: 'ru', '@type': 'WebPage' });
  await page.getByRole('link', { name: 'Все подписки' }).click();
  await expect(page).toHaveTitle('RSS- и Atom-ленты Riot Games · rito.news');
  expect(await schema()).toMatchObject({ mainEntity: { '@type': 'ItemList' } });
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://rito.news/social/feeds.jpg',
  );
});

test('switches all four formats and advertises the three subscription formats', async ({
  page,
}) => {
  const previews: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith(dataOrigin)) previews.push(request.url());
  });
  await page.goto('/feeds/lol/news');
  await expect(page).toHaveTitle('League of Legends News RSS Feed · rito.news');
  await expect(page.locator('main h1')).toHaveText('News · League of Legends');
  const formats = page.getByRole('group', { name: 'Format', exact: true });
  const help = page.getByText('How do I subscribe?', { exact: true });
  const stem = '/lol/en-us/news';
  await expect(addresses(page)).toHaveText(`${dataOrigin}${stem}.rss`);
  await expect(page.getByRole('heading', { name: articles[0].title, exact: true })).toBeVisible();

  for (const [label, extension] of [
    ['Atom', 'atom'],
    ['JSON Feed', 'jsonfeed'],
    ['JSON', 'json'],
    ['RSS', 'rss'],
  ]) {
    const url = `${dataOrigin}${stem}.${extension}`;
    const format = formats.getByRole('link', { name: label, exact: true });
    await expect(format).toHaveAttribute('href', url);
    await format.click();
    await expect(addresses(page)).toHaveText(url);
    await expect(page.getByRole('link', { name: 'Open', exact: true })).toHaveAttribute(
      'href',
      url,
    );
    await expect(page).toHaveURL((current) => current.searchParams.get('format') === extension);
    if (extension === 'json') await expectAlternates(page, stem);
    await expect(help).toBeVisible({ visible: extension !== 'json' });
  }
  expect(previews).toEqual([`${dataOrigin}${stem}.json`]);
});

test('offers English when the selected server does not support the requested language', async ({
  page,
}) => {
  await page.goto('/feeds/lol/status?locale=fr-fr&region=jp');
  const notice = page.getByText('This language is unavailable', { exact: true });
  const help = page.getByText('How do I subscribe?', { exact: true });
  await expect(notice).toBeVisible();
  await expect(page.getByText('Choose a server to get a feed link')).toHaveCount(0);
  await expect(addresses(page)).toHaveCount(0);
  await expect(help).toHaveCount(0);
  await expectAlternates(page);

  await page.getByRole('button', { name: 'Use English', exact: true }).click();
  const stem = '/lol/en-us/status.jp';
  await expect(addresses(page)).toHaveText(`${dataOrigin}${stem}.rss`);
  await expect(notice).toHaveCount(0);
  await expect(help).toBeVisible();
  await expectAlternates(page, stem);
  await expect(page.getByRole('heading', { name: 'Japan maintenance' })).toBeVisible();
});

test('requires a shared language and updates links when several servers change', async ({
  page,
}) => {
  await page.goto('/feeds/lol/status?locale=fr-fr');
  await expect(
    page.getByRole('button', { name: 'Content language: Français', exact: true }),
  ).toBeVisible();
  const serverHelp = page.getByText('Choose a server to get a feed link', { exact: true });
  const subscriptionHelp = page.getByText('How do I subscribe?', { exact: true });
  await expect(serverHelp).toBeVisible();
  await expect(subscriptionHelp).toHaveCount(0);
  await expectAlternates(page);
  await page.getByRole('button', { name: 'Choose a server', exact: true }).click();

  const dialog = servers(page);
  const region = (code: string) => dialog.locator(`input[name="region"][value="${code}"]`);
  const apply = dialog.getByRole('button', { name: 'Apply', exact: true });
  const language = dialog.getByRole('combobox', {
    name: 'Select a language shared by these servers',
  });
  await region('jp').check();
  await region('pbe').check();
  await expect(apply).toBeDisabled();
  await expect(language.locator('option:not([disabled])')).toHaveCount(2);
  await language.selectOption('ja-jp');
  await region('pbe').uncheck();
  await expect(language).toHaveValue('ja-jp');
  await region('pbe').check();
  await expect(apply).toBeEnabled();
  await region('na').check();
  await expect(apply).toBeDisabled();
  await region('na').uncheck();
  await language.selectOption('ja-jp');
  await apply.click();
  await expect(dialog).toBeHidden();

  const japan = '/lol/ja-jp/status.jp';
  const beta = '/lol/ja-jp/status.pbe';
  await expect(addresses(page)).toHaveCount(2);
  for (const stem of [japan, beta]) {
    await expect(addresses(page).filter({ hasText: `${dataOrigin}${stem}.rss` })).toBeVisible();
  }
  await expectAlternates(page, japan, beta);
  await expect(serverHelp).toHaveCount(0);
  await expect(subscriptionHelp).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Japan maintenance' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Latest entries · PBE' })).toBeVisible();
  await expect(page.getByText('No entries yet', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'JP, PBE', exact: true }).click();
  await expect(region('jp')).toBeChecked();
  await expect(region('pbe')).toBeChecked();
  await region('jp').uncheck();
  await region('pbe').uncheck();
  await region('euw').check();
  await region('na').check();
  await expect(apply).toBeDisabled();
  await expect(language.locator('option:not([disabled])')).toHaveCount(1);
  await language.selectOption('en-us');
  await apply.click();

  const west = '/lol/en-us/status.euw';
  const america = '/lol/en-us/status.na';
  await expect(addresses(page)).toHaveText([
    `${dataOrigin}${west}.rss`,
    `${dataOrigin}${america}.rss`,
  ]);
  await expectAlternates(page, west, america);
  await expect(page.getByRole('heading', { name: 'Latest entries · JP' })).toHaveCount(0);
  await expect(page).toHaveURL(
    ({ searchParams }) =>
      searchParams.get('locale') === 'en-us' &&
      searchParams.getAll('region').sort().join(',') === 'euw,na',
  );
});

test('keeps server options reachable above the language prompt on a short screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto('/feeds/lol/status?locale=fr-fr&ui=ru');
  await page.getByRole('button', { name: 'Выберите сервер' }).click();
  const dialog = page.getByRole('dialog');
  const search = dialog.getByRole('searchbox');
  await search.fill('unknown');
  await expect(dialog.getByText('Ничего не найдено', { exact: true })).toBeVisible();
  await search.fill('jp');
  await dialog.getByRole('checkbox').check();
  await expect(dialog.getByRole('combobox')).toBeVisible();
  await search.fill('pbe');
  await dialog.getByRole('checkbox').check({ timeout: 3000 });
  await dialog.getByRole('combobox').selectOption('ja-jp');
  await dialog.getByRole('button', { name: 'Применить' }).click();
  await expect(addresses(page)).toHaveCount(2);
});

test('shows every selected server in the narrow subscription sidebar', async ({ page }) => {
  await page.setViewportSize({ width: 761, height: 800 });
  await page.goto('/feeds/lor/status?locale=en-us&region=americas&region=apac&region=europe');
  const servers = page.getByRole('button', { name: 'AMERICAS, APAC, EUROPE' });
  await expect(servers).toBeVisible();
  const label = servers.locator('span');
  expect(await label.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});

test('restores a feed URL without changing the saved reading language', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('uiLocale', 'en');
    if (localStorage.getItem('locale') === null) localStorage.setItem('locale', 'de-de');
  });
  await page.goto('/feeds/lol/status?locale=fr-fr&region=euw&region=pbe&format=atom');
  await expect(addresses(page)).toHaveText([
    `${dataOrigin}/lol/fr-fr/status.euw.atom`,
    `${dataOrigin}/lol/fr-fr/status.pbe.atom`,
  ]);
  await page.getByRole('button', { name: 'Content language: Français', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Content language' });
  await expect(dialog.getByText('日本語', { exact: true })).toHaveCount(0);
  await dialog.getByText('Italiano', { exact: true }).click();
  const stems = ['/lol/it-it/status.euw', '/lol/it-it/status.pbe'];
  const atomAddresses = stems.map((stem) => `${dataOrigin}${stem}.atom`);
  await expect(addresses(page)).toHaveText(atomAddresses);
  const configuredUrl = page.url();

  await page.getByRole('link', { name: 'All feeds', exact: true }).click();
  await expectAlternates(page);
  await page.locator('main a[href^="/feeds/lol/status?"]').click();
  await expect(page).toHaveURL(configuredUrl);
  await page.reload();
  await expect(addresses(page)).toHaveText(atomAddresses);
  await expectAlternates(page, ...stems);

  await page.getByRole('link', { name: 'All feeds', exact: true }).click();
  await page.locator('main a[href="/feeds/val/news"]').click();
  await expect(addresses(page)).toHaveText(`${dataOrigin}/val/de-de/news.rss`);
  expect(await page.evaluate(() => localStorage.getItem('locale'))).toBe('de-de');
});

test('the directory follows the latest RSS link from News without tracking parameters', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem('sources', 'lol');
    localStorage.setItem('locale', 'en-us');
  });
  const path = '/feeds/lol/news';
  const allFeeds = page.getByRole('link', { name: 'All feeds', exact: true });
  const feed = page.getByRole('link', { name: 'News · League of Legends', exact: true });
  const configured = `${path}?locale=fr-fr&format=atom`;
  await page.goto(`${configured}&utm_source=campaign`);
  await expect(addresses(page)).toHaveText(`${dataOrigin}/lol/fr-fr/news.atom`);
  await allFeeds.click();
  await expect(feed).toHaveAttribute('href', configured);

  await page.getByRole('navigation').getByRole('link', { name: 'News' }).click();
  await page.getByRole('button', { name: 'Get feed link', exact: true }).click();
  await expect(page).toHaveURL(`${path}?locale=en-us`);
  await allFeeds.click();
  await expect(feed).toHaveAttribute('href', `${path}?locale=en-us`);
});

test('shows at most three linked entries from the raw JSON preview', async ({ page }) => {
  await page.goto('/feeds/lol/news?format=atom');
  const preview = page.locator('section.preview');
  await expect(preview.getByRole('heading', { name: 'Latest entries' })).toBeVisible();
  await expect(preview.getByRole('heading', { level: 3 })).toHaveText(
    articles.slice(0, 3).map(({ title }) => title),
  );
  await expect(preview.getByRole('link', { name: articles[0].title })).toHaveAttribute(
    'href',
    articles[0].url,
  );
  await expect(preview.getByText(articles[0].description).first()).toBeVisible();
});

test('previews jobs with their office and original posting link', async ({ page }) => {
  await page.goto('/feeds/riotgames/jobs');
  await expect(page).toHaveTitle('Riot Games Jobs RSS Feed · rito.news');
  await expect(page.getByRole('heading', { name: 'Job preview' })).toBeVisible();
  const posting = page.getByRole('link', { name: job.title });
  await expect(posting).toHaveAttribute('href', job.url);
  await expect(posting.getByText(job.office.name)).toBeVisible();
});

test('copies JSON Feed while one preview is offline and retries only the failed preview', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (url: string) => sessionStorage.setItem('copied', url) },
    });
  });
  const west = `${dataOrigin}/lol/en-us/status.euw`;
  const japan = `${dataOrigin}/lol/en-us/status.jp`;
  await page.route(
    `${west}.json`,
    (route) => route.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' } }),
    { times: 1 },
  );
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith(`${dataOrigin}/`)) requests.push(request.url());
  });
  await page.goto('/feeds/lol/status?locale=en-us&region=euw&region=jp&format=jsonfeed');
  const failed = page.locator('section.preview').filter({ hasText: 'Latest entries · EUW' });
  const successful = page.getByRole('heading', { name: 'Japan maintenance' });
  const error = failed.getByRole('status');
  await expect(error).toHaveText('Could not load the preview');
  await expect(successful).toBeVisible();
  expect([...requests].sort()).toEqual([`${west}.json`, `${japan}.json`]);

  const copy = page.getByRole('button', { name: 'Copy link · EU West · EUW', exact: true });
  const status = page.locator('.address').filter({ has: copy }).getByRole('status');
  await copy.press('Enter');
  await expect(status).toHaveText('Link copied');
  await expect(copy).toBeEnabled();
  await expect(copy).toBeFocused();
  expect(await page.evaluate(() => sessionStorage.getItem('copied'))).toBe(`${west}.jsonfeed`);
  await failed.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(failed.getByRole('heading', { name: articles[0].title, exact: true })).toBeVisible();
  await expect(error).toBeEmpty();
  await expect(successful).toBeVisible();
  expect([...requests].sort()).toEqual([`${west}.json`, `${west}.json`, `${japan}.json`]);
  await expect(addresses(page)).toHaveText([`${west}.jsonfeed`, `${japan}.jsonfeed`]);
});

test('opens a read-only copy dialog when the clipboard write fails', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw new DOMException('Clipboard denied', 'NotAllowedError');
        },
      },
    });
  });
  await page.goto('/feeds/lol/news?format=atom');
  await expect(addresses(page)).toHaveText(`${dataOrigin}/lol/en-us/news.atom`);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const copy = page.getByRole('button', { name: 'Copy link', exact: true });
  await copy.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Copy the selected URL', exact: true });
  await expect(dialog).toBeVisible();
  const address = dialog.locator('textarea[readonly]');
  await expect(address).toBeFocused();
  await expect(address).toHaveValue(`${dataOrigin}/lol/en-us/news.atom`);
  await address.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(copy).toBeFocused();
});
