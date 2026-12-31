import { error } from '@sveltejs/kit';
import { feedEntries } from '#lib/subscriptions/catalog.ts';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () => feedEntries;

export const load = (({ params }) => {
  const entry = feedEntries.find(({ game, kind }) => game === params.game && kind === params.kind);
  if (!entry) error(404, 'Feed not found');
  return entry;
}) satisfies PageLoad;
