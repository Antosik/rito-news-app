<script lang="ts">
  import * as m from '#lib/paraglide/messages.js';
  import { prefs } from '#lib/preferences.svelte.ts';
  import Icon from './Icon.svelte';

  let { game, single, onclick }: { game: string; single: boolean; onclick: () => void } = $props();
  const options = $derived({ locale: prefs.ui });
  // Width, right overhang and vertical position keep each character clear of the button.
  const covers: Record<string, [string, number, number, number]> = {
    riotgames: ['57b7c1ef72f7a4.webp', 97, 32, 18],
    lol: ['08d49f26b4aea7.webp', 133, 19, 0],
    val: ['05d5de5fa95abd.webp', 105, 4, 18],
    tft: ['ee7ea07f5af9e8.webp', 115, 13, 18],
    wr: ['4fdcf53840e92f.webp', 115, 34, 18],
    lor: ['30871e59aaee31.webp', 105, 29, 18],
    jobs: ['94d40519f0d2df.webp', 139, 27, 9],
  };
  const [file, width, shift, top] = $derived(covers[game] ?? covers.riotgames);
</script>

<aside
  class="promo"
  style:--art={`url(/covers/${file})`}
  style:--size={`${width}%`}
  style:--shift={`${shift}cqi`}
  style:--top={`${top}%`}
>
  <h2>{game === 'jobs' ? m.promo_jobs({}, options) : m.promo_news({}, options)}</h2>
  <button class="btn primary" {onclick}>
    <Icon name="rss" size={16} />{single ? m.promo_link({}, options) : m.promo_links({}, options)}
  </button>
</aside>
