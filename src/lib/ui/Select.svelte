<script lang="ts">
  import type { ComponentProps } from 'svelte';
  import Select from 'svelte-select';

  const uid = $props.id();

  let {
    id = uid,
    name,
    selected,
    item: renderItem,
    value = $bindable(),
    input = null,
    listOpen = false,
    ...props
  }: ComponentProps<typeof Select> & { name: string; selected: string[] } = $props();

  let active = $state(0);
  let count = $state(0);

  $effect(() => {
    const node = input;
    if (!node) return;

    function handleTab(event: KeyboardEvent) {
      // svelte-select v6 commits the highlighted option on Tab; let native focus and blur run.
      if (event.key === 'Tab' && listOpen) event.stopImmediatePropagation();
    }

    node.addEventListener('keydown', handleTab, true);
    return () => node.removeEventListener('keydown', handleTab, true);
  });

  // svelte-select v6 exposes keyboard navigation but sets role="none" on its list.
  function listbox(node: HTMLElement) {
    const list = node.parentElement!;
    list.id = `${id}-list`;
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', name);
    if (props.multiple) list.setAttribute('aria-multiselectable', 'true');
  }
</script>

<Select
  {...props}
  bind:value
  bind:input
  bind:listOpen
  bind:hoverItemIndex={active}
  onfilter={(options) => (count = options.length)}
  inputAttributes={{
    id: id ?? uid,
    role: 'combobox',
    'aria-label': name,
    'aria-expanded': String(listOpen),
    'aria-controls': listOpen ? `${id}-list` : undefined,
    'aria-activedescendant': listOpen && active < count ? `${id}-${active}` : undefined,
  }}
>
  {#snippet listPrepend()}<span hidden {@attach listbox}></span>{/snippet}
  {#snippet item({ item: option, index })}
    <div
      role="option"
      id={`${id}-${index}`}
      aria-selected={selected.includes(String(option.value))}
    >
      {@render renderItem?.({ item: option, index })}
    </div>
  {/snippet}
</Select>
