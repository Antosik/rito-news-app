<script lang="ts">
  import { languageName, languageOptions } from '#lib/labels.ts';
  import { Locale } from '#lib/types/locale.ts';
  import * as m from '#lib/paraglide/messages.js';
  import { prefs } from '#lib/preferences.svelte.ts';

  import Dialog from './Dialog.svelte';
  import Icon from './Icon.svelte';
  import Select from './Select.svelte';

  let {
    value,
    onchange,
    options = Object.values(Locale),
    title,
    compact = false,
  }: {
    value: string;
    onchange: (code: string) => void;
    options?: string[];
    title?: string;
    compact?: boolean;
  } = $props();

  let open = $state(false);

  const locale = $derived({ locale: prefs.ui });
  const heading = $derived(title || m.language({}, locale));
  const search = $derived(m.language_find({}, locale));
  const label = $derived(value ? languageName(value) : m.language_pick({}, locale));
  const items = $derived(languageOptions(options, prefs.ui));
</script>

<div class={compact ? 'mobile inline-language' : 'language'}>
  {#if !compact}<h2>{heading}</h2>{/if}
  <button
    type="button"
    class={compact ? 'link' : 'field'}
    aria-haspopup="dialog"
    aria-label={`${heading}: ${label}`}
    onclick={() => (open = true)}
  >
    <Icon name="globe" size={17} /><span lang={value || undefined}>{label}</span><Icon
      name="down"
      size={16}
    />
  </button>
</div>
<Dialog bind:open title={heading}>
  <div class="language-picker">
    <Select
      {items}
      clearable={false}
      focused
      listOpen
      placeholder={search}
      name={search}
      selected={[value]}
      itemFilter={(_, text, option) =>
        String(option.match).includes(text.trim().toLocaleLowerCase())}
      onselect={(item) => {
        open = false;
        onchange(String(item.value));
      }}
    >
      {#snippet prepend()}<Icon name="search" />{/snippet}
      {#snippet item({ item })}
        <div class="language-option">
          <span lang={String(item.value)}>{String(item.label)}</span>
          <small>{String(item.value)}</small>
          {#if value === item.value}<Icon name="check" size={18} />{/if}
        </div>
      {/snippet}
      {#snippet empty()}<p>{m.no_results({}, locale)}</p>{/snippet}
    </Select>
  </div>
</Dialog>

<style>
  .language-picker {
    --background: var(--surface);
    --border: 1px solid var(--edge);
    --border-focused: 1px solid var(--muted);
    --border-radius: 10px;
    --input-color: var(--ink);
    --placeholder-color: var(--muted);
    --item-hover-bg: var(--hover);
    --item-color: var(--ink);
    --item-height: auto;
    --item-line-height: 1.4;
    --item-padding: 10px 16px;
    --list-background: var(--surface);
    --list-shadow: none;
    --list-max-height: min(440px, 54dvh);
    min-height: min(496px, 54dvh + 56px);
  }
  .language-picker :global(.svelte-select-list) {
    width: 100% !important;
    position: absolute !important;
    top: 52px !important;
    left: 0 !important;
    transform: none !important;
  }
  .language-picker :global(.prepend) {
    margin-right: 10px;
    color: var(--muted);
  }
  .language-option {
    display: flex;
    align-items: center;
    gap: 12px;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .language-option small {
    flex-shrink: 0;
    margin-left: auto;
  }
  .language-option :global(.icon) {
    color: var(--accent);
  }
</style>
