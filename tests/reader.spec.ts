import { expect, test, type Page } from '@playwright/test';

const data = 'https://data.rito.news/**';
const article = {
  title: 'Season update',
  url: 'https://www.leagueoflegends.com/en-us/news/dev/season/',
  date: '2026-01-02T12:00:00Z',
  description: 'First look',
  tags: ['Patch'],
  categories: ['Dev', 'Seasonal'],
};

async function seed(page: Page, sources: string, locale = 'en-us') {
  await page.addInitScript(
    ({ sources, locale }) => {
      if (!localStorage.getItem('locale')) {
        localStorage.setItem('locale', locale);
        localStorage.setItem('sources', sources);
        localStorage.setItem('uiLocale', 'en');
      }
    },
    { sources, locale },
  );
}

test('preserves old IDs, merges confirmed duplicates, and retries only the broken source', async ({
  page,
}) => {
  await seed(page, 'lol,lol_esports,val,retired,lol');
  const paths: string[] = [];
  const second = 'https://www.leagueoflegends.com/news/dev/season';
  await page.route(data, (route) => {
    const path = new URL(route.request().url()).pathname;
    paths.push(path);
    if (path.startsWith('/val/')) {
      if (paths.filter((value) => value === path).length === 1)
        return route.fulfill({ status: 503 });
      return route.fulfill({
        json: [{ ...article, title: 'Recovered', url: 'https://example.test/val' }],
      });
    }
    return route.fulfill({
      json: [path.endsWith('esports.json') ? { ...article, url: second } : article],
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: '2 sources' }).click();
  await expect(page.getByRole('dialog').getByRole('link')).toHaveCount(2);
  expect(
    await page
      .locator('dialog[open] a')
      .evaluateAll((links) => links.map((a) => a.getAttribute('href'))),
  ).toEqual([article.url, second]);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('article')).toHaveCount(2);
  await page.keyboard.press('/');
  const search = page.getByRole('searchbox');
  await expect(search).toBeFocused();
  await search.fill('lol_esports');
  await expect(page.getByRole('article')).toHaveCount(1);
  await search.fill('Seasonal');
  await expect(page.getByRole('article')).toHaveCount(2);
  expect(paths.sort()).toEqual([
    '/lol/en-us/esports.json',
    '/lol/en-us/news.json',
    '/val/en-us/news.json',
    '/val/en-us/news.json',
  ]);
  await page.getByRole('button', { name: 'Get feed links' }).click();
  await expect(page.locator('.subscriptions a')).toHaveCount(3);
  await expect(page.getByRole('link', { name: /LoL Esports/ })).toHaveAttribute(
    'href',
    '/feeds/lol/esports?locale=en-us',
  );
});

test('keeps source links reachable under a long story title on a small screen', async ({
  page,
}) => {
  await seed(page, 'lol,lol_esports');
  await page.setViewportSize({ width: 320, height: 320 });
  const title = 'Championship'.repeat(14);
  await page.route(data, (route) => route.fulfill({ json: [{ ...article, title }] }));
  await page.goto('/');
  await page.getByRole('button', { name: '2 sources' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeInViewport();
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await dialog.getByRole('link').last().click({ trial: true });
});

test('does not request a missing translation until English is accepted', async ({ page }) => {
  await seed(page, 'lor', 'fr-fr');
  const paths: string[] = [];
  await page.route(data, (route) => {
    paths.push(new URL(route.request().url()).pathname);
    return route.fulfill({ json: [article] });
  });
  await page.goto('/?locale=ar-ae');
  await expect(page.getByText('Feed unavailable in this language')).toBeVisible();
  expect(paths).toEqual([]);
  await page.getByRole('button', { name: 'Read in English' }).click();
  await expect(page.locator('.story .badge')).toHaveText('EN');
  expect(paths).toEqual(['/lor/en-us/news.json']);
  await page.getByRole('button', { name: 'Get feed link' }).click();
  await expect(page).toHaveURL(/\/feeds\/lor\/news\?locale=en-us$/);
  expect(await page.evaluate(() => localStorage.getItem('locale'))).toBe('ar-ae');
});

test('tabbing out of the language picker preserves the reading language', async ({ page }) => {
  await seed(page, 'lol');
  await page.route(data, (route) => route.fulfill({ json: [article] }));
  await page.goto('/?locale=en-us');
  await page.getByRole('button', { name: /Content language:/ }).click();
  const dialog = page.getByRole('dialog');
  const picker = dialog.getByRole('combobox');
  await expect(picker).toBeFocused();
  await picker.press('Tab');
  await expect(picker).not.toBeFocused();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/?locale=en-us');
  expect(await page.evaluate(() => localStorage.getItem('locale'))).toBe('en-us');
});

test('keeps content, interface and theme preferences independent across reloads', async ({
  page,
}) => {
  await seed(page, 'lol', 'de-de');
  const paths: string[] = [];
  await page.route(data, (route) => {
    paths.push(new URL(route.request().url()).pathname);
    return route.fulfill({ json: [article] });
  });
  await page.goto('/?locale=ru-ru&utm_source=pwa');
  await expect(page.getByRole('article')).toBeVisible();
  await page.getByRole('button', { name: 'Cards' }).click();
  await page.getByRole('button', { name: 'Appearance' }).click();
  await expect(page.getByRole('radio', { name: 'System' })).toBeChecked();
  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'Interface language' }).click();
  await page.getByRole('radio', { name: 'Русский' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.getByRole('heading', { name: 'Новости', exact: true })).toBeVisible();
  expect(paths).toEqual(['/lol/ru-ru/news.json']);
  await page.getByRole('button', { name: /Язык публикаций:/ }).click();
  const picker = page.getByRole('combobox', { name: 'Поиск языка' });
  await expect(picker).toBeFocused();
  await picker.fill('it-it');
  await expect(page.getByRole('option')).toHaveCount(1);
  await picker.press('Enter');
  await expect(page).toHaveURL(/locale=it-it&utm_source=pwa/);
  await expect(page.locator('article.card')).toBeVisible();
  await page.reload();
  await expect(page.locator('article.card')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(paths).toEqual(['/lol/ru-ru/news.json', '/lol/it-it/news.json', '/lol/it-it/news.json']);
});

test('keeps navigation and news controls usable with double-size Russian text', async ({
  page,
}) => {
  await seed(page, 'lol');
  await page.route(data, (route) => route.fulfill({ json: [article] }));
  await page.goto('/?ui=ru');
  await expect(page.getByRole('article')).toBeVisible();
  await page.evaluate(async () => {
    document.documentElement.style.fontSize = '200%';
    await document.fonts.ready;
  });
  for (const width of [320, 761, 901]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const search = page.getByRole('searchbox');
    expect((await search.boundingBox())!.width).toBeGreaterThan(80);
    await page.getByRole('button', { name: 'Обновить' }).click({ trial: true });
    await page
      .getByRole('banner')
      .getByRole('button', { name: 'О проекте' })
      .click({ trial: true });
    await page
      .getByRole('navigation')
      .getByRole('link', { name: 'Подписки' })
      .click({ trial: true });
  }
});

test('paginates without refetching and only loads covers for cards', async ({ page }) => {
  await seed(page, 'lol');
  const image = 'https://cmsassets.rgpub.io/news/cover.png';
  const entries = Array.from({ length: 31 }, (_, index) => ({
    ...article,
    title: `Article ${index}`,
    url: `${article.url}${index}`,
    image: index ? '' : image,
  }));
  let requests = 0;
  const images: string[] = [];
  await page.route(data, (route) => {
    requests++;
    return route.fulfill({ json: entries });
  });
  await page.route(`${image}*`, (route) => {
    images.push(route.request().url());
    return route.fulfill({ status: 404 });
  });
  await page.goto('/');
  await expect(page.getByRole('article')).toHaveCount(30);
  await page.getByRole('button', { name: 'Show more' }).press('Enter');
  await expect(page.getByRole('article')).toHaveCount(31);
  await expect(page.getByRole('article').nth(30).getByRole('link')).toBeFocused();
  expect(images).toEqual([]);
  await page.getByRole('button', { name: 'Cards' }).click();
  await expect.poll(() => images).toEqual([`${image}?w=768&fm=webp`, image]);
  await expect(page.locator('.cover > img')).toHaveCount(0);
  await expect(page.locator('.cover .game').first()).toBeVisible();
  expect(requests).toBe(1);
});

test('changing the view preserves a newer publication language in storage', async ({ page }) => {
  await seed(page, 'lol');
  await page.route(data, (route) => route.fulfill({ json: [article] }));
  await page.goto('/');
  await expect(page.getByRole('article')).toBeVisible();
  await page.evaluate(() => localStorage.setItem('locale', 'fr-fr'));
  await page.getByRole('button', { name: 'Cards' }).click();
  await expect(page.locator('.card')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('locale'))).toBe('fr-fr');
});

test('shows existing articles until new entries are explicitly revealed', async ({ page }) => {
  await seed(page, 'tft');
  let requests = 0;
  await page.route(data, (route) => {
    const fresh = { ...article, title: 'New season', date: '2026-01-03T12:00:00Z' };
    return route.fulfill({ json: requests++ ? [fresh, article] : [article] });
  });
  await page.goto('/');
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.getByRole('button', { name: 'Refresh' }).click();
  const show = page.getByRole('button', { name: 'Show new articles' });
  await expect(show).toBeVisible();
  await expect(page.locator('article h3')).toHaveText('Season update');
  await show.click();
  await expect(page.locator('article h3')).toHaveText(['New season', 'Season update']);
});

test('a duplicate on refresh adds its source and retires removed articles immediately', async ({
  page,
}) => {
  await seed(page, 'lol,lol_esports');
  const retired = { ...article, title: 'Retired', url: 'https://lolesports.com/retired' };
  const duplicate = { ...article, url: 'https://www.leagueoflegends.com/news/dev/season' };
  let esports = retired;
  await page.route(data, (route) =>
    route.fulfill({ json: [route.request().url().endsWith('/esports.json') ? esports : article] }),
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { name: retired.title })).toBeVisible();

  esports = duplicate;
  await page.getByRole('button', { name: 'Refresh' }).click();
  await expect(page.getByRole('button', { name: '2 sources' })).toBeVisible();
  await expect(page.locator('article h3')).toHaveText([article.title]);
  await expect(page.getByRole('button', { name: 'Show new articles' })).toHaveCount(0);
});

test('an empty feed offers a reset only when filtering', async ({ page }) => {
  await seed(page, '');
  await page.route(data, (route) => route.fulfill({ json: [] }));
  await page.goto('/');
  const reset = page.getByRole('button', { name: 'Reset' });
  await expect(page.getByRole('heading', { name: 'No articles yet' })).toBeVisible();
  await expect(reset).toHaveCount(0);
  const search = page.getByRole('searchbox');
  await search.fill('patch');
  await expect(page.getByRole('heading', { name: 'No results' })).toBeVisible();
  await reset.click();
  await expect(search).toHaveValue('');
  await expect(reset).toHaveCount(0);
});

test('mobile filters apply the draft selection to news and the RSS link', async ({ page }) => {
  await seed(page, 'lol,val');
  await page.setViewportSize({ width: 360, height: 800 });
  const valorant = {
    ...article,
    title: 'VALORANT update',
    date: '2026-01-01T12:00:00Z',
    url: 'https://playvalorant.com/en-us/news/season/',
  };
  await page.route('https://data.rito.news/lol/**', (route) => route.fulfill({ json: [article] }));
  await page.route('https://data.rito.news/val/**', (route) => route.fulfill({ json: [valorant] }));
  await page.goto('/');
  const headlines = page.locator('article h3');
  await expect(headlines).toHaveText([article.title, valorant.title]);

  await page.getByRole('button', { name: /Filters/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('checkbox', { name: 'VALORANT', exact: true }).uncheck();
  await expect(headlines).toHaveText([article.title, valorant.title]);
  await dialog.getByRole('button', { name: 'Show news' }).click();
  await expect(headlines).toHaveText([article.title]);

  expect(await page.evaluate(() => localStorage.getItem('sources'))).toBe('lol');
  await page.getByRole('button', { name: 'RSS', exact: true }).click();
  await expect(page).toHaveURL(/\/feeds\/lol\/news\?locale=en-us$/);
});

test('works with storage blocked and keeps the narrow layout inside the viewport', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('Storage disabled');
      },
    });
  });
  await page.route(data, (route) => route.fulfill({ json: [article] }));
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');
  await expect(page.getByRole('article').first()).toBeVisible();
  await page.getByRole('button', { name: 'Cards' }).click();
  await expect(page.locator('.card').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
