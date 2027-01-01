<script lang="ts">
  import type { PageProps } from './$types';
  import FeedDetails from '#lib/subscriptions/FeedDetails.svelte';

  let { data }: PageProps = $props();
</script>

{#key `${data.game}/${data.kind}`}
  <FeedDetails game={data.game} kind={data.kind} />
{/key}
