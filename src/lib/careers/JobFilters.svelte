<script lang="ts">
  import Select from '#lib/ui/Select.svelte';

  import * as m from '#lib/paraglide/messages.js';
  import { prefs } from '#lib/preferences.svelte.ts';
  import { jobFilterKeys, type JobFilterKey, type JobFilters, type JobOptions } from './jobs';

  let {
    filters,
    options,
    disabled,
    onchange,
  }: {
    filters: JobFilters;
    options: JobOptions;
    disabled: boolean;
    onchange: (key: JobFilterKey, values: string[]) => void;
  } = $props();

  const id = $props.id();
  const locale = $derived({ locale: prefs.ui });
  const labels = $derived({
    officeId: m.jobs_office({}, locale),
    craft: m.jobs_craft({}, locale),
    product: m.jobs_product({}, locale),
  });
  const placeholders = $derived({
    officeId: m.jobs_all_offices({}, locale),
    craft: m.jobs_all_crafts({}, locale),
    product: m.jobs_all_products({}, locale),
  });
  const format = $derived(new Intl.NumberFormat(prefs.ui));

  function setValues(key: JobFilterKey, value: unknown) {
    const values = Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string')
      : [];
    onchange(key, values);
  }
</script>

{#each jobFilterKeys as key (key)}
  <div class="control job-select">
    <h2><label for={`${id}-${key}`}>{labels[key]}</label></h2>
    <Select
      bind:value={() => filters[key], (value) => setValues(key, value)}
      valueMode="id"
      items={options[key]}
      placeholder={placeholders[key]}
      id={`${id}-${key}`}
      name={labels[key]}
      selected={filters[key]}
      floatingConfig={{ strategy: 'fixed' }}
      multiple
      showChevron
      clearable={false}
      closeListOnChange={false}
      {disabled}
    >
      {#snippet item({ item })}
        <span class="option" lang="en">
          {String(item.label)} <small>{format.format(Number(item.count))}</small>
        </span>
      {/snippet}
      {#snippet empty()}
        {m.no_results({}, locale)}
      {/snippet}
    </Select>
  </div>
{/each}

<style>
  .job-select {
    --background: var(--surface);
    --border: 1px solid var(--line);
    --border-hover: 1px solid var(--muted);
    --border-focused: 1px solid var(--accent);
    --border-radius: 9px;
    --chevron-border: 0;
    --chevron-color: var(--muted);
    --disabled-background: var(--surface);
    --disabled-border-color: var(--line);
    --disabled-placeholder-color: var(--muted);
    --font-size: 0.875rem;
    --input-color: var(--ink);
    --item-color: var(--ink);
    --item-height: auto;
    --item-hover-bg: var(--hover);
    --item-line-height: 1.4;
    --item-padding: 11px 16px;
    --list-background: var(--surface);
    --list-border: 1px solid var(--line);
    --list-empty-color: var(--muted);
    --list-z-index: 4;
    --multi-item-bg: var(--tint);
    --multi-item-color: var(--ink);
    --multi-item-clear-icon-color: var(--ink);
    --multi-item-outline: 1px solid var(--line);
    --multi-item-padding: 3px 5px;

    /* Leave room for the empty search input and its 10px flex gap. */
    --multi-max-width: calc(100% - 20px);
    --multi-select-padding: 0 0 0 10px;
    --placeholder-color: var(--muted);
  }

  .job-select :global(.multi-item ~ input:placeholder-shown) {
    flex-basis: 10px;
    margin-block: 0;
  }

  .job-select :global(.multi-item) {
    height: auto;
    font-size: 0.8125rem;
    line-height: 1.4;
  }

  .job-select :global(.multi-item-text),
  .option {
    white-space: normal;
    overflow-wrap: anywhere;
  }

  .job-select :global(.multi-item-clear),
  .option small {
    flex-shrink: 0;
  }

  .option {
    display: flex;
    justify-content: space-between;
    gap: 8px;
  }

  .option small {
    color: var(--muted);
  }
</style>
