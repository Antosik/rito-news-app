<script lang="ts">
  import { getLocales, getRegions } from '#lib/feeds/catalog.ts';
  import { languageName } from '#lib/labels.ts';
  import * as m from '#lib/paraglide/messages.js';
  import { prefs } from '#lib/preferences.svelte.ts';
  import Dialog from '#lib/ui/Dialog.svelte';
  import Icon from '#lib/ui/Icon.svelte';
  import Search from '#lib/ui/Search.svelte';
  import { matches, regionNames } from './catalog';

  let {
    id,
    locale,
    valid,
    selected,
    onchange,
  }: {
    id: string;
    locale: string;
    valid: boolean;
    selected: string[];
    onchange: (regions: string[], locale: string) => void;
  } = $props();

  let open = $state(false);
  let query = $state('');
  let draft = $state<string[]>([]);
  let draftLocale = $state('');

  const options = $derived({ locale: prefs.ui });
  const regions = $derived(
    getRegions(id)
      .map((code) => ({ code, name: regionNames[code] ?? code.toUpperCase() }))
      .sort((a, b) => a.name.localeCompare(b.name, 'en')),
  );
  const visible = $derived(regions.filter(({ name, code }) => matches(`${name} ${code}`, query)));
  const shared = $derived(getLocales(id, draft));
  // Keep the user's choice visible even if the original language becomes available again.
  const showLanguagePicker = $derived(
    draft.length > 0 && (!!draftLocale || !shared.includes(locale)),
  );
  const canApply = $derived(!showLanguagePicker || shared.includes(draftLocale));

  function choose() {
    draft = [...selected];
    draftLocale = '';
    query = '';
    open = true;
  }

  function toggle(code: string, checked: boolean) {
    draft = checked ? [...draft, code] : draft.filter((region) => region !== code);
    if (!draft.length || !shared.includes(draftLocale)) draftLocale = '';
  }

  function apply() {
    if (!canApply) return;
    onchange(
      regions.filter(({ code }) => draft.includes(code)).map(({ code }) => code),
      draftLocale || locale,
    );
    open = false;
  }
</script>

<div class="control">
  <h2>{m.feeds_servers({}, options)}</h2>
  <button type="button" class="field" aria-haspopup="dialog" onclick={choose}>
    <span>
      {selected.map((region) => region.toUpperCase()).join(', ') ||
        m.feeds_choose_server({}, options)}
    </span>
    <Icon name="down" size={16} />
  </button>
  {#if selected.length > 1}
    <p class="help">{m.feeds_one_url({}, options)}</p>
  {/if}
</div>

<Dialog title={m.feeds_servers({}, options)} bind:open>
  <Search bind:value={query} placeholder={m.feeds_search_server({}, options)} />
  <div class="pick-list">
    {#each visible as { code, name } (code)}
      <label class="choice">
        <span>
          <span lang="en">{name}</span> <small>{code.toUpperCase()}</small>
          {#if valid && !getLocales(id, [code]).includes(locale)}
            <small class="notice">{m.feeds_region_requires_language({}, options)}</small>
          {/if}
        </span>
        <input
          type="checkbox"
          name="region"
          value={code}
          checked={draft.includes(code)}
          onchange={(event) => toggle(code, event.currentTarget.checked)}
        />
      </label>
    {:else}
      <p>{m.no_results({}, options)}</p>
    {/each}
  </div>
  {#snippet actions()}
    <div class="region-actions">
      {#if showLanguagePicker}
        <label id="common-language">
          {m.feeds_common_language({}, options)}
          <select name="common-locale" bind:value={draftLocale}>
            <option value="" disabled>{m.feeds_choose_language({}, options)}</option>
            {#each shared as code (code)}
              <option value={code} lang={code}>{languageName(code)}</option>
            {/each}
          </select>
        </label>
      {/if}
      <button type="button" class="btn primary" disabled={!canApply} onclick={apply}>
        {m.feeds_apply({}, options)}
      </button>
    </div>
  {/snippet}
</Dialog>

<style>
  .region-actions {
    display: grid;
    gap: 16px;
  }

  .region-actions button {
    justify-content: center;
  }
</style>
