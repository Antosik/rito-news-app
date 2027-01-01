<script lang="ts">
  import { fetchFeed, fetchJobs, type Article, type Job } from '#lib/api/feeds.ts';
  import { dateLabel } from '#lib/labels.ts';
  import * as m from '#lib/paraglide/messages.js';
  import { prefs } from '#lib/preferences.svelte.ts';
  import Icon from '#lib/ui/Icon.svelte';

  let {
    url,
    region,
    locale,
    jobs,
  }: {
    url: string;
    region: string;
    locale: string;
    jobs: boolean;
  } = $props();

  type Result =
    { state: 'loading' } | { state: 'error' } | { state: 'ready'; rows: (Article | Job)[] };

  const options = $derived({ locale: prefs.ui });
  // Changing the subscription format shouldn't refetch the same JSON preview.
  const previewUrl = $derived(url);

  let result = $state<Result>({ state: 'loading' });
  let retryCount = $state(0);

  $effect(() => {
    void retryCount;
    const controller = new AbortController();
    result = { state: 'loading' };
    const request = jobs
      ? fetchJobs(previewUrl, controller.signal)
      : fetchFeed(previewUrl, controller.signal);
    void request.then(
      (rows) => {
        if (!controller.signal.aborted) result = { state: 'ready', rows: rows.slice(0, 3) };
      },
      () => {
        if (!controller.signal.aborted) result = { state: 'error' };
      },
    );
    return () => controller.abort();
  });
</script>

{#snippet item(row: Article | Job)}
  <div>
    <small>
      {#if 'office' in row}
        <span lang="en" dir="auto">{row.office}</span>
      {:else if row.date}
        <time datetime={row.date}>{dateLabel(row.date, prefs.ui)}</time>
      {/if}
    </small>
    <h3 lang={jobs ? 'en' : locale} dir="auto">{row.title}</h3>
    {#if 'description' in row && row.description}
      <p lang={locale} dir="auto">{row.description}</p>
    {/if}
  </div>
{/snippet}

<section class="preview">
  <h2>
    {jobs ? m.feeds_job_preview({}, options) : m.feeds_latest({}, options)}
    {region ? ` · ${region.toUpperCase()}` : ''}
  </h2>
  <div class="panel">
    <div class="rows">
      {#if result.state === 'loading'}
        <p class="pad">{m.feeds_preview_loading({}, options)}</p>
      {:else if result.state === 'ready'}
        {#each result.rows as row (row)}
          <a class="sample" href={row.url} rel="noopener noreferrer" target="_blank">
            {@render item(row)}
            <Icon name="external" size={18} />
          </a>
        {:else}
          <p class="pad">{m.feeds_preview_empty({}, options)}</p>
        {/each}
      {/if}
    </div>
    <div class={{ pad: result.state === 'error' }}>
      <p role="status">{result.state === 'error' ? m.feeds_preview_error({}, options) : ''}</p>
      {#if result.state === 'error'}
        <button type="button" class="btn" onclick={() => (retryCount += 1)}>
          <Icon name="refresh" size={16} />
          {m.retry({}, options)}
        </button>
      {/if}
    </div>
  </div>
</section>
