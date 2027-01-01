import { describe, expect, it } from 'vitest';

import type { Job } from '#lib/api/feeds.ts';
import {
  availableJobFilters,
  emptyJobFilters,
  filterJobs,
  jobLinkLocale,
  jobOptions,
  officePoints,
  readJobParams,
  writeJobParams,
} from './jobs';

const job = (details: Partial<Job> = {}): Job => ({
  title: 'Systems Engineer',
  office: 'London',
  officeId: '22781',
  craft: 'Engineering',
  product: 'VALORANT',
  url: 'https://www.riotgames.com/en/work-with-us/job/1',
  ...details,
});

const london = job();
const sydney = job({ title: 'Art Director', office: 'Sydney', officeId: '1427', craft: 'Art' });
const guangzhou = job({ office: 'Guangzhou', officeId: '274922', craft: '', product: '' });
const unmapped = job({
  title: 'Community   Lead',
  office: 'New Office',
  officeId: '999999',
  craft: '',
  product: 'Teamfight Tactics',
});
const jobs = [london, sydney, guangzhou, unmapped, job({ title: 'UI Engineer' })];

describe('job filters', () => {
  it('searches title, office, craft and product without removing incomplete jobs', () => {
    const filters = emptyJobFilters();
    expect(filterJobs(jobs, '', filters).results).toEqual(jobs);
    expect(filterJobs(jobs, 'community lead', filters).results).toEqual([unmapped]);
    expect(filterJobs(jobs, '  new OFFICE teamfight  ', filters).results).toEqual([unmapped]);
    expect(filterJobs(jobs, 'LONDON engineering valorant', filters).results).toHaveLength(2);
  });

  it('combines values within a filter and intersects filters; ignores the office filter for map jobs', () => {
    const filters = { officeId: ['22781'], craft: ['Engineering', 'Art'], product: ['VALORANT'] };
    const { mapJobs, results } = filterJobs(jobs, '', filters);
    expect(mapJobs).toEqual([london, sydney, jobs[4]]);
    expect(results).toEqual([london, jobs[4]]);
  });

  it('offers real offices and nonempty categories with full-feed counts', () => {
    const options = jobOptions(jobs);
    expect(options.officeId).toEqual([
      { value: '274922', label: 'Guangzhou', count: 1 },
      { value: '22781', label: 'London', count: 2 },
      { value: '999999', label: 'New Office', count: 1 },
      { value: '1427', label: 'Sydney', count: 1 },
    ]);
    expect(options.craft).toEqual([
      { value: 'Art', label: 'Art', count: 1 },
      { value: 'Engineering', label: 'Engineering', count: 2 },
    ]);
    expect(options.product.map(({ value }) => value)).toEqual(['Teamfight Tactics', 'VALORANT']);
    expect(
      availableJobFilters({ ...emptyJobFilters(), officeId: ['884', '999999'] }, options),
    ).toEqual({ ...emptyJobFilters(), officeId: ['999999'] });
  });

  it('uses the coordinate table only for map positions and retains selected offices at zero', () => {
    const points = officePoints(jobOptions(jobs).officeId, [london, unmapped], ['1427']);

    expect(points).toEqual([
      { value: '22781', label: 'London', count: 1, coordinates: [51.5072, -0.1276] },
      { value: '999999', label: 'New Office', count: 1, coordinates: undefined },
      { value: '1427', label: 'Sydney', count: 0, coordinates: expect.any(Array) },
    ]);
  });
});

describe('job URL', () => {
  it('round-trips job filters without changing the global locale or other parameters', () => {
    const url = new URL(
      'https://example.test/jobs?locale=ru-ru&extra=1&officeId=1427&officeId=1427&craft=#jobs',
    );
    const state = readJobParams(url.searchParams);
    expect(state).toEqual({
      ...emptyJobFilters(),
      officeId: ['1427'],
      query: '',
      view: 'list',
      links: '',
    });
    const next = writeJobParams(url, { ...state, query: 'UI & UX', view: 'map', links: 'ru' });
    expect(readJobParams(next.searchParams)).toEqual({
      ...state,
      query: 'UI & UX',
      view: 'map',
      links: 'ru',
    });
    expect(next.searchParams.get('locale')).toBe('ru-ru');
    expect(next.searchParams.get('extra')).toBe('1');
    expect(next.hash).toBe('#jobs');
    expect(url.searchParams.has('links')).toBe(false);
  });

  it('falls back to English for an unsupported corporate locale', () => {
    const locales = ['en', 'ru', 'es-419'];
    expect(jobLinkLocale(locales, '', 'es-419')).toBe('es-419');
    expect(jobLinkLocale(locales, 'ru', 'en')).toBe('ru');
    expect(jobLinkLocale(locales, 'ru-ru', 'es-419')).toBe('en');
    expect(jobLinkLocale(locales, '', '')).toBe('en');
  });
});
