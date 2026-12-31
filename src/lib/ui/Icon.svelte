<script lang="ts" module>
  const paths: Record<string, string> = {
    globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z',
    down: 'm6 9 6 6 6-6',
    right: 'm9 6 6 6-6 6',
    back: 'M20 12H4m7-7-7 7 7 7',
    sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5',
    moon: 'M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z',
    system: 'M3 4h18v13H3zM12 17v3m-4 0h8',
    info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 16v-5m0-3v.2',
    search: 'M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 1 1 15 0Zm-2.2 5.3L21 21',
    list: 'M8.5 5H21M8.5 12H21M8.5 19H21M3 5h.8M3 12h.8M3 19h.8',
    cards: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
    map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15',
    pin: 'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 0 1 14 0ZM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
    rss: 'M4 4c9 0 16 7 16 16M4 10c5.5 0 10 4.5 10 10M6.5 19a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
    external: 'M6 18 18 6M6.5 6H18v11.5',
    check: 'm4 12 5 5L20 6',
    filters:
      'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
    close: 'm6 6 12 12M6 18 18 6',
    copy: 'M9 9h12v12H9zM5 15H3V3h12v2',
    jobs: 'M3 7h18v13H3zM8 7V4h8v3M3 12c6 2 12 2 18 0M12 12v3',
    news: 'M5 4h16v15q0 2-2 2H5q-3 0-3-3V8h3zM5 8v10m4-10h8m-8 4h8m-8 4h5',
    esports: 'M7 3h10v6c0 9-10 9-10 0zM7 5H3c0 5 2 6 4 6M17 5h4c0 5-2 6-4 6m-5 5v4m-4 1h8',
    status: 'M2 12h5l3-9 4 18 3-9h5',
    refresh: 'M20 10a8 8 0 1 0-1 6M20 4v6h-6',
  };
</script>

<script lang="ts">
  let { name, size = 20 }: { name: string; size?: number } = $props();
</script>

<svg
  class="icon i-{name}"
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="1.85"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={paths[name]} />
</svg>
