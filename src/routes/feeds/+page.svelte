<script lang="ts" module>
  import type { FeedKind } from '#lib/subscriptions/catalog.ts';

  let directory = $state<{ query: string; filter: 'all' | FeedKind }>({
    query: '',
    filter: 'all',
  });
</script>

<script lang="ts">
  import { games } from '#lib/labels.ts';
  import * as m from '#lib/paraglide/messages.js';
  import { prefs } from '#lib/preferences.svelte.ts';
  import {
    feedEntries,
    gameOrder,
    kindLabels,
    kinds,
    lastQueries,
    matches,
  } from '#lib/subscriptions/catalog.ts';
  import GameBanner from '#lib/subscriptions/GameBanner.svelte';
  import Icon from '#lib/ui/Icon.svelte';
  import Search from '#lib/ui/Search.svelte';

  const filters = ['all', ...kinds] as const;
  const filterLabels = { all: m.feeds_all, ...kindLabels };
  const options = $derived({ locale: prefs.ui });
  const cards = $derived(
    gameOrder
      .map((game) => ({
        game,
        feeds: feedEntries.filter(
          (entry) =>
            entry.game === game &&
            (directory.filter === 'all' || directory.filter === entry.kind) &&
            matches(
              [games[game], game, kindLabels[entry.kind]({}, options), entry.kind].join(' '),
              directory.query,
            ),
        ),
      }))
      .filter(({ feeds }) => feeds.length),
  );
</script>

<div class="heading catalog-head">
  <h1>{m.feeds_heading({}, options)}</h1>
  <Search bind:value={directory.query} placeholder={m.feeds_search({}, options)} />
</div>
<p class="lead">{m.feeds_intro({}, options)}</p>
<div class="tabs" role="group" aria-label={m.feeds_type({}, options)}>
  {#each filters as filter (filter)}
    <button
      type="button"
      aria-pressed={directory.filter === filter}
      onclick={() => (directory.filter = filter)}
    >
      {filterLabels[filter]({}, options)}
    </button>
  {/each}
</div>

{#if cards.length}
  <div class="collections">
    {#each cards as { game, feeds } (game)}
      <section class="panel collection">
        <GameBanner {game} />
        {#each feeds as { kind } (kind)}
          {const id = $derived(`${game}/${kind}`)}
          {const label = $derived(kindLabels[kind]({}, options))}
          <a
            href={`/feeds/${id}${lastQueries.get(id) ?? ''}`}
            aria-label={`${label} · ${games[game]}`}
          >
            <Icon name={kind} size={18} />
            {label}
            <Icon name="right" size={16} />
          </a>
        {/each}
      </section>
    {/each}
  </div>
{:else}
  <section class="panel empty">
    <Icon name="search" size={30} />
    <h2>{m.feeds_empty_title({}, options)}</h2>
    <p>{m.feeds_empty_hint({}, options)}</p>
    <button
      type="button"
      class="btn"
      onclick={() => {
        directory.query = '';
        directory.filter = 'all';
      }}
    >
      {m.reset({}, options)}
    </button>
  </section>
{/if}
