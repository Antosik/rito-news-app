<script lang="ts">
  import { games } from '#lib/labels.ts';
  import Game from '#lib/ui/Game.svelte';
  import type { FeedGame } from './catalog';

  let { game }: { game: FeedGame } = $props();

  const covers: Record<FeedGame, string> = {
    lol: '36fcbbee53531a.webp',
    val: '05d5de5fa95abd.webp',
    tft: 'ee7ea07f5af9e8.webp',
    wr: '6c3c1914b03fdc.webp',
    lor: '1e80003e14172f.webp',
    riotgames: 'a18b9557d4f151.webp',
  };
</script>

<div class="banner">
  <img src={`/covers/${covers[game]}`} alt="" />
  <h2><Game id={game} />{games[game]}</h2>
</div>
