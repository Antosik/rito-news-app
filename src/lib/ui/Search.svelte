<script lang="ts">
  import Icon from './Icon.svelte';
  let { value = $bindable(), placeholder }: { value: string; placeholder: string } = $props();
  let input: HTMLInputElement;

  function shortcut(event: KeyboardEvent) {
    if (
      event.key !== '/' ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.defaultPrevented
    )
      return;
    if (
      event.target instanceof HTMLElement &&
      (event.target.isContentEditable || event.target.matches('input, textarea, select'))
    )
      return;
    if (document.querySelector('dialog:modal') !== input.closest('dialog')) return;
    event.preventDefault();
    input.focus();
  }
</script>

<svelte:window onkeydown={shortcut} />
<label class="search">
  <Icon name="search" />
  <input
    type="search"
    bind:this={input}
    bind:value
    {placeholder}
    aria-label={placeholder}
    aria-keyshortcuts="/"
    autocomplete="off"
  />
  <kbd aria-hidden="true">/</kbd>
</label>
