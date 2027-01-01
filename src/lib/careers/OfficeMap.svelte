<script lang="ts">
  import type { Map as LeafletMap, Marker } from 'leaflet';

  import * as m from '#lib/paraglide/messages.js';
  import { prefs } from '#lib/preferences.svelte.ts';
  import type { OfficePoint } from './jobs';

  let {
    points,
    selected,
    ontoggle,
  }: { points: OfficePoint[]; selected: string[]; ontoggle: (id: string) => void } = $props();

  type Pin = { marker: Marker; button: HTMLButtonElement; tooltip: HTMLSpanElement };
  type MapState = {
    leaflet: typeof import('leaflet');
    map: LeafletMap;
    pins: Map<string, Pin>;
    hasView: boolean;
  };

  let host = $state<HTMLDivElement>();
  let instance = $state.raw<MapState>();
  let failed = $state(false);
  let tileFailed = $state(false);
  let retryCount = $state(0);

  const locale = $derived({ locale: prefs.ui });
  const numbers = $derived(new Intl.NumberFormat(prefs.ui));
  const unmapped = $derived(points.filter((point) => !point.coordinates));
  const hasCoordinates = $derived(points.some((point) => point.coordinates));

  function pointLabel(point: OfficePoint) {
    return m.jobs_map_point({ office: point.label, count: numbers.format(point.count) }, locale);
  }

  $effect(() => {
    void retryCount;
    const container = host;
    if (!container) return;

    let active = true;
    let map: LeafletMap | undefined;
    let observer: ResizeObserver | undefined;
    failed = false;
    tileFailed = false;
    instance = undefined;

    void Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')])
      .then(([leaflet]) => {
        if (!active) return;
        map = leaflet.map(container, { scrollWheelZoom: false, zoomSnap: 0.5 });
        const tiles = leaflet.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          maxZoom: 19,
        });
        let tileLoaded = false;
        tiles.on('tileload', () => {
          tileLoaded = true;
          tileFailed = false;
        });
        tiles.on('tileerror', () => {
          if (!tileLoaded) tileFailed = true;
        });
        tiles.addTo(map);
        observer = new ResizeObserver(() => map?.invalidateSize({ pan: false }));
        observer.observe(container);
        instance = { leaflet, map, pins: new Map(), hasView: false };
      })
      .catch(() => {
        if (active) failed = true;
      });

    return () => {
      active = false;
      observer?.disconnect();
      map?.remove();
    };
  });

  $effect(() => {
    if (!instance) return;

    const { leaflet, map, pins } = instance;
    const visible = new Set(
      points.filter((point) => point.coordinates).map((point) => point.value),
    );

    // Preserve zoom and pan when only counts or selection change.
    let needsRefit = !instance.hasView;
    for (const [id, pin] of pins) {
      if (visible.has(id)) continue;
      pin.marker.remove();
      pins.delete(id);
      needsRefit = true;
    }

    const bounds = leaflet.latLngBounds([]);
    for (const point of points) {
      const { coordinates, value, count } = point;
      if (!coordinates) continue;
      bounds.extend(coordinates);
      let pin = pins.get(value);
      if (!pin) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'office-pin';
        const tooltip = document.createElement('span');
        const marker = leaflet
          .marker(coordinates, {
            keyboard: false,
            icon: leaflet.divIcon({ html: button, className: '', iconSize: [36, 36] }),
          })
          .bindTooltip(tooltip)
          .addTo(map);
        leaflet.DomEvent.disableClickPropagation(button);
        button.addEventListener('click', () => ontoggle(value));
        button.addEventListener('focus', () => {
          map.panInside(coordinates, { padding: [24, 24] });
          marker.openTooltip();
        });
        button.addEventListener('blur', () => marker.closeTooltip());
        pin = { marker, button, tooltip };
        pins.set(value, pin);
        needsRefit = true;
      }

      const pressed = selected.includes(value);
      pin.button.textContent = numbers.format(count);
      pin.button.setAttribute('aria-label', pointLabel(point));
      pin.button.setAttribute('aria-pressed', String(pressed));
      pin.tooltip.textContent = pointLabel(point);
      pin.marker.setZIndexOffset(pressed ? 1000 : 0);
    }

    if (needsRefit) {
      if (bounds.isValid())
        map.fitBounds(bounds, { padding: [44, 44], maxZoom: 6, animate: false });
      else map.setView([20, 0], 1, { animate: false });

      instance.hasView = true;
    }
  });
</script>

<section class="panel office-map">
  <div class="map-heading">
    <h2>{m.jobs_map_title({}, locale)}</h2>
    <span>{m.jobs_map_total({ count: numbers.format(points.length) }, locale)}</span>
  </div>
  <div
    class="map-stage"
    role="group"
    aria-label={m.jobs_map_title({}, locale)}
    hidden={failed}
    bind:this={host}
  ></div>
  {#if failed || tileFailed}
    <div class="map-footer">
      <p role="status">{m.jobs_map_failed({}, locale)}</p>
      <button class="link" type="button" onclick={() => retryCount++}>
        {m.retry({}, locale)}
      </button>
    </div>
  {:else}
    <p class="map-footer">
      {hasCoordinates ? m.jobs_map_hint({}, locale) : m.jobs_map_empty({}, locale)}
    </p>
  {/if}
  {#if unmapped.length}
    <div class="map-footer">
      <p>{m.jobs_map_unmapped({}, locale)}</p>
      <div class="map-offices">
        {#each unmapped as point (point.value)}
          <button
            type="button"
            class="btn"
            aria-pressed={selected.includes(point.value)}
            onclick={() => ontoggle(point.value)}
          >
            {pointLabel(point)}
          </button>
        {/each}
      </div>
    </div>
  {/if}
</section>

<style>
  .office-map {
    margin-bottom: 18px;
    overflow: hidden;
  }

  .map-heading,
  .map-footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 8px;
    padding: 12px 16px;
    color: var(--muted);
    font-size: 0.875rem;
  }

  .map-heading h2 {
    color: var(--ink);
    font-size: 1rem;
  }

  .map-stage {
    height: clamp(240px, 42vh, 400px);
    isolation: isolate;
  }

  .map-offices {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    width: 100%;
  }

  .map-offices [aria-pressed='true'] {
    color: var(--accent);
    background: var(--tint);
  }

  .map-stage :global(.office-pin) {
    display: grid;
    place-items: center;
    min-width: 36px;
    min-height: 36px;
    padding-inline: 5px;
    border: 2px solid var(--accent);
    border-radius: 50%;
    background: var(--surface);
    color: var(--ink);
    font:
      650 0.875rem system-ui,
      sans-serif;
  }

  .map-stage :global(.office-pin[aria-pressed='true']) {
    background: var(--accent);
    color: var(--surface);
  }

  .map-stage :global(.office-pin:focus-visible) {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }

  .map-stage :global(.leaflet-control-attribution a) {
    color: #13597c;
    text-decoration: underline;
  }
</style>
