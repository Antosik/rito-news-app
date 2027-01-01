<script lang="ts">
  import { afterNavigate, goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import type { LayoutProps } from './$types';
  import { pageMetadata } from '#lib/metadata.ts';
  import {
    initPreferences,
    parseLocale,
    parseTheme,
    prefs,
    savePreference,
  } from '#lib/preferences.svelte.ts';
  import * as m from '#lib/paraglide/messages.js';
  import Dialog from '#lib/ui/Dialog.svelte';
  import Icon from '#lib/ui/Icon.svelte';
  import '../app.css';

  let { children }: LayoutProps = $props();
  const options = $derived({ locale: prefs.ui });
  const sections = $derived([
    { path: '/', name: m.nav_news({}, options) },
    { path: '/feeds', name: m.nav_feeds({}, options) },
    { path: '/jobs', name: m.nav_jobs({}, options) },
  ]);
  const current = $derived(
    sections.find(
      ({ path }) => path === page.url.pathname || page.url.pathname.startsWith(`${path}/`),
    ),
  );
  const meta = $derived(pageMetadata(page.url.pathname, prefs.ui));
  const themes = $derived([
    { value: 'system', icon: 'system', name: m.theme_system({}, options) },
    { value: 'light', icon: 'sun', name: m.theme_light({}, options) },
    { value: 'dark', icon: 'moon', name: m.theme_dark({}, options) },
  ] as const);
  const tools = $derived({
    ui: m.interface_language({}, options),
    theme: m.appearance({}, options),
    about: m.about({}, options),
  });
  let panel = $state<keyof typeof tools>('ui');
  let open = $state(false);

  function show(key: keyof typeof tools) {
    panel = key;
    open = true;
  }

  onMount(() => initPreferences(new URL(location.href)));
  afterNavigate(({ to }) => {
    if (!prefs.ready || !to) return;
    if (to.url.pathname === '/' || to.url.pathname === '/jobs') {
      const requested = parseLocale(to.url.searchParams.get('locale'));
      if (requested) prefs.locale = requested;
    }
    open = false;
  });

  $effect(() => {
    if (!prefs.ready) return;
    document.documentElement.lang = prefs.ui;
    document.documentElement.dataset.theme = prefs.theme;
  });

  // Persist keys separately so changing the view cannot undo a choice in another tab.
  $effect(() => savePreference('locale', prefs.locale));
  $effect(() => savePreference('uiLocale', prefs.ui));
  $effect(() => savePreference('theme', prefs.theme));
  $effect(() => savePreference('viewMode', prefs.view));
  $effect(() => savePreference('sources', prefs.sources.join(',')));

  function changeUI(ui: 'en' | 'ru') {
    prefs.ui = ui;
    open = false;
    const url = new URL(location.href);
    if (url.searchParams.has('ui')) {
      url.searchParams.set('ui', ui);
      void goto(url, { shallow: true, replace: true, state: page.state, reset: false });
    }
  }
</script>

<svelte:window
  onstorage={(event) => {
    if (event.key === 'theme') prefs.theme = parseTheme(event.newValue);
  }}
/>
<svelte:head>
  {#if meta}
    <title>{meta.title}</title>
    <meta name="description" content={meta.description} />
    <link rel="canonical" href={meta.url} />
    <meta property="og:title" content={meta.title} />
    <meta property="og:description" content={meta.description} />
    <meta property="og:url" content={meta.url} />
    <meta property="og:site_name" content="rito.news" />
    <meta property="og:locale" content={prefs.ui === 'ru' ? 'ru_RU' : 'en_US'} />
    <meta property="og:image" content={meta.image} />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content={meta.imageAlt} />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content={meta.image} />
    <meta name="twitter:image:alt" content={meta.imageAlt} />
    <!-- eslint-disable-next-line svelte/no-at-html-tags -- pageMetadata escapes the serialized data -->
    {@html `<script type="application/ld+json">${meta.jsonLd}</script>`}
  {:else}
    <title>404 · rito.news</title>
    <meta name="robots" content="noindex" />
  {/if}
  <meta name="theme-color" content={prefs.theme === 'dark' ? '#1d2027' : '#ffffff'} />
</svelte:head>

<a class="skip" href="#main">{m.skip({}, options)}</a>

<header id="header">
  <div class="wrap bar">
    <a class="brand" href="/">rito.news</a>
    <nav>
      {#each sections as section (section.path)}
        <a href={section.path} aria-current={section === current ? 'page' : undefined}>
          {section.name}
        </a>
      {/each}
    </nav>
    <div class="tools">
      <button class="tool ui" aria-label={tools.ui} title={tools.ui} onclick={() => show('ui')}>
        <Icon name="globe" size={18} />{prefs.ui.toUpperCase()}<Icon name="down" size={14} />
      </button>
      <span class="divider"></span>
      <button
        class="tool appearance"
        aria-label={tools.theme}
        title={tools.theme}
        onclick={() => show('theme')}
      >
        <Icon name="sun" /><Icon name="moon" />
      </button>
      <button
        class="tool"
        aria-label={tools.about}
        title={tools.about}
        onclick={() => show('about')}
      >
        <Icon name="info" />
      </button>
    </div>
  </div>
</header>

<main class="wrap" id="main" tabindex="-1">{@render children()}</main>

<footer class="wrap" id="footer">
  <span>rito.news</span>
  <button class="link" onclick={() => show('about')}>{tools.about}</button>
</footer>

<Dialog title={tools[panel]} bind:open small={panel !== 'about'}>
  {#if panel === 'about'}
    <p>{m.about_intro({}, options)}</p>
    <p>{m.about_legal({}, options)}</p>
    <a
      class="link"
      href="https://github.com/Antosik/rito-news-app"
      rel="noopener noreferrer"
      target="_blank"
    >
      GitHub <Icon name="external" size={16} />
    </a>
  {:else}
    <div class="pick-list">
      {#if panel === 'ui'}
        {#each ['ru', 'en'] as const as code (code)}
          <label class="choice">
            <span lang={code}>{code === 'ru' ? 'Русский' : 'English'}</span>
            <input
              type="radio"
              name="ui"
              value={code}
              checked={prefs.ui === code}
              onchange={() => changeUI(code)}
            />
          </label>
        {/each}
      {:else}
        {#each themes as theme (theme.value)}
          <label class="choice">
            <Icon name={theme.icon} /><span>{theme.name}</span>
            <input
              type="radio"
              name="theme"
              value={theme.value}
              checked={prefs.theme === theme.value}
              onchange={() => {
                prefs.theme = theme.value;
                open = false;
              }}
            />
          </label>
        {/each}
      {/if}
    </div>
  {/if}
</Dialog>
