<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';

  import { fetchJobs, type Job } from '#lib/api/feeds.ts';
  import JobFiltersPanel from '#lib/careers/JobFilters.svelte';
  import JobRow from '#lib/careers/JobRow.svelte';
  import OfficeMap from '#lib/careers/OfficeMap.svelte';
  import {
    availableJobFilters,
    emptyJobFilters,
    filterJobs,
    jobFilterKeys,
    jobLinkLocale,
    jobOptions,
    officePoints,
    readJobParams,
    writeJobParams,
    type JobFilterKey,
    type JobFilters,
    type JobParams,
  } from '#lib/careers/jobs.ts';
  import { feedUrl, getLocales } from '#lib/feeds/catalog.ts';
  import { languageName, publicationLocale } from '#lib/labels.ts';
  import * as m from '#lib/paraglide/messages.js';
  import { prefs } from '#lib/preferences.svelte.ts';
  import Dialog from '#lib/ui/Dialog.svelte';
  import Heading from '#lib/ui/Heading.svelte';
  import Icon from '#lib/ui/Icon.svelte';
  import Language from '#lib/ui/Language.svelte';
  import Promo from '#lib/ui/Promo.svelte';

  const feedId = 'riotgames/jobs';
  const locales = getLocales(feedId);
  const pageSize = 30;
  const initialParams = readJobParams(new URLSearchParams());

  let mounted = $state(false);
  let pendingUrl = $state.raw<URL>();
  let snapshot = $state.raw<{ locale: string; jobs: Job[] }>();
  let loading = $state(true);
  let failed = $state(false);
  let retryCount = $state(0);
  let limit = $state(pageSize);
  let filterDialog = $state(false);
  let draft = $state.raw<JobFilters>(emptyJobFilters());
  let announcement = $state('');

  const locale = $derived({ locale: prefs.ui });
  const currentUrl = $derived(pendingUrl ?? page.shallow?.url ?? page.url);
  const params = $derived(mounted ? readJobParams(currentUrl.searchParams) : initialParams);
  const preferred = $derived(publicationLocale(feedId, prefs.locale));
  const linkLocale = $derived(jobLinkLocale(locales, params.links, preferred));

  const linkNotice = $derived.by(() => {
    if (snapshot && snapshot.locale !== linkLocale) {
      return m.jobs_previous_language({ language: languageName(snapshot.locale) }, locale);
    }
    if (prefs.ready && linkLocale === 'en' && (params.links || preferred) !== 'en') {
      return m.jobs_english_fallback({}, locale);
    }
    return '';
  });

  const options = $derived(jobOptions(snapshot?.jobs ?? []));
  const filters = $derived(snapshot ? availableJobFilters(params, options) : params);
  const filterCount = $derived(
    jobFilterKeys.reduce((total, key) => total + filters[key].length, 0),
  );
  const paginationKey = $derived(
    JSON.stringify([params.query, ...jobFilterKeys.map((key) => filters[key])]),
  );
  const { mapJobs, results } = $derived(filterJobs(snapshot?.jobs ?? [], params.query, filters));
  const points = $derived(officePoints(options.officeId, mapJobs, filters.officeId));
  const numbers = $derived(new Intl.NumberFormat(prefs.ui));

  onMount(() => {
    mounted = true;
  });

  $effect(() => {
    if (!mounted || !prefs.ready) return;
    void retryCount;

    const requested = linkLocale;
    const url = feedUrl(feedId, requested, '', 'json');
    const controller = new AbortController();
    const { signal } = controller;
    failed = !url;
    loading = !!url;

    if (url) {
      void fetchJobs(url, signal)
        .then((jobs) => {
          if (!signal.aborted) snapshot = { locale: requested, jobs };
        })
        .catch(() => {
          if (!signal.aborted) failed = true;
        })
        .finally(() => {
          if (!signal.aborted) loading = false;
        });
    }
    return () => controller.abort();
  });

  $effect(() => {
    void paginationKey;
    void snapshot;
    limit = pageSize;
  });

  $effect(() => {
    if (!snapshot) return;
    const text = m.jobs_results_count({ count: numbers.format(results.length) }, locale);
    const timer = setTimeout(() => (announcement = text), 300);
    return () => clearTimeout(timer);
  });

  function updateParams(changes: Partial<JobParams>) {
    if (!mounted) return;
    const url = writeJobParams(currentUrl, { ...params, ...changes });
    if (url.href === currentUrl.href) return;

    // Merge rapid edits into pendingUrl before navigation updates the page URL.
    pendingUrl = url;
    const finish = () => {
      if (pendingUrl === url) pendingUrl = undefined;
    };
    void goto(url, { shallow: true, replace: true, state: page.state, reset: false }).then(
      finish,
      finish,
    );
  }

  function setFilter(key: JobFilterKey, values: string[]) {
    updateParams({ [key]: values });
  }

  function toggleOffice(id: string) {
    const selected = filters.officeId;
    setFilter(
      'officeId',
      selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id],
    );
  }

  function openFilters() {
    const { officeId, craft, product } = filters;
    draft = { officeId, craft, product };
    filterDialog = true;
  }

  function applyFilters() {
    updateParams(draft);
    filterDialog = false;
  }

  function subscribe() {
    const search = new URLSearchParams({ locale: linkLocale });
    void goto(`/feeds/riotgames/jobs?${search}`);
  }
</script>

<Heading
  section="jobs"
  title={m.jobs_title({}, locale)}
  subtitle="Riot Games"
  bind:query={() => params.query, (query) => updateParams({ query })}
  bind:view={() => params.view, (view) => updateParams({ view: view === 'map' ? 'map' : 'list' })}
  count={filterCount}
  onfilters={openFilters}
  onsubscribe={subscribe}
/>

<div class="layout">
  <div class="rail">
    <aside class="panel filters job-filters" aria-label={m.filters({}, locale)}>
      <div class="desktop">
        <JobFiltersPanel {filters} {options} disabled={!snapshot} onchange={setFilter} />
      </div>
      <Language
        value={linkLocale}
        options={locales}
        title={m.link_language({}, locale)}
        onchange={(links) => updateParams({ links })}
      />
    </aside>
    <Promo game="jobs" single onclick={subscribe} />
  </div>
  <div class="job-content">
    <Language
      value={linkLocale}
      options={locales}
      title={m.link_language({}, locale)}
      compact
      onchange={(links) => updateParams({ links })}
    />
    {#if linkNotice}
      <div class="job-note">
        <Icon name="info" size={17} />
        {linkNotice}
      </div>
    {/if}

    {#if filterCount}
      <div class="chips">
        {#each jobFilterKeys as key (key)}
          {#each filters[key] as value (value)}
            {const label = $derived(
              options[key].find((option) => option.value === value)?.label ?? value,
            )}
            <button
              type="button"
              class="chip"
              aria-label={m.jobs_remove({ label }, locale)}
              onclick={() =>
                setFilter(
                  key,
                  filters[key].filter((item) => item !== value),
                )}
            >
              <span lang="en">{label}</span><Icon name="close" size={15} />
            </button>
          {/each}
        {/each}
        <button type="button" class="link" onclick={() => updateParams(emptyJobFilters())}>
          {m.jobs_clear_all({}, locale)}
        </button>
      </div>
    {/if}

    {#if failed}
      <div class="panel job-feedback">
        <p role="status">{m.jobs_load_failed({}, locale)}</p>
        <button type="button" class="btn" onclick={() => retryCount++}>
          {m.retry({}, locale)}
        </button>
      </div>
    {:else if loading}
      <p class="panel job-feedback">{m.jobs_loading({}, locale)}</p>
    {/if}

    {#if snapshot}
      {#if params.view === 'map' && mapJobs.length}
        <OfficeMap {points} selected={filters.officeId} ontoggle={toggleOffice} />
      {/if}

      <div class="total">
        <h2>{m.jobs_results({}, locale)} <span>{numbers.format(results.length)}</span></h2>
        {#if mapJobs.length}
          <button
            type="button"
            class="link"
            onclick={() => updateParams({ view: params.view === 'map' ? 'list' : 'map' })}
          >
            <Icon name={params.view === 'map' ? 'list' : 'map'} size={16} />
            {params.view === 'map' ? m.jobs_hide_map({}, locale) : m.jobs_show_map({}, locale)}
          </button>
        {/if}
      </div>

      {#if results.length}
        <ul class="panel rows job-rows" role="list">
          {#each results.slice(0, limit) as job (job)}
            <li><JobRow {job} /></li>
          {/each}
        </ul>
        {#if results.length > limit}
          <button type="button" class="btn more" onclick={() => (limit += pageSize)}>
            {m.show_more({}, locale)}
            <Icon name="down" size={16} />
          </button>
        {/if}
      {:else}
        <section class="panel empty">
          <Icon name="search" size={30} />
          <h2>{m.jobs_empty({}, locale)}</h2>
          {#if params.query || filterCount}
            <p>{m.jobs_empty_hint({}, locale)}</p>
            <button
              type="button"
              class="btn"
              onclick={() => updateParams({ ...emptyJobFilters(), query: '' })}
            >
              {m.reset({}, locale)}
            </button>
          {/if}
        </section>
      {/if}
    {/if}
    <span class="job-announcement" role="status">{announcement}</span>
  </div>
</div>

<Dialog title={m.filters({}, locale)} bind:open={filterDialog}>
  {#if filterDialog}
    <JobFiltersPanel
      filters={draft}
      {options}
      disabled={!snapshot}
      onchange={(key, values) => (draft = { ...draft, [key]: values })}
    />
  {/if}
  {#snippet actions()}
    <button type="button" class="link" onclick={() => (draft = emptyJobFilters())}>
      {m.reset({}, locale)}
    </button>
    <button type="button" class="btn primary" onclick={applyFilters}>
      {m.jobs_apply({}, locale)}
    </button>
  {/snippet}
</Dialog>

<style>
  .job-feedback {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;
    padding: 14px 16px;
    color: var(--muted);
  }

  .job-rows {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .job-announcement {
    position: absolute;
    clip-path: inset(50%);
    overflow: hidden;
    width: 1px;
    height: 1px;
    white-space: nowrap;
  }
</style>
