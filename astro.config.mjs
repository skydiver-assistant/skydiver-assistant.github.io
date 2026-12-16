import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// A user/organisation site: served at the root, so no `base`.
export default defineConfig({
  site: 'https://skydiver-assistant.github.io',
  integrations: [sitemap()],
  trailingSlash: 'ignore',
  // three.js is one lazily loaded chunk of about 580 kB (150 kB gzipped), loaded only by the 3D demo.
  vite: { build: { chunkSizeWarningLimit: 700 } },
});
