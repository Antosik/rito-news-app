<script lang="ts">
  import { onDestroy } from 'svelte';
  import * as m from '#lib/paraglide/messages.js';
  import { prefs } from '#lib/preferences.svelte.ts';

  import Dialog from './Dialog.svelte';
  import Icon from './Icon.svelte';

  let {
    url,
    compact = false,
    label,
  }: { url: string; compact?: boolean; label?: string } = $props();

  const options = $derived({ locale: prefs.ui });

  let manual = $state(false);
  let copied = $state('');
  let timer: ReturnType<typeof setTimeout>;
  onDestroy(() => clearTimeout(timer));

  async function copy() {
    const address = url;
    try {
      await navigator.clipboard.writeText(address);
      copied = address;
      clearTimeout(timer);
      timer = setTimeout(() => (copied = ''), 1600);
    } catch {
      manual = true;
    }
  }
</script>

<button
  type="button"
  class={['btn', { primary: !compact }]}
  onclick={copy}
  aria-label={copied === url ? m.copied({}, options) : label}
  disabled={copied === url}
>
  <Icon name={copied === url ? 'check' : 'copy'} size={17} />
  <span role="status">
    {copied === url ? m.copied({}, options) : compact ? 'RSS' : m.copy({}, options)}
  </span>
</button>
<Dialog bind:open={manual} title={m.copy_manual({}, options)}>
  <textarea readonly aria-label="URL" rows="3" value={url}></textarea>
</Dialog>
