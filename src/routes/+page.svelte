<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onDestroy, tick, untrack } from 'svelte';

  import { fetchFeed } from '#lib/api/feeds.ts';
  import { feedUrl, getLocales } from '#lib/feeds/catalog.ts';
  import {
    dateLabel,
    languageName,
    languageOptions,
    publicationLocale,
    sourceFeed,
    sourceIds,
    sourceName,
  } from '#lib/labels.ts';
  import { m } from '#lib/paraglide/messages.js';
  import { prefs } from '#lib/preferences.svelte.ts';
  import { createReaderRequests, type FeedState } from '#lib/reader/requests.ts';
  import StoryRow from '#lib/reader/Story.svelte';
  import { groupStories, type Story, type StoryEntry } from '#lib/reader/stories.ts';
  import type { Source } from '#lib/types/sources.ts';
  import Copy from '#lib/ui/Copy.svelte';
  import Dialog from '#lib/ui/Dialog.svelte';
  import Game from '#lib/ui/Game.svelte';
  import Heading from '#lib/ui/Heading.svelte';
  import Icon from '#lib/ui/Icon.svelte';
  import Language from '#lib/ui/Language.svelte';
  import Promo from '#lib/ui/Promo.svelte';

  const pageSize = 30;

  let query = $state('');
  let limit = $state(pageSize);
  let englishSources = $state<Source[]>([]);
  let draftSources = $state<Source[]>([]);
  let feeds = $state.raw<FeedState[]>([]);
  let refreshRequested = $state(false);
  let showAvailableLanguages = $state(false);
  let languageQuery = $state('');

  type ReaderDialog =
    | { kind: 'filters' }
    | { kind: 'links'; story: Story }
    | { kind: 'subscriptions' }
    | { kind: 'unavailable'; source: Source };

  let dialog = $state<ReaderDialog>({ kind: 'filters' });
  let dialogOpen = $state(false);

  const reader = createReaderRequests(fetchFeed, (snapshot) => {
    feeds = snapshot;
  });
  onDestroy(reader.dispose);

  let selected = $derived(
    sourceIds.filter((source) => !prefs.sources.length || prefs.sources.includes(source)),
  );
  let filtered = $derived(!!query.trim() || selected.length < sourceIds.length);
  let promoGames = $derived(new Set(selected.map((source) => sourceFeed(source).split('/')[0])));
  let sources = $derived(
    selected.map((source) => {
      const id = sourceFeed(source);
      const english = englishSources.includes(source);
      const englishLocale = publicationLocale(id, 'en-us');
      const locale = english ? englishLocale : publicationLocale(id, prefs.locale);
      return {
        source,
        english,
        englishLocale,
        locale,
        url: locale ? feedUrl(id, locale, '', 'json') : '',
        rss: locale ? feedUrl(id, locale) : '',
        href: feedPath(source, locale || prefs.locale),
      };
    }),
  );
  let requests = $derived(prefs.ready ? sources.filter(({ url }) => url) : []);

  $effect(() => {
    const next = requests;
    untrack(() => reader.sync(next));
  });

  let results = $derived(
    sources.map((source) => ({
      ...source,
      feed: feeds.find(
        (feed) =>
          feed.source === source.source && feed.url === source.url && feed.locale === source.locale,
      ),
    })),
  );
  let loading = $derived(
    !prefs.ready || results.some(({ url, feed }) => url && (!feed || feed.status === 'loading')),
  );
  let refreshing = $derived(results.some(({ feed }) => feed?.status === 'refreshing'));
  let canRefresh = $derived(
    prefs.ready &&
      !refreshing &&
      results.some(({ feed }) => feed?.status === 'ready' || feed?.status === 'error'),
  );
  let hasErrors = $derived(results.some(({ feed }) => feed?.status === 'error'));

  let stories = $derived.by(() => {
    const entries: StoryEntry[] = [];
    for (const { feed, source, english, locale } of results) {
      if (!feed) continue;
      for (const article of feed.articles ?? [])
        entries.push({ article, source, locale, english, pending: false });
      for (const article of feed.pending)
        entries.push({ article, source, locale, english, pending: true });
    }
    return groupStories(entries, sourceName);
  });
  let hasUpdates = $derived(stories.some((story) => story.pending));

  $effect(() => {
    // A new link to an existing story leaves no update button to accept the replacement.
    if (!loading && !refreshing && !hasUpdates && feeds.some((feed) => feed.replacement)) {
      reader.showPending();
    }
  });

  let visible = $derived.by(() => {
    const term = searchTerm(query);
    return stories.filter((story) => !story.pending && story.searchText.includes(term));
  });
  let showEmpty = $derived(
    !loading &&
      !hasUpdates &&
      !visible.length &&
      results.some(({ feed }) => feed?.status === 'ready'),
  );

  let weekdays = $derived(new Intl.DateTimeFormat(prefs.ui, { weekday: 'long' }));
  let days = $derived.by(() => {
    const sections = new Map<
      string,
      { date: string; label: string; weekday: string; items: Story[] }
    >();
    for (const story of visible.slice(0, limit)) {
      const label = dateLabel(story.date, prefs.ui);
      const day = sections.get(label);
      if (day) day.items.push(story);
      else
        sections.set(label, {
          date: story.date,
          label,
          weekday: weekdays.format(new Date(story.date)),
          items: [story],
        });
    }
    return [...sections.values()];
  });

  function searchTerm(text: string) {
    return text.trim().toLocaleLowerCase();
  }

  function setQuery(value: string) {
    query = value;
    limit = pageSize;
  }

  function setView(view: 'list' | 'cards' | 'map') {
    if (view === 'list' || view === 'cards') prefs.view = view;
  }

  function setSources(next: Source[]) {
    prefs.sources = next;
    limit = pageSize;
    refreshRequested = false;
  }

  function setLocale(locale: string) {
    if (locale === prefs.locale) return;
    prefs.locale = locale;
    englishSources = [];
    limit = pageSize;
    refreshRequested = false;

    const url = new URL(location.href);
    url.searchParams.set('locale', locale);
    void goto(url, { shallow: true, replace: true, state: page.state, reset: false });
  }

  function readEnglish(source: Source) {
    if (englishSources.includes(source)) return;
    englishSources = [...englishSources, source];
    refreshRequested = false;
  }

  function refresh() {
    refreshRequested = true;
    reader.refresh();
  }

  function showPending() {
    refreshRequested = false;
    reader.showPending();
  }

  async function showMore(event: MouseEvent) {
    const firstNew = limit;
    limit += pageSize;

    // Continue keyboard navigation at the first newly revealed story.
    if (event.detail === 0) {
      await tick();
      document.querySelectorAll<HTMLAnchorElement>('#results [data-story-link]')[firstNew]?.focus();
    }
  }

  function openFilters() {
    draftSources = [...prefs.sources];
    dialog = { kind: 'filters' };
    dialogOpen = true;
  }

  function openLinks(story: Story) {
    dialog = { kind: 'links', story };
    dialogOpen = true;
  }

  function feedPath(source: Source, locale: string) {
    const params = new URLSearchParams({ locale });
    return `/feeds/${sourceFeed(source)}?${params}`;
  }

  function subscribe() {
    const [single] = sources;
    if (sources.length === 1 && single) {
      if (single.rss) {
        void goto(single.href);
        return;
      }
      showAvailableLanguages = false;
      languageQuery = '';
      dialog = { kind: 'unavailable', source: single.source };
    } else {
      dialog = { kind: 'subscriptions' };
    }
    dialogOpen = true;
  }

  let dialogTitle = $derived.by(() => {
    switch (dialog.kind) {
      case 'filters':
        return m.filters({}, { locale: prefs.ui });
      case 'links':
        return dialog.story.title;
      case 'subscriptions':
        return m.reader_subscriptions({}, { locale: prefs.ui });
      case 'unavailable':
        return showAvailableLanguages
          ? m.reader_feed_language({}, { locale: prefs.ui })
          : sourceName(dialog.source);
    }
  });
</script>

{#snippet sourceList(picked: Source[], onchange: (next: Source[]) => void)}
  <div class="filter-head">
    <h2>{m.reader_sources({}, { locale: prefs.ui })}</h2>
    <button
      type="button"
      class="link"
      onclick={() => onchange(picked.length === sourceIds.length ? [] : [...sourceIds])}
    >
      {picked.length === sourceIds.length
        ? m.reader_deselect_all({}, { locale: prefs.ui })
        : m.reader_select_all({}, { locale: prefs.ui })}
    </button>
  </div>
  <small class="selection-hint" hidden={picked.length > 0}>
    {m.reader_selection_hint({}, { locale: prefs.ui })}
  </small>
  <div class="source-list">
    {#each sourceIds as source (source)}
      <label class="choice">
        <Game id={source} />
        <span>{sourceName(source)}</span>
        <input
          type="checkbox"
          name="source"
          value={source}
          checked={picked.includes(source)}
          onchange={({ currentTarget }) =>
            onchange(
              currentTarget.checked ? [...picked, source] : picked.filter((id) => id !== source),
            )}
        />
      </label>
    {/each}
  </div>
{/snippet}

<Heading
  section="news"
  title={m.reader_title({}, { locale: prefs.ui })}
  bind:query={() => query, setQuery}
  bind:view={() => prefs.view, setView}
  count={prefs.sources.length === sourceIds.length ? 0 : prefs.sources.length}
  onfilters={openFilters}
  onsubscribe={subscribe}
/>

<div class="layout">
  <div class="rail">
    <aside class="panel filters">
      <Language value={prefs.locale} onchange={setLocale} />
      <div class="sources">{@render sourceList(prefs.sources, setSources)}</div>
    </aside>
    <Promo
      game={promoGames.size === 1 ? ([...promoGames][0] ?? 'riotgames') : 'riotgames'}
      single={selected.length === 1}
      onclick={subscribe}
    />
  </div>

  <div>
    <div class="reader-tools">
      <Language value={prefs.locale} onchange={setLocale} compact />
      <button type="button" class="link" disabled={!canRefresh} onclick={refresh}>
        <Icon name="refresh" size={16} />
        {m.reader_refresh({}, { locale: prefs.ui })}
      </button>
    </div>

    <div class="reader-status">
      <span role="status">
        {#if hasUpdates}
          <span class="visually-hidden">
            {m.reader_updates_available({}, { locale: prefs.ui })}
          </span>
        {:else if refreshing}
          {m.reader_refreshing({}, { locale: prefs.ui })}
        {:else if loading}
          {m.reader_loading({}, { locale: prefs.ui })}
        {:else if refreshRequested && !hasErrors}
          {m.reader_no_updates({}, { locale: prefs.ui })}
        {/if}
      </span>
    </div>

    <div id="results">
      {#if prefs.ready}
        {#each results as result (result.source)}
          {#if !result.url || result.feed?.status === 'error'}
            <div class="panel warning">
              <Game id={result.source} />
              <div>
                <b>{sourceName(result.source)}</b>
                <p>
                  {result.url
                    ? m.reader_source_error({}, { locale: prefs.ui })
                    : m.reader_source_unavailable({}, { locale: prefs.ui })}
                </p>
              </div>
              {#if result.url}
                <button type="button" class="link" onclick={() => reader.retry(result.source)}>
                  {m.retry({}, { locale: prefs.ui })}
                </button>
              {:else if result.englishLocale}
                <button type="button" class="link" onclick={() => readEnglish(result.source)}>
                  {m.reader_read_english({}, { locale: prefs.ui })}
                </button>
              {/if}
            </div>
          {/if}
        {/each}
      {/if}

      {#if hasUpdates}
        <div class="panel warning">
          <div>
            {m.reader_updates_available({}, { locale: prefs.ui })}
          </div>
          <button type="button" class="link" onclick={showPending}>
            {m.reader_show_updates({}, { locale: prefs.ui })}
          </button>
        </div>
      {/if}

      {#each days as day (day.label)}
        <section class="day">
          <h2><time datetime={day.date}>{day.label}</time><span>{day.weekday}</span></h2>
          <div class={prefs.view === 'cards' ? 'cards' : 'panel rows'}>
            {#each day.items as story (story.key)}
              <StoryRow
                item={story}
                card={prefs.view === 'cards'}
                onlinks={() => openLinks(story)}
              />
            {/each}
          </div>
        </section>
      {/each}

      {#if visible.length > limit}
        <button type="button" class="btn more" onclick={showMore}>
          {m.show_more({}, { locale: prefs.ui })}<Icon name="down" size={16} />
        </button>
      {:else if showEmpty}
        <section class="panel empty">
          {#if filtered}
            <Icon name="search" size={30} />
            <h2>{m.no_results({}, { locale: prefs.ui })}</h2>
            <p>{m.reader_empty_hint({}, { locale: prefs.ui })}</p>
            <button
              type="button"
              class="btn"
              onclick={() => {
                setQuery('');
                setSources([...sourceIds]);
              }}
            >
              {m.reset({}, { locale: prefs.ui })}
            </button>
          {:else}
            <h2>{m.reader_empty_title({}, { locale: prefs.ui })}</h2>
          {/if}
        </section>
      {/if}
    </div>
  </div>
</div>

{#snippet dialogActions()}
  {#if dialog.kind === 'filters'}
    <button
      type="button"
      class="btn primary"
      onclick={() => {
        setSources(draftSources.length ? [...draftSources] : [...sourceIds]);
        dialogOpen = false;
      }}
    >
      {m.reader_apply_sources({}, { locale: prefs.ui })}
    </button>
  {:else if dialog.kind === 'subscriptions'}
    <a
      class="btn"
      href="/feeds"
      onclick={() => {
        dialogOpen = false;
      }}
    >
      {m.reader_all_feeds({}, { locale: prefs.ui })}<Icon name="right" size={16} />
    </a>
  {:else if dialog.kind === 'unavailable' && !showAvailableLanguages}
    {const source = $derived(dialog.source)}
    {const english = $derived(sources.find((result) => result.source === source)?.englishLocale)}
    <button
      type="button"
      class="link"
      onclick={() => {
        showAvailableLanguages = true;
      }}
    >
      {m.reader_other_language({}, { locale: prefs.ui })}
    </button>
    {#if english}
      <a
        class="btn primary"
        href={feedPath(source, english)}
        onclick={() => {
          dialogOpen = false;
        }}
      >
        {m.reader_use_english({}, { locale: prefs.ui })}
      </a>
    {/if}
  {/if}
{/snippet}

<Dialog
  title={dialogTitle}
  bind:open={dialogOpen}
  actions={dialog.kind === 'links' || (dialog.kind === 'unavailable' && showAvailableLanguages)
    ? undefined
    : dialogActions}
>
  {#if dialog.kind === 'filters'}
    {@render sourceList(draftSources, (value) => {
      draftSources = value;
    })}
  {:else if dialog.kind === 'links'}
    <div class="pick-list">
      {#each dialog.story.links as link (link.source)}
        <a
          href={link.url}
          rel="noopener noreferrer"
          target="_blank"
          onclick={() => {
            dialogOpen = false;
          }}
        >
          <Game id={link.source} />{sourceName(link.source)}<Icon name="external" size={18} />
        </a>
      {/each}
    </div>
  {:else if dialog.kind === 'subscriptions'}
    <div class="subscriptions">
      {#each sources as result (result.source)}
        <div>
          <a
            href={result.href}
            onclick={() => {
              dialogOpen = false;
            }}
          >
            <Game id={result.source} />
            <span>
              {sourceName(result.source)}
              <small>
                {result.rss
                  ? languageName(result.locale)
                  : m.reader_choose_language({}, { locale: prefs.ui })}
              </small>
            </span>
          </a>
          {#if result.rss}
            <Copy
              url={result.rss}
              compact
              label={m.reader_copy_rss({ source: sourceName(result.source) }, { locale: prefs.ui })}
            />
          {/if}
        </div>
      {/each}
    </div>
  {:else if showAvailableLanguages}
    {const source = $derived(dialog.source)}
    {const options = $derived(languageOptions(getLocales(sourceFeed(source)), prefs.ui))}
    {const term = $derived(searchTerm(languageQuery))}
    {const choices = $derived(options.filter(({ match }) => match.includes(term)))}
    <label class="search">
      <Icon name="search" />
      <input
        type="search"
        bind:value={languageQuery}
        aria-label={m.language_find({}, { locale: prefs.ui })}
        placeholder={m.language_find({}, { locale: prefs.ui })}
        autocomplete="off"
      />
    </label>
    <div class="pick-list">
      {#each choices as { value, label } (value)}
        <a
          href={feedPath(source, value)}
          onclick={() => {
            dialogOpen = false;
          }}
        >
          <span lang={value}>{label}</span><small>{value}</small>
        </a>
      {:else}
        <p>{m.no_results({}, { locale: prefs.ui })}</p>
      {/each}
    </div>
  {:else}
    <p>{m.reader_source_unavailable({}, { locale: prefs.ui })}</p>
  {/if}
</Dialog>

<style>
  .reader-tools {
    display: flex;
    float: right;
    margin: -2px 0 0 14px;
  }
  .reader-tools .link {
    font-size: 0.8125rem;
  }
  .reader-tools .link:disabled {
    opacity: 0.6;
  }
  .reader-status {
    color: var(--muted);
    font-size: 0.875rem;
  }
  .reader-status span:not(:empty) {
    display: block;
    padding-block: 4px 14px;
  }
  .reader-status:has(.visually-hidden) span {
    padding: 0;
  }
  #results:has(> .warning:first-child, > .empty:first-child) {
    clear: both;
    padding-top: 10px;
  }

  @media (width <= 900px) {
    .reader-tools {
      float: none;
      flex-wrap: wrap;
      margin: 0;
      justify-content: space-between;
      align-items: baseline;
      gap: 8px;
    }
    .reader-tools .link {
      min-height: 44px;
    }
  }
</style>
