<script lang="ts">
  let { id, tile = false }: { id: string; tile?: boolean } = $props();
  const images = import.meta.glob<string>('../icons/*.svg', {
    eager: true,
    query: '?url',
    import: 'default',
  });
  const game = $derived(id.replace('/esports', '_esports').split('/')[0]);
</script>

<span class={['game', game.replace('_', '-'), { tile }]}>
  <img width="22" height="22" src={images[`../icons/${game}.svg`]} alt="" />
</span>
