<script lang="ts">
  import { sourceName, timeLabel } from '#lib/labels.ts';
  import { m } from '#lib/paraglide/messages.js';
  import { prefs } from '#lib/preferences.svelte.ts';
  import { coverImage, storyDestination, type Story } from '#lib/reader/stories.ts';
  import Game from '#lib/ui/Game.svelte';
  import Icon from '#lib/ui/Icon.svelte';

  let { item, card, onlinks }: { item: Story; card: boolean; onlinks: () => void } = $props();

  let failedResize = $state('');
  let failedOriginal = $state('');
  let image = $derived(card ? coverImage(item.image) : undefined);
  let destination = $derived(storyDestination(item.url));
  let category = $derived(destination || item.category);
  let english = $derived(item.links.some((link) => link.source === item.source && link.english));
</script>

{#snippet time()}
  <time datetime={item.date}>{timeLabel(item.date, prefs.ui)}</time>
{/snippet}

<article class="story {card ? 'panel card' : 'row'}">
  {#if card}
    <div class="cover">
      <Game id={item.source} />
      {#if image && failedOriginal !== image.original}
        {const { original, resized } = $derived(image)}
        {const src = $derived(failedResize === original ? original : resized)}
        {#key src}
          <img
            {src}
            alt=""
            width="768"
            height="432"
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
            onerror={() => {
              if (src === original) failedOriginal = original;
              else failedResize = original;
            }}
          />
        {/key}
      {/if}
    </div>
  {:else}
    <Game id={item.source} tile />
  {/if}
  <div class="story-text">
    <div class="meta">
      {#if card}<Game id={item.source} />{/if}
      <span>{sourceName(item.source)}</span>
      {#if english}<span class="badge" lang="en">EN</span>{/if}
      {#if category}<span class={['category', { destination }]} dir="auto">{category}</span>{/if}
      {#if item.links.length > 1}
        <button type="button" class="link" onclick={onlinks}>
          {item.links.length === 2
            ? m.reader_story_two_sources({}, { locale: prefs.ui })
            : m.reader_story_sources({ count: item.links.length }, { locale: prefs.ui })}
          <Icon name="down" size={12} />
        </button>
      {/if}
      {#if card}{@render time()}{/if}
    </div>
    <h3 dir="auto" lang={item.locale}>
      <a data-story-link href={item.url} rel="noopener noreferrer" target="_blank">{item.title}</a>
    </h3>
    {#if card && item.description}
      <p dir="auto" lang={item.locale}>{item.description}</p>
    {/if}
  </div>
  {#if !card}
    {@render time()}
    <Icon name="external" size={18} />
  {/if}
</article>
