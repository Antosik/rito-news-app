import { describe, expect, it, vi } from 'vitest';

import type { Article } from '#lib/api/feeds.ts';
import { createReaderRequests, type FeedRequest, type FeedState } from '#lib/reader/requests.ts';
import { Source } from '#lib/types/sources.ts';

function article(title: string): Article {
  return {
    title,
    date: '2026-12-29T11:00:00Z',
    url: `https://www.leagueoflegends.com/news/${title}`,
    description: '',
    image: '',
    category: '',
    tags: [],
  };
}

const league = {
  source: Source.LOL,
  locale: 'ru-ru',
  url: 'https://data.rito.news/lol/ru-ru/news.json',
};
const valorant = {
  source: Source.VAL,
  locale: 'ru-ru',
  url: 'https://data.rito.news/val/ru-ru/news.json',
};
const englishLeague = {
  source: Source.LOL,
  locale: 'en-us',
  url: 'https://data.rito.news/lol/en-us/news.json',
};

function setup() {
  let state: FeedState[] = [];
  const pending: {
    url: string;
    signal: AbortSignal;
    promise: Promise<Article[]>;
    resolve: (articles: Article[]) => void;
    reject: (error: Error) => void;
  }[] = [];
  const fetchFeed = vi.fn((url: string, signal: AbortSignal) => {
    const request = Promise.withResolvers<Article[]>();
    pending.push({ url, signal, ...request });
    return request.promise;
  });
  const onChange = vi.fn((feeds: FeedState[]) => {
    state = feeds;
  });
  const reader = createReaderRequests(fetchFeed, onChange);
  return {
    reader,
    fetchFeed,
    onChange,
    load: (...feeds: FeedRequest[]) => reader.sync(feeds),
    state: (source: Source) => state.find((feed) => feed.source === source),
    request: (index: number) => pending[index]!,
    async resolve(index: number, articles: Article[]) {
      const request = pending[index]!;
      request.resolve(articles);
      await request.promise;
    },
    async reject(index: number) {
      const request = pending[index]!;
      request.reject(new Error('Network failed'));
      await request.promise.catch(() => undefined);
    },
  };
}

describe('reader feed requests', () => {
  it('publishes successful sources independently and retries only the failed source', async () => {
    const app = setup();
    app.load(league, valorant);
    await app.resolve(1, [article('valorant')]);
    expect(app.state(Source.VAL)?.status).toBe('ready');
    expect(app.state(Source.LOL)?.status).toBe('loading');

    await app.reject(0);
    expect(app.state(Source.LOL)?.status).toBe('error');
    app.reader.retry(Source.LOL);
    app.reader.retry(Source.LOL);
    app.load(league, valorant);
    expect(app.fetchFeed).toHaveBeenCalledTimes(3);
    expect(app.request(2).url).toBe(league.url);
    await app.resolve(2, [article('league')]);
    expect(app.state(Source.LOL)?.articles).toEqual([article('league')]);
    expect(app.state(Source.VAL)?.articles).toEqual([article('valorant')]);
  });

  it('cancels changed/removed sources and ignores late success and failure after re-selection', async () => {
    const app = setup();
    app.load(league, valorant);
    app.load(englishLeague);
    app.load(league);
    expect(app.request(0).signal.aborted).toBe(true);
    expect(app.request(1).signal.aborted).toBe(true);
    expect(app.request(2).signal.aborted).toBe(true);
    expect(app.request(3).signal.aborted).toBe(false);
    await app.resolve(3, [article('current')]);

    const updates = app.onChange.mock.calls.length;
    await app.resolve(0, [article('stale')]);
    await app.resolve(1, [article('removed')]);
    await app.reject(2);
    expect(app.onChange).toHaveBeenCalledTimes(updates);
    expect(app.state(Source.LOL)?.articles).toEqual([article('current')]);
    expect(app.state(Source.VAL)).toBeUndefined();
  });

  it('keeps the displayed snapshot and replaces pending updates on each completed refresh', async () => {
    const app = setup();
    const old = article('old');
    const next = article('next');
    const revised = { ...next, title: 'revised' };
    const latest = article('latest');
    app.load(league);
    await app.resolve(0, [old]);

    app.reader.refresh();
    app.reader.refresh();
    expect(app.fetchFeed).toHaveBeenCalledTimes(2);
    expect(app.state(Source.LOL)).toMatchObject({ status: 'refreshing', articles: [old] });
    await app.resolve(1, [next, old]);
    expect(app.state(Source.LOL)).toMatchObject({ articles: [old], pending: [next] });

    app.reader.refresh();
    expect(app.state(Source.LOL)?.pending).toEqual([next]);
    await app.resolve(2, [latest, revised, old]);
    expect(app.state(Source.LOL)).toMatchObject({ articles: [old], pending: [latest, revised] });
    app.reader.showPending();
    expect(app.state(Source.LOL)).toMatchObject({ articles: [latest, revised, old], pending: [] });
  });

  it('updates corrected headlines and preserves separate announcements linking to the same URL', async () => {
    const app = setup();
    const first = article('old');
    const second = { ...first, title: 'second', date: '2026-12-30T12:00:00Z' };
    const corrected = { ...first, title: 'fixed', description: 'corrected' };
    app.load(league);
    await app.resolve(0, [first, second]);
    app.reader.refresh();
    await app.resolve(1, [corrected, second]);
    expect(app.state(Source.LOL)).toMatchObject({ articles: [corrected, second], pending: [] });
    app.reader.refresh();
    await app.resolve(2, [second, article('third')]);
    app.reader.showPending();
    expect(app.state(Source.LOL)?.articles).toEqual([second, article('third')]);
  });

  it('keeps a successful empty snapshot and pending entries when a refresh fails', async () => {
    const app = setup();
    const next = article('next');
    const latest = article('latest');
    app.load(league);
    await app.resolve(0, []);
    app.reader.refresh();
    await app.resolve(1, [next]);
    app.reader.refresh();
    await app.reject(2);
    expect(app.state(Source.LOL)).toMatchObject({ status: 'error', articles: [], pending: [next] });

    app.reader.retry(Source.LOL);
    app.reader.showPending();
    await app.resolve(3, [next, latest]);
    expect(app.state(Source.LOL)).toMatchObject({
      status: 'ready',
      articles: [next],
      pending: [latest],
    });
  });

  it('cancels ongoing work on disposal and does not publish late results', async () => {
    const app = setup();
    app.load(league);
    app.reader.dispose();
    expect(app.request(0).signal.aborted).toBe(true);
    const updates = app.onChange.mock.calls.length;
    await app.resolve(0, [article('late')]);
    expect(app.onChange).toHaveBeenCalledTimes(updates);
  });
});
