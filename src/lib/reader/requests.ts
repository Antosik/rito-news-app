import type { Article } from '../api/feeds';
import type { Source } from '../types/sources';

export interface FeedRequest {
  source: Source;
  locale: string;
  url: string;
}

export interface FeedState extends FeedRequest {
  status: 'loading' | 'refreshing' | 'ready' | 'error';
  articles: Article[] | undefined;
  pending: Article[];
  replacement?: Article[];
}

// Announcements can reuse both the UID and URL. The date distinguishes them
// without treating headline corrections as new publications.
const articleIdentity = (article: Article) => `${article.date} ${article.url}`;

export function createReaderRequests(
  fetchFeed: (url: string, signal: AbortSignal) => Promise<Article[]>,
  onChange: (feeds: FeedState[]) => void,
) {
  const feeds = new Map<Source, FeedState>();
  const active = new Map<Source, AbortController>();
  const publish = () => onChange([...feeds.values()]);

  function cancel(source: Source) {
    const controller = active.get(source);
    active.delete(source);
    controller?.abort();
  }

  async function load(feed: FeedState) {
    const { source } = feed;
    if (active.has(source)) return;

    const controller = new AbortController();
    active.set(source, controller);
    feeds.set(source, { ...feed, status: feed.articles ? 'refreshing' : 'loading' });
    publish();

    try {
      const articles = await fetchFeed(feed.url, controller.signal);
      // Read the current snapshot: pending entries may have been revealed during the request.
      const current = feeds.get(source);
      if (!current || active.get(source) !== controller) return;
      if (current.articles) {
        const seen = new Set(current.articles.map(articleIdentity));
        const pending = articles.filter((article) => !seen.has(articleIdentity(article)));
        // Keep a stable timeline until the user accepts the complete new snapshot.
        feeds.set(source, {
          ...current,
          articles: pending.length ? current.articles : articles,
          pending,
          replacement: pending.length ? articles : undefined,
          status: 'ready',
        });
      } else {
        feeds.set(source, { ...current, articles, status: 'ready' });
      }
    } catch {
      const current = feeds.get(source);
      if (current && active.get(source) === controller)
        feeds.set(source, { ...current, status: 'error' });
    } finally {
      if (active.get(source) === controller) {
        active.delete(source);
        publish();
      }
    }
  }

  return {
    sync(requests: FeedRequest[]) {
      const wanted = new Map(requests.map((request) => [request.source, request]));
      let removed = false;
      for (const [source, feed] of feeds) {
        const request = wanted.get(source);
        if (request?.url === feed.url && request.locale === feed.locale) continue;
        cancel(source);
        feeds.delete(source);
        removed = true;
      }
      if (removed) publish();

      for (const request of wanted.values()) {
        if (feeds.has(request.source)) continue;
        void load({ ...request, articles: undefined, pending: [], status: 'loading' });
      }
    },
    retry(source: Source) {
      const feed = feeds.get(source);
      if (feed?.status === 'error') void load(feed);
    },
    refresh() {
      for (const feed of feeds.values()) void load(feed);
    },
    showPending() {
      for (const [source, feed] of feeds) {
        if (feed.replacement) {
          feeds.set(source, {
            ...feed,
            articles: feed.replacement,
            replacement: undefined,
            pending: [],
          });
        }
      }
      publish();
    },
    dispose() {
      for (const source of active.keys()) cancel(source);
      feeds.clear();
    },
  };
}
