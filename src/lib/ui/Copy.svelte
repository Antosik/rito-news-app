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
  const buttonText = $derived(compact ? 'RSS' : m.copy({}, options));

  let manual = $state(false);
  let copied = $state<string | null>(null);
  let copyCount = $state(0);
  const isCopied = $derived(copied === url);

  let timer: ReturnType<typeof setTimeout>;
  onDestroy(() => clearTimeout(timer));

  async function copy() {
    const address = url;
    try {
      await navigator.clipboard.writeText(address);
      copied = address;
      // Alternate the status text so VoiceOver announces repeated copies.
      copyCount += 1;
      clearTimeout(timer);
      timer = setTimeout(() => (copied = null), 1600);
    } catch {
      manual = true;
    }
  }
</script>

<button type="button" class={['btn', { primary: !compact }]} onclick={copy} aria-label={label}>
  <Icon name={isCopied ? 'check' : 'copy'} size={17} />
  {buttonText}
</button>
<span class="visually-hidden" role="status">
  {isCopied ? `${m.copied({}, options)}${copyCount % 2 === 0 ? '\u00a0' : ''}` : ''}
</span>

<Dialog bind:open={manual} title={m.copy_manual({}, options)}>
  <textarea readonly aria-label="URL" rows="3" value={url}></textarea>
</Dialog>
