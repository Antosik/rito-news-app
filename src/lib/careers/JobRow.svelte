<script lang="ts">
  import type { Job } from '#lib/api/feeds.ts';
  import Icon from '#lib/ui/Icon.svelte';

  let { job }: { job: Job } = $props();
</script>

<a class="job" href={job.url} rel="noopener noreferrer" target="_blank">
  <div lang="en">
    <h3>{job.title.replace(/\s+/g, ' ')}</h3>
    <div class="meta">
      {#if job.office}<span><Icon name="pin" size={15} />{job.office}</span>{/if}
      {#if job.craft}<span class="category">{job.craft}</span>{/if}
      {#if job.product}<span class="category">{job.product}</span>{/if}
    </div>
  </div>
  <Icon name="external" size={18} />
</a>
