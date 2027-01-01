<script lang="ts">
  import { games } from '#lib/labels.ts';
  import * as m from '#lib/paraglide/messages.js';
  import { prefs } from '#lib/preferences.svelte.ts';
  import { feedEntries, kindLabels, officialSource } from '#lib/subscriptions/catalog.ts';

  import Icon from './Icon.svelte';
  import Search from './Search.svelte';

  let {
    section,
    title,
    subtitle,
    query = $bindable(),
    view = $bindable(),
    count,
    onfilters,
    onsubscribe,
  }: {
    section: 'news' | 'jobs';
    title: string;
    subtitle?: string;
    query: string;
    view: 'list' | 'cards' | 'map';
    count: number;
    onfilters: () => void;
    onsubscribe: () => void;
  } = $props();

  const options = $derived({ locale: prefs.ui });
  const modes = $derived(['list', section === 'jobs' ? 'map' : 'cards'] as const);
</script>

<div class="heading">
  <div class="headline">
    <h1>
      {title}{#if subtitle}<span>{` ${subtitle}`}</span>{/if}
    </h1>
    <button class="btn primary mobile" onclick={onsubscribe}>
      <Icon name="rss" size={16} />RSS
    </button>
    <div class="switch" role="group" aria-label={m.view({}, options)}>
      {#each modes as mode (mode)}
        {const label = $derived(m[mode]({}, options))}
        <button
          aria-pressed={view === mode}
          aria-label={label}
          title={label}
          onclick={() => (view = mode)}
        >
          <Icon name={mode} />
        </button>
      {/each}
    </div>
  </div>
  <div class="searchline">
    <Search
      bind:value={query}
      placeholder={section === 'jobs' ? m.search_jobs({}, options) : m.search_articles({}, options)}
    />
    <button class="btn mobile" onclick={onfilters}>
      <Icon name="filters" size={18} />{m.filters({}, options)}{count ? ` · ${count}` : ''}
    </button>
  </div>
</div>

<noscript>
  <ul class="panel pad" role="list">
    {#each feedEntries as { game, kind } (`${game}/${kind}`)}
      {#if section === 'jobs' ? kind === 'jobs' : kind === 'news' || kind === 'esports'}
        {const label = $derived(`${games[game]} · ${kindLabels[kind]({}, options)}`)}
        <li>
          <a class="link" href={officialSource(game, kind)}>{label}</a>
          <a class="link" href={`/feeds/${game}/${kind}`} aria-label={`${label} · RSS`}>RSS</a>
        </li>
      {/if}
    {/each}
  </ul>
</noscript>

<style>
  ul {
    margin: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding-block: 0.5rem;
  }
  li + li {
    border-top: 1px solid var(--rule);
  }
</style>
