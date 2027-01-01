import { paraglideVitePlugin } from '@inlang/paraglide-js';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
import { siteOrigin } from './src/lib/site.ts';

export default defineConfig({
  plugins: [
    sveltekit({ adapter: adapter(), paths: { origin: siteOrigin } }),
    paraglideVitePlugin({
      project: './project.inlang',
      outdir: './src/lib/paraglide',
      emitTsDeclarations: true,
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
});
