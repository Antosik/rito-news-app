import { expect, test } from '@playwright/test';

const englishFeed = 'https://data.rito.news/riotgames/en/jobs.json';
const tiles = 'https://tile.openstreetmap.org/**';
const pixel = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=',
  'base64',
);

const jobs = [
  {
    uid: '7c9f9082-c162-4197-9451-1b9a91a8319d',
    title: 'Gameplay Engineer',
    office: {
      id: '22781',
      name: 'London, UK',
      more: '#office=22781',
      url: 'https://www.riotgames.com/en/o/22781',
    },
    craft: { id: '1', name: 'Engineering', more: '#craft=1' },
    products: 'VALORANT',
    url: 'https://www.riotgames.com/en/j/gameplay-engineer',
  },
  {
    uid: '8f68c381-3ee3-4f66-9b46-c05792bc3397',
    title: 'Platform Engineer',
    office: {
      id: '884',
      name: 'Los Angeles, USA',
      more: '#office=884',
      url: 'https://www.riotgames.com/en/o/884',
    },
    craft: { id: '1', name: 'Engineering', more: '#craft=1' },
    products: 'League of Legends',
    url: 'https://www.riotgames.com/en/j/platform-engineer',
  },
  {
    uid: '79f89ee7-7445-4877-b1df-ea6edcf3247c',
    title: 'Community Lead',
    office: {
      id: '999999',
      name: 'New Studio',
      more: '#office=999999',
      url: 'https://www.riotgames.com/en/o/999999',
    },
    craft: { id: '', name: '', more: '#craft=' },
    products: 'VALORANT',
    url: 'https://www.riotgames.com/en/j/community-lead',
  },
];

test.use({ serviceWorkers: 'block' });

test.beforeEach(async ({ page, baseURL }) => {
  const appOrigin = new URL(baseURL!).origin;
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === appOrigin ? route.continue() : route.abort(),
  );
  await page.route(englishFeed, (route) =>
    route.fulfill({ json: jobs, headers: { 'Access-Control-Allow-Origin': '*' } }),
  );
  await page.route(tiles, (route) => route.fulfill({ contentType: 'image/png', body: pixel }));
  await page.addInitScript(() => localStorage.setItem('uiLocale', 'en'));
});

test('keeps the expanded list across view changes and resets it for a new search', async ({
  page,
}) => {
  const manyJobs = Array.from({ length: 44 }, (_, index) => {
    const job = index < 40 ? jobs[0] : jobs[2];
    return { ...job, title: `${job.title} ${index + 1}`, url: `${job.url}-${index + 1}` };
  });
  await page.route(englishFeed, (route) =>
    route.fulfill({ json: manyJobs, headers: { 'Access-Control-Allow-Origin': '*' } }),
  );
  await page.goto('/jobs');

  const rows = page.locator('.job-rows').getByRole('listitem');
  const map = page.getByRole('group', { name: 'Office map' });
  const more = page.getByRole('button', { name: 'Show more' });
  await expect(rows).toHaveCount(30);
  await more.click();
  await expect(rows).toHaveCount(44);

  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await expect(map).toBeVisible();
  await expect(page).toHaveURL((url) => url.searchParams.get('view') === 'map');
  await expect(rows).toHaveCount(44);

  await page.getByRole('button', { name: 'Hide map' }).click();
  await expect(map).toBeHidden();
  await expect(page).toHaveURL((url) => !url.searchParams.has('view'));
  await expect(rows).toHaveCount(44);

  await page.getByRole('searchbox', { name: 'Search jobs' }).fill('engineer');
  await expect(page.getByRole('heading', { name: 'Results 40', exact: true })).toBeVisible();
  await expect(rows).toHaveCount(30);
  await expect(more).toBeVisible();
});

test('hides the empty map and restores it when the search and office filter clear', async ({
  page,
}) => {
  await page.goto('/jobs?view=map&q=nonexistent&officeId=22781');
  const map = page.getByRole('group', { name: 'Office map' });
  const hideMap = page.getByRole('button', { name: 'Hide map' });

  await expect(page.getByRole('heading', { name: 'No matching jobs' })).toBeVisible();
  await expect(map).toBeHidden();
  await expect(hideMap).toBeHidden();
  await expect(page).toHaveURL('/jobs?view=map&q=nonexistent&officeId=22781');

  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page).toHaveURL('/jobs?view=map');
  await expect(page.getByRole('heading', { name: 'Results 3' })).toBeVisible();
  await expect(map.getByRole('button', { name: 'London, UK · Jobs: 1' })).toBeVisible();
  await expect(hideMap).toBeVisible();
});

test('loads the map on demand and lets a marker filter jobs', async ({ page }) => {
  let tileRequests = 0;
  await page.route(tiles, (route) => {
    tileRequests++;
    return route.fallback();
  });
  await page.goto('/jobs');
  await expect(page.getByRole('heading', { name: 'Results 3' })).toBeVisible();
  const map = page.getByRole('group', { name: 'Office map' });
  await expect(map).toBeHidden();
  expect(tileRequests).toBe(0);

  await page.getByRole('button', { name: 'Map', exact: true }).click();
  const london = map.getByRole('button', { name: 'London, UK · Jobs: 1' });
  await expect(london).toBeVisible();
  await expect.poll(() => tileRequests).toBeGreaterThan(0);
  await expect(page).toHaveURL((url) => url.searchParams.get('view') === 'map');

  await london.click();
  await expect(london).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Results 1' })).toBeVisible();
  await expect(page).toHaveURL((url) => url.searchParams.get('officeId') === '22781');
  await expect(map.getByRole('button', { name: 'Los Angeles, USA · Jobs: 1' })).toBeVisible();

  await page.getByRole('button', { name: 'List', exact: true }).click();
  await expect(map).toBeHidden();
  await expect(page).toHaveURL(
    (url) => !url.searchParams.has('view') && url.searchParams.get('officeId') === '22781',
  );
});

test('keeps the long Shanghai craft filter within its field in map view', async ({ page }) => {
  const craft = 'Software Engineering Group';
  const shanghai = {
    ...jobs[0],
    office: {
      id: '5044',
      name: 'Shanghai, China',
      more: '#office=5044',
      url: 'https://www.riotgames.com/en/o/5044',
    },
    craft: { ...jobs[0].craft, name: craft },
  };
  await page.route(englishFeed, (route) =>
    route.fulfill({ json: [shanghai], headers: { 'Access-Control-Allow-Origin': '*' } }),
  );
  await page.goto(`/jobs?${new URLSearchParams({ view: 'map', officeId: '5044', craft })}`);
  const map = page.getByRole('group', { name: 'Office map' });
  await expect(map.getByRole('button', { name: 'Shanghai, China · Jobs: 1' })).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });

  for (const width of [1080, 1280, 320]) {
    await test.step(`${width}px`, async () => {
      await page.setViewportSize({ width, height: 800 });
      const mobile = width === 320;
      const filters = mobile
        ? page.getByRole('dialog', { name: 'Filters' })
        : page.locator('.job-filters');
      if (mobile) {
        await page.getByRole('button', { name: /^Filters\b/ }).click();
      } else {
        const content = (await page.locator('.job-content').boundingBox())!;
        for (const panel of [filters, page.locator('.rail .promo')]) {
          const box = (await panel.boundingBox())!;
          expect.soft(box.x + box.width, 'Sidebar stays left of results').toBeLessThan(content.x);
        }
      }

      const field = filters.locator('.svelte-select').filter({ hasText: craft });
      const label = field.getByText(craft, { exact: true });
      const clear = field.locator('.multi-item-clear');
      await expect(label).toBeVisible();
      await expect(clear).toBeVisible();
      const clipped = await field
        .locator('.value-container, .multi-item, .multi-item-text, .multi-item-clear')
        .evaluateAll((nodes) =>
          nodes
            .filter(
              (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
            )
            .map((el) => el.className),
        );
      expect(clipped, 'Selected value and clear control fit in the field').toEqual([]);
      if (mobile) {
        await clear.click();
        await expect(filters.getByText(craft, { exact: true })).toBeHidden();
      }
    });
  }
});

test('combines URL office and craft filters with product and search', async ({ page }) => {
  await page.goto('/jobs?locale=en-us&officeId=22781&officeId=884&craft=Engineering');
  await expect(page.getByRole('heading', { name: 'Results 2' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Gameplay Engineer' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Platform Engineer' })).toBeVisible();

  await page.getByLabel('Product', { exact: true }).click();
  await page.getByText(/^VALORANT\s*2$/).click();
  await expect(page.getByRole('heading', { name: 'Results 1' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Gameplay Engineer' })).toBeVisible();
  await expect(page).toHaveURL(
    (url) =>
      url.searchParams.get('product') === 'VALORANT' &&
      url.searchParams.getAll('officeId').join(',') === '22781,884' &&
      url.searchParams.get('craft') === 'Engineering' &&
      url.searchParams.get('locale') === 'en-us',
  );

  const search = page.getByRole('searchbox', { name: 'Search jobs' });
  await search.fill('platform');
  await expect(page.getByRole('heading', { name: 'No matching jobs' })).toBeVisible();
  await expect(page).toHaveURL((url) => url.searchParams.get('q') === 'platform');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'No matching jobs' })).toBeVisible();
  await expect(search).toHaveValue('platform');

  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Results 3' })).toBeVisible();
  await expect(page).toHaveURL((url) => url.search === '?locale=en-us');
});

test('tabs out of the open Office filter without selecting an office', async ({ page }) => {
  await page.goto('/jobs?locale=en-us');
  const results = page.getByRole('heading', { name: /^Results \d/ });
  const office = page.getByRole('combobox', { name: 'Office', exact: true });
  const options = page.getByRole('listbox', { name: 'Office', exact: true });
  await expect(results).toHaveText('Results 3');

  await office.click();
  await expect(office).toBeFocused();
  await expect(options.getByRole('option', { name: /^London, UK/ })).toBeVisible();

  await page.keyboard.press('Tab');
  await expect(page.getByRole('combobox', { name: 'Craft', exact: true })).toBeFocused();
  await expect(options).toBeHidden();
  await expect(office).toHaveAttribute('aria-expanded', 'false');
  await expect(results).toHaveText('Results 3');
  await expect(page).toHaveURL('/jobs?locale=en-us');
});

test('keeps previous links until the English fallback feed loads', async ({ page }) => {
  const localizedJob = { ...jobs[0], url: jobs[0].url.replace('/en/', '/ru/') };
  await page.route('https://data.rito.news/riotgames/ru/jobs.json', (route) =>
    route.fulfill({ json: [localizedJob], headers: { 'Access-Control-Allow-Origin': '*' } }),
  );
  let englishAvailable = false;
  await page.route(englishFeed, (route) => (englishAvailable ? route.fallback() : route.abort()));
  await page.goto('/jobs?locale=ar-ae&links=ru');
  const job = page.getByRole('link', { name: /Gameplay Engineer/ });
  await expect(job).toHaveAttribute('href', localizedJob.url);

  await page.getByRole('navigation').getByRole('link', { name: 'Jobs' }).click();
  const previous = page.getByText('Link language: Русский');
  const fallback = page.getByText('Using English');
  await expect(page.getByText('Could not load jobs')).toBeVisible();
  await expect(previous).toBeVisible();
  await expect(fallback).toBeHidden();
  await expect(job).toHaveAttribute('href', localizedJob.url);
  await expect(page).toHaveURL('/jobs');

  englishAvailable = true;
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(job).toHaveAttribute('href', jobs[0].url);
  await expect(fallback).toBeVisible();
  await expect(previous).toBeHidden();
});

test('keeps jobs usable when map tiles fail and retries the map', async ({ page }) => {
  let tilesAvailable = false;
  await page.route(tiles, (route) =>
    tilesAvailable ? route.fallback() : route.fulfill({ status: 503 }),
  );
  await page.goto('/jobs?view=map');
  const fallback = page.getByText('Map unavailable. Choose an office in Filters');
  await expect(fallback).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Results 3' })).toBeVisible();

  tilesAvailable = true;
  const recoveredTile = page.waitForResponse(
    (response) => new URL(response.url()).hostname === 'tile.openstreetmap.org' && response.ok(),
  );
  await page.getByRole('button', { name: 'Retry' }).click();
  await recoveredTile;
  await expect(fallback).toBeHidden();
  await expect(page.getByRole('button', { name: 'London, UK · Jobs: 1' })).toBeVisible();
});

test('lists jobs with no craft and filters offices without coordinates', async ({ page }) => {
  await page.goto('/jobs?view=map');
  const job = page.getByRole('link', { name: /Community Lead/ });
  await expect(job).toHaveAttribute('href', jobs[2].url);
  await expect(job).toHaveText(/^\s*Community Lead\s*New Studio\s*VALORANT\s*$/);

  const map = page.getByRole('group', { name: 'Office map' });
  await expect(map.getByRole('button', { name: 'London, UK · Jobs: 1' })).toBeVisible();
  await expect(map.getByRole('button', { name: /New Studio/ })).toHaveCount(0);
  await expect(page.getByText('Offices without map coordinates')).toBeVisible();
  const office = page.getByRole('button', { name: 'New Studio · Jobs: 1' });
  await office.click();
  await expect(office).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Results 1' })).toBeVisible();
  await expect(job).toBeVisible();
  await expect(page).toHaveURL((url) => url.searchParams.get('officeId') === '999999');
});

test('discards or applies draft filters in the mobile dialog', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/jobs');
  const results = page.getByRole('heading', { name: /^Results \d/ });
  await expect(results).toHaveText('Results 3');
  const filters = page.getByRole('button', { name: /^Filters\b/ });
  const dialog = page.getByRole('dialog', { name: 'Filters' });

  await filters.click();
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Craft', { exact: true }).click();
  await dialog.getByText(/^Engineering\s*2$/).click();
  expect(new URL(page.url()).searchParams.has('craft')).toBe(false);
  await dialog.getByRole('heading', { name: 'Filters' }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(results).toHaveText('Results 3');

  await filters.click();
  await dialog.getByLabel('Craft', { exact: true }).click();
  await dialog.getByText(/^Engineering\s*2$/).click();
  await dialog.getByRole('button', { name: 'Show jobs' }).click();
  await expect(dialog).toBeHidden();
  await expect(results).toHaveText('Results 2');
  await expect(page).toHaveURL((url) => url.searchParams.get('craft') === 'Engineering');
});
