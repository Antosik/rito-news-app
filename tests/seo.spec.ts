import { expect, test } from '@playwright/test';

const origin = 'https://rito.news';
const mainPaths = ['/feeds', '/', '/jobs'];
test.use({ javaScriptEnabled: false });

test('robots points to a sitemap with only the three main pages', async ({ page, request }) => {
  const robots = await request.get('/robots.txt');
  expect(await robots.text()).toContain(`Sitemap: ${origin}/sitemap.xml`);
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.headers()['content-type']).toContain('xml');
  const urls = await page.evaluate(
    (xml) => {
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      return Array.from(doc.querySelectorAll('urlset > url > loc'), (loc) => loc.textContent);
    },
    await sitemap.text(),
  );

  expect(urls.sort()).toEqual(mainPaths.map((path) => origin + path).sort());
});

test('main and feed pages have unique metadata in the static HTML', async ({ page }) => {
  const directory = await page.goto('/feeds');
  const feeds = await page
    .locator('main a[href^="/feeds/"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')!));
  expect(feeds).toHaveLength(13);
  const paths = [...mainPaths, ...feeds];

  const titles = new Set<string>();
  const descriptions = new Set<string>();
  const images = new Set<string>();
  for (const path of paths) {
    const url = origin + path;
    const response = path === '/feeds' ? directory : await page.goto(path);
    expect(response?.status(), path).toBe(200);
    expect(response?.request().redirectedFrom(), path).toBeNull();
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', url);
    const title = await page.title();
    const description = await page.locator('meta[name=description]').getAttribute('content');
    const image = await page.locator('meta[property="og:image"]').getAttribute('content');
    expect(title).toMatch(/.+ · rito\.news$/);
    expect(description).toBeTruthy();
    expect(image).toMatch(/^https:\/\/rito\.news\/social\/\w+\.jpg$/);
    titles.add(title);
    descriptions.add(description!);
    images.add(image!);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', url);
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', image!);
    const schema = await page
      .locator('script[type="application/ld+json"]')
      .evaluate((script) => JSON.parse(script.textContent!));
    expect(schema).toMatchObject({ '@context': 'https://schema.org', url, description, image });
    if (path === '/') {
      expect(schema).toMatchObject({
        '@type': 'WebSite',
        mainEntity: { '@type': 'WebApplication' },
      });
    } else if (path === '/jobs' || path === '/feeds') {
      expect(schema['@type']).toBe('CollectionPage');
      if (path === '/feeds') {
        expect(schema.mainEntity['@type']).toBe('ItemList');
        expect(schema.mainEntity.itemListElement.map((item: { url: string }) => item.url)).toEqual(
          feeds.map((feed) => origin + feed),
        );
      }
    } else {
      expect(schema['@type']).toBe('WebPage');
      expect(schema.breadcrumb['@type']).toBe('BreadcrumbList');
      expect(schema.breadcrumb.itemListElement.at(-1).item).toBe(url);
      await expect(page.locator('link[rel=alternate]')).toHaveCount(
        path.endsWith('/status') ? 0 : 3,
      );
    }
  }
  expect(titles.size).toBe(paths.length);
  expect(descriptions.size).toBe(paths.length);
  expect(images.size).toBe(9);
  await page.setContent([...images].map((url) => `<img src="${new URL(url).pathname}">`).join(''));
  const sizes = await page
    .locator('img')
    .evaluateAll((elements: HTMLImageElement[]) =>
      elements.map((image) => [image.naturalWidth, image.naturalHeight]),
    );
  expect(sizes).toEqual(Array.from(images, () => [1200, 630]));
});

test('News and Jobs offer official sources and subscriptions without JavaScript', async ({
  page,
}) => {
  await page.setViewportSize({ width: 350, height: 680 });
  for (const [path, feed, source] of [
    ['/', '/feeds/lol/news', 'https://www.leagueoflegends.com/en-us/news/'],
    ['/jobs', '/feeds/riotgames/jobs', 'https://www.riotgames.com/en/work-with-us'],
  ]) {
    await page.goto(path);
    await expect(page.getByRole('button')).toHaveCount(0);
    await expect(page.locator('main').getByText(/^Loading/)).toBeHidden();
    await expect(page.locator(`main a[href="${source}"]`)).toBeVisible();
    await page.locator(`main a[href="${feed}"]`).click();
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', origin + feed);
  }
});

test('the standalone 404 page links back to the directory', async ({ page }) => {
  await page.goto('/404.html');
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
  await expect(page.getByRole('link', { name: 'Feeds' })).toHaveAttribute('href', '/feeds');
});

test('offers status links by server without choosing one for autodiscovery', async ({ page }) => {
  await page.goto('/feeds/lol/status');
  await expect(page.getByRole('link', { name: 'EU West · EUW · RSS' })).toHaveAttribute(
    'href',
    'https://data.rito.news/lol/en-us/status.euw.rss',
  );
  await expect(page.locator('link[rel=alternate]')).toHaveCount(0);
});
