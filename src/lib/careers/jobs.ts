import type { Job } from '../api/feeds';
import offices from '../api/offices.json';

export const jobFilterKeys = ['officeId', 'craft', 'product'] as const;
export type JobFilterKey = (typeof jobFilterKeys)[number];
export type JobFilters = Record<JobFilterKey, string[]>;
export type JobView = 'list' | 'map';
export type JobParams = JobFilters & { query: string; view: JobView; links: string };
export type JobOption = { value: string; label: string; count: number };
export type JobOptions = Record<JobFilterKey, JobOption[]>;
export type OfficePoint = JobOption & { coordinates: [number, number] | undefined };

const coordinates = new Map(
  offices.map(({ id, lat, lan }) => [String(id), [lat, lan] as [number, number]]),
);

export function emptyJobFilters(): JobFilters {
  return { officeId: [], craft: [], product: [] };
}

export function readJobParams(params: Pick<URLSearchParams, 'get' | 'getAll'>): JobParams {
  const filters = emptyJobFilters();
  for (const key of jobFilterKeys) {
    filters[key] = [...new Set(params.getAll(key).filter(Boolean))];
  }
  return {
    ...filters,
    query: params.get('q') ?? '',
    view: params.get('view') === 'map' ? 'map' : 'list',
    links: params.get('links') ?? '',
  };
}

export function writeJobParams(url: Pick<URL, 'href'>, state: JobParams): URL {
  const next = new URL(url.href);
  const params = next.searchParams;
  for (const key of jobFilterKeys) {
    params.delete(key);
    for (const value of state[key]) params.append(key, value);
  }
  for (const [key, value] of [
    ['q', state.query],
    ['view', state.view === 'map' ? 'map' : ''],
    ['links', state.links],
  ] as const) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  return next;
}

export function jobLinkLocale(available: readonly string[], override: string, preferred: string) {
  const requested = override || preferred;
  return available.includes(requested) ? requested : 'en';
}

export function jobOptions(jobs: readonly Job[]): JobOptions {
  const options = { officeId: [], craft: [], product: [] } as JobOptions;
  for (const key of jobFilterKeys) {
    const values = new Map<string, JobOption>();
    for (const job of jobs) {
      const value = job[key];
      if (!value) continue;
      const label = key === 'officeId' ? job.office : value;
      const option = values.get(value);
      if (option) {
        option.count++;
        if (option.label === value && label) option.label = label;
      } else {
        values.set(value, { value, label: label || value, count: 1 });
      }
    }
    options[key] = [...values.values()].sort((a, b) => a.label.localeCompare(b.label, 'en'));
  }
  return options;
}

export function availableJobFilters(filters: JobFilters, options: JobOptions): JobFilters {
  const available = emptyJobFilters();
  for (const key of jobFilterKeys) {
    available[key] = filters[key].filter((value) =>
      options[key].some((option) => option.value === value),
    );
  }
  return available;
}

export function filterJobs(jobs: readonly Job[], query: string, filters: JobFilters) {
  const search = query.trim().replace(/\s+/g, ' ').toLowerCase();
  const accepts = (job: Job, key: JobFilterKey) =>
    !filters[key].length || filters[key].includes(job[key]);
  const mapJobs = jobs.filter(
    (job) =>
      accepts(job, 'craft') &&
      accepts(job, 'product') &&
      (!search ||
        [job.title, job.office, job.craft, job.product]
          .join(' ')
          .replace(/\s+/g, ' ')
          .toLowerCase()
          .includes(search)),
  );
  return { mapJobs, results: mapJobs.filter((job) => accepts(job, 'officeId')) };
}

export function officePoints(
  offices: readonly JobOption[],
  mapJobs: readonly Job[],
  selected: readonly string[],
): OfficePoint[] {
  const counts = new Map<string, number>();
  for (const { officeId } of mapJobs) {
    counts.set(officeId, (counts.get(officeId) ?? 0) + 1);
  }
  return offices.flatMap(({ value, label }) => {
    const count = counts.get(value) ?? 0;
    return count || selected.includes(value)
      ? [{ value, label, count, coordinates: coordinates.get(value) }]
      : [];
  });
}
