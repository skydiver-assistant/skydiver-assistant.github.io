# skydiver-assistant.github.io

The website of SkyDiver Assistant: https://skydiver-assistant.github.io

A static [Astro](https://astro.build) site, published to GitHub Pages by `.github/workflows/deploy.yml` on every push to `main`.

| Path | Page |
| --- | --- |
| `/` | The app: logbook, recording, Wear OS, the 3D track demo, analysis, backups, contact |
| `/architecture/` | MVI, Clean Architecture and modules, offline first with Firebase |
| `/legal/` | Legal notice |
| `/legal/privacy/` | Privacy policy |
| `/legal/terms/` | Terms of use |
| `/legal/delete-account/` | How to delete an account (the URL Google Play asks for) |

The app links to the `/legal/...` URLs, so keep them stable.

## Develop

```sh
npm install
npm run dev      # http://localhost:4321
npm run build    # static site in dist/
npm run preview  # serve dist/
```

## Content

- Screenshots: `public/images/screens/` (taken from the app on an emulator, 720 px high JPEGs).
- The 3D demo (`src/components/TrackDemo.astro`, `src/scripts/trackScene.ts`, three.js, loaded only when it scrolls into view) and the analysis chart (`src/components/AnalysisChart.astro`, drawn at build time) both use the made-up jump in `src/scripts/sampleJump.ts`.
- Legal pages: `src/pages/legal/`. Update the "Last updated" date when changing them.

## First deployment

In the repository settings, **Pages → Build and deployment → Source** must be **GitHub Actions**.
