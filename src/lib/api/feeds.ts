export interface Article {
  date: string;
  title: string;
  description: string;
  url: string;
  image: string;
  category: string;
  categories?: string[];
  tags: string[];
}

export interface Job {
  title: string;
  office: string;
  officeId: string;
  craft: string;
  product: string;
  url: string;
}

type Row = Record<string, unknown>;

const isRow = (value: unknown): value is Row =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const strings = (value: unknown) => (Array.isArray(value) ? value.map(text).filter(Boolean) : []);

function httpUrl(value: unknown) {
  const url = text(value);
  if (!/^https?:\/\//i.test(url)) return '';
  try {
    new URL(url);
    return url;
  } catch {
    return '';
  }
}

function article(row: Row): Article | undefined {
  const title = text(row.title);
  const url = httpUrl(row.url);
  const date = text(row.date);
  if (!title || !url || !Number.isFinite(Date.parse(date))) return;
  const categories = strings(row.categories);
  return {
    title,
    url,
    date,
    description: text(row.description),
    image: httpUrl(row.image),
    category: text(row.category) || categories[0] || '',
    categories,
    tags: strings(row.tags),
  };
}

function job(row: Row): Job | undefined {
  const title = text(row.title);
  const url = httpUrl(row.url);
  if (!title || !url || !isRow(row.office)) return;
  return {
    title,
    url,
    office: text(row.office.name),
    officeId: text(row.office.id),
    craft: isRow(row.craft) ? text(row.craft.name) : '',
    product: text(row.products),
  };
}

async function load<T>(url: string, signal: AbortSignal, parse: (row: Row) => T | undefined) {
  signal.throwIfAborted();
  const controller = new AbortController();
  const request = controller.signal;
  const abort = () => controller.abort(signal.reason);

  signal.addEventListener('abort', abort, { once: true });
  const timeout = setTimeout(() => {
    controller.abort(new DOMException('Feed request timed out', 'TimeoutError'));
  }, 15_000);

  let rows: unknown;
  try {
    const response = await fetch(url, { signal: request, cache: 'no-cache' });
    request.throwIfAborted();
    if (!response.ok) throw new Error(`Feed returned HTTP ${response.status}`);
    rows = await response.json();
    request.throwIfAborted();
  } catch (error) {
    // Reading the body can report AbortError even when the deadline expired.
    throw request.aborted ? request.reason : error;
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
  }

  if (!Array.isArray(rows)) throw new Error('Expected a feed array');
  const items: T[] = [];
  for (const row of rows) {
    const item = isRow(row) ? parse(row) : undefined;
    if (item !== undefined) items.push(item);
  }
  // Empty status feeds are common. A non-empty but unreadable feed needs a retry.
  if (rows.length && !items.length) throw new Error('No valid feed entries');
  return items;
}

export const fetchFeed = (url: string, signal: AbortSignal) => load(url, signal, article);
export const fetchJobs = (url: string, signal: AbortSignal) => load(url, signal, job);
