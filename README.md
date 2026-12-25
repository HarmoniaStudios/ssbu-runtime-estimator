# SSBU Runtime Estimator

Zero-backend calculator for Super Smash Bros. Ultimate tournament organizers: estimate double-elimination bracket runtimes, spot setup bottlenecks, check venue hard-outs, and share configs via URL.

## Stack
Vue 3 (`<script setup lang="ts">`) · Vite · TypeScript (strict) · Tailwind CSS · @vueuse/core · chart.js + vue-chartjs · Vitest

## Structure
```
src/
  engine/            # pure TS, no Vue/DOM imports
    types.ts         # domain types + DurationModel interface (v2 simulator plug-in point)
    constants.ts     # defaults, bounds, Bo5 cutoff table
    validation.ts    # clamping / sanitizing untrusted input
    calculator.ts    # two-phase analytic estimate, scaling curve, reset comparison
    reverseSolver.ts # venue-first: min setups per (cutoff × stream mode)
    timeUtils.ts     # HH:mm parsing, midnight rollover, hard-out status
    *.test.ts
  composables/       # URL state sync (Step 3)
  components/        # UI (Step 4)
.github/workflows/deploy.yml  # test + build + deploy to GitHub Pages
```

## Scripts
```bash
npm ci
npm run dev        # local dev server
npm run test       # Vitest
npm run build      # vue-tsc + vite build -> dist/
```

## Deployment
Pushes to `main` run tests, build, and deploy to GitHub Pages. `base` defaults to `/ssbu-runtime-estimator/`; override with `VITE_BASE_PATH`.

## Known limitations
Models a single standard double-elimination bracket. Multi-wave pools, round robin/Swiss pools, pre-Top 8 stream holds, and shared doubles setups are planned for a v2 simulator.
