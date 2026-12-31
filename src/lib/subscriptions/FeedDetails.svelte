<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { feedUrl, formats, getLocales, getRegions } from '#lib/feeds/catalog.ts';
  import { games, publicationLocale } from '#lib/labels.ts';
  import * as m from '#lib/paraglide/messages.js';
  import { prefs } from '#lib/preferences.svelte.ts';
  import Copy from '#lib/ui/Copy.svelte';
  import Icon from '#lib/ui/Icon.svelte';
  import Language from '#lib/ui/Language.svelte';
  import {
    kindLabels,
    lastQueries,
    officialSource,
    regionNames,
    type FeedGame,
    type FeedKind,
  } from './catalog';
  import GameBanner from './GameBanner.svelte';
  import Preview from './Preview.svelte';
  import Regions from './Regions.svelte';

  let { game, kind }: { game: FeedGame; kind: FeedKind } = $props();

  const formatKeys = ['rss', 'atom', 'jsonfeed', 'json'] as const;
  type Format = (typeof formatKeys)[number];

  const queryKeys = new Set(['locale', 'region', 'format']);
  const alternates = [
    { key: 'rss', mime: 'application/rss+xml' },
    { key: 'atom', mime: 'application/atom+xml' },
    { key: 'jsonfeed', mime: 'application/feed+json' },
  ] as const;
  const formatDescriptions = {
    rss: m.feeds_format_rss,
    atom: m.feeds_format_atom,
    jsonfeed: m.feeds_format_jsonfeed,
    json: m.feeds_format_json,
  };
  const metaDescriptions = {
    news: m.feeds_meta_news,
    esports: m.feeds_meta_esports,
    status: m.feeds_meta_status,
    jobs: m.feeds_meta_jobs,
  };

  let mounted = $state(false);

  onMount(() => {
    mounted = true;
  });

  const id = $derived(`${game}/${kind}`);
  const options = $derived({ locale: prefs.ui });
  const kindLabel = $derived(kindLabels[kind]({}, options));
  const gameLabel = $derived(games[game] ?? game);
  const title = $derived(`${gameLabel} · ${kindLabel} · rito.news`);
  const description = $derived(metaDescriptions[kind]({ game: gameLabel }, options));
  const status = $derived(kind === 'status');
  const jobs = $derived(kind === 'jobs');

  const params = $derived(mounted ? (page.shallow?.url ?? page.url).searchParams : null);

  const regions = $derived(getRegions(id));
  const selected = $derived([
    ...new Set(params?.getAll('region').filter((region) => regions.includes(region))),
  ]);
  const locale = $derived(params?.get('locale') ?? publicationLocale(id, prefs.locale));
  const allowed = $derived(getLocales(id, selected));
  const valid = $derived(allowed.includes(locale));
  const format = $derived(formatKeys.find((key) => key === params?.get('format')) ?? 'rss');

  const linkRegions = $derived(valid ? (status ? selected : ['']) : []);
  const links = $derived(
    linkRegions
      .map((region) => ({
        region,
        url: feedUrl(id, locale, region, format),
        previewUrl: feedUrl(id, locale, region, 'json'),
      }))
      .filter(({ url }) => url),
  );
  const onlyRegion = $derived(linkRegions.length === 1 ? linkRegions[0] : undefined);
  const english = $derived(game === 'riotgames' ? 'en' : 'en-us');

  $effect(() => {
    if (!params) return;

    const saved = new URLSearchParams();
    for (const [key, value] of params) {
      if (queryKeys.has(key)) saved.append(key, value);
    }

    const query = saved.toString();
    if (query) lastQueries.set(id, `?${query}`);
    else lastQueries.delete(id);
  });

  function write(nextLocale: string, nextRegions: string[], nextFormat: Format) {
    const url = new URL(window.location.href);
    for (const key of queryKeys) url.searchParams.delete(key);
    url.searchParams.set('locale', nextLocale);
    for (const region of nextRegions) url.searchParams.append('region', region);
    url.searchParams.set('format', nextFormat);
    void goto(url, { shallow: true, replace: true, state: page.state, reset: false });
  }

  function selectFormat(event: MouseEvent, next: Format) {
    // Keep direct feed links for opening in a new tab or copying from the context menu.
    if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    event.preventDefault();
    write(locale, selected, next);
  }
</script>

<svelte:head>
  <title>{title}</title>
  <meta property="og:title" content={title} />
  <meta name="description" content={description} />
  <meta property="og:description" content={description} />
  {#each linkRegions as region (region)}
    {#each alternates as { key, mime } (key)}
      {const url = $derived(feedUrl(id, locale, region, key))}
      {#if url}
        <link
          rel="alternate"
          type={mime}
          hreflang={locale}
          title={`${gameLabel} · ${kindLabel}${region ? ` ${region.toUpperCase()}` : ''} · ${formats[key]}`}
          href={url}
        />
      {/if}
    {/each}
  {/each}
</svelte:head>

<a class="crumb" href="/feeds"><Icon name="back" size={17} />{m.feeds_all_link({}, options)}</a>
<div class="heading">
  <h1>{kindLabel} <span class="desktop">· {gameLabel}</span></h1>
</div>
<div class="feed-layout">
  <aside class="panel feed-settings">
    <GameBanner {game} />
    <div class="pad">
      {#if status}
        <Regions
          {id}
          {locale}
          {valid}
          {selected}
          onchange={(nextRegions, nextLocale) => write(nextLocale, nextRegions, format)}
        />
      {/if}

      <div class="control">
        <Language
          value={valid ? locale : ''}
          options={allowed}
          title={jobs ? m.link_language({}, options) : undefined}
          onchange={(nextLocale) => write(nextLocale, selected, format)}
        />
        {#if !valid}
          <p class="notice">{m.feeds_language_unavailable({}, options)}</p>
          {#if allowed.includes(english)}
            <button type="button" class="btn" onclick={() => write(english, selected, format)}>
              {m.feeds_use_english({}, options)}
            </button>
          {/if}
        {/if}
      </div>

      <a class="link" href={officialSource(game, kind)} rel="noopener noreferrer" target="_blank">
        {m.feeds_official_source({}, options)}<Icon name="external" size={16} />
      </a>
    </div>
  </aside>

  <div>
    <section class="panel pad builder">
      <h2>{m.feeds_url({}, options)}</h2>
      <div class="tabs" role="group" aria-label={m.feeds_format({}, options)}>
        {#each formatKeys as key (key)}
          {const directUrl = $derived(
            onlyRegion === undefined ? '' : feedUrl(id, locale, onlyRegion, key),
          )}
          {#if directUrl}
            <a
              href={directUrl}
              aria-current={key === format ? 'true' : undefined}
              onclick={(event) => selectFormat(event, key)}
            >
              {formats[key]}
            </a>
          {:else}
            <button
              type="button"
              aria-pressed={key === format}
              onclick={() => write(locale, selected, key)}
            >
              {formats[key]}
            </button>
          {/if}
        {/each}
      </div>
      <p class="help">{formatDescriptions[format]({}, options)}</p>

      {#each links as { region, url } (region)}
        {const regionLabel = $derived(
          region ? `${regionNames[region] ?? region} · ${region.toUpperCase()}` : '',
        )}
        <div class="url-block">
          {#if region}<b lang="en">{regionLabel}</b>{/if}
          <div class="address">
            <code>{url}</code>
            <Copy
              {url}
              label={region
                ? `${m.feeds_copy({}, options)} · ${regionLabel}`
                : m.feeds_copy({}, options)}
            />
            <a
              class="link"
              href={url}
              rel="noopener noreferrer"
              target="_blank"
              aria-label={region ? `${m.feeds_open({}, options)} · ${regionLabel}` : undefined}
            >
              {m.feeds_open({}, options)}<Icon name="external" size={16} />
            </a>
          </div>
        </div>
      {/each}

      {#if valid && status && !selected.length}
        <p class="prompt">{m.feeds_prompt_server({}, options)}</p>
      {/if}

      {#if links.length && format !== 'json'}
        <details>
          <summary>{m.feeds_how_to_title({}, options)}</summary>
          <p>{m.feeds_how_to_body({}, options)}</p>
        </details>
      {/if}
    </section>

    {#if mounted && prefs.ready}
      {#each links.filter(({ previewUrl }) => previewUrl) as { region, previewUrl } (previewUrl)}
        <Preview url={previewUrl} {region} {locale} {jobs} />
      {/each}
    {/if}
  </div>
</div>

<style>
  .control > .btn {
    margin-block-start: 8px;
  }
</style>
