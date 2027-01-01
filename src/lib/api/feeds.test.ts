import { afterEach, expect, it, vi } from 'vitest';
import { fetchFeed, fetchJobs } from './feeds.ts';

const url = 'https://data.rito.news/lol/en-us/news.json';
const article = { title: ' Patch ', date: '2026-01-02T03:04:05Z', url: 'https://example.org/news' };
const { signal } = new AbortController();

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('distinguishes an empty status feed from HTTP, JSON and schema errors', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  fetch.mockResolvedValueOnce(Response.json([]));
  expect(await fetchFeed(url, signal)).toEqual([]);
  for (const response of [
    Response.json([], { status: 503 }),
    new Response('<html>'),
    Response.json({}),
    Response.json([null, {}]),
  ]) {
    fetch.mockResolvedValueOnce(response);
    await expect(fetchFeed(url, signal)).rejects.toThrow();
  }
});

it('keeps safe articles, normalizes categories and rejects unsafe links and invalid dates', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json([
      {
        ...article,
        categories: ['Dev', 'Video'],
        image: 'data:,x',
        tags: [0, 'Patch'],
      },
      { ...article, url: 'javascript:alert(1)' },
      { ...article, date: 'invalid' },
    ]),
  );
  expect(await fetchFeed(url, signal)).toEqual([
    {
      ...article,
      title: 'Patch',
      category: 'Dev',
      categories: ['Dev', 'Video'],
      image: '',
      description: '',
      tags: ['Patch'],
    },
  ]);
});

it('keeps new offices and vacancies without a craft', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json([{ ...article, office: { id: '99', name: 'New' } }]),
  );
  expect(await fetchJobs(url, signal)).toMatchObject([
    { officeId: '99', office: 'New', craft: '' },
  ]);
});

it('validates explicit HTTP(S) links without AbortSignal.any or URL.canParse', async () => {
  vi.stubGlobal('AbortSignal', Object.assign(class extends AbortSignal {}, { any: undefined }));
  vi.stubGlobal('URL', Object.assign(class extends URL {}, { canParse: undefined }));
  const link = 'HTTPS://Example.org:443/news';
  const image = 'http://Example.org:80/image.png';
  vi.stubGlobal('fetch', async () =>
    Response.json([
      { ...article, url: ` ${link} `, image: ` ${image} ` },
      { ...article, url: 'https:example.org/news' },
      { ...article, url: 'https://[invalid]' },
    ]),
  );
  expect(await fetchFeed(url, signal)).toMatchObject([{ url: link, image }]);
});

it('skips fetch if already cancelled and preserves the cancellation reason', async () => {
  const controller = new AbortController();
  const reason = new Error('Already cancelled');
  controller.abort(reason);
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);

  await expect(fetchFeed(url, controller.signal)).rejects.toBe(reason);
  expect(fetch).not.toHaveBeenCalled();
});

it('rejects with the cancellation reason when a response arrives after abort', async () => {
  const controller = new AbortController();
  const reason = new Error('Cancelled while waiting for the response');
  const { promise, resolve } = Promise.withResolvers<Response>();
  const fetch = vi.fn(() => promise);
  vi.stubGlobal('fetch', fetch);

  const result = fetchFeed(url, controller.signal);
  controller.abort(reason);
  expect(fetch).toHaveBeenCalledWith(url, {
    signal: expect.objectContaining({ aborted: true, reason }),
    cache: 'no-cache',
  });
  resolve(Response.json([article]));

  await expect(result).rejects.toBe(reason);
});

it('times out at 15 seconds while reading a stalled response body', async () => {
  vi.useFakeTimers();
  const onAbort = vi.fn();
  vi.stubGlobal('fetch', async (_url: string, { signal }: { signal: AbortSignal }) => {
    const body = new ReadableStream({
      start(stream) {
        signal.addEventListener('abort', () => {
          onAbort();
          stream.error(new DOMException('Body read aborted', 'AbortError'));
        });
      },
    });
    return new Response(body);
  });

  const result = expect(fetchFeed(url, signal)).rejects.toMatchObject({ name: 'TimeoutError' });
  await vi.advanceTimersByTimeAsync(14_999);
  expect(onAbort).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  await result;
});
