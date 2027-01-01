<script lang="ts">
  import type { Snippet } from 'svelte';

  import * as m from '#lib/paraglide/messages.js';
  import { prefs } from '#lib/preferences.svelte.ts';

  import Icon from './Icon.svelte';

  let {
    title,
    open = $bindable(),
    small = false,
    children,
    actions,
  }: {
    title: string;
    open: boolean;
    small?: boolean;
    children: Snippet;
    actions?: Snippet;
  } = $props();

  const id = $props.id();
  let dialog: HTMLDialogElement;

  $effect(() => {
    if (!open) {
      dialog.close();
      return;
    }
    dialog.showModal();
    const field = dialog.querySelector<HTMLInputElement | HTMLTextAreaElement>(
      'input[type=search],.language-picker input,textarea',
    );
    field?.focus();
    field?.select();
  });
</script>

<dialog bind:this={dialog} aria-labelledby={id} class={{ small }} onclose={() => (open = false)}>
  {#if open}
    <div class="dialog-top">
      <h1 {id}>{title}</h1>
      <form method="dialog">
        <button class="tool" aria-label={m.close({}, { locale: prefs.ui })}>
          <Icon name="close" />
        </button>
      </form>
    </div>
    <div class="dialog-body">{@render children()}</div>
    {#if actions}<div class="dialog-actions">{@render actions()}</div>{/if}
  {/if}
</dialog>
