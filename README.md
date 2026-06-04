# Gauge

A full-client, solo, score-chasing number game. Each turn you get a random
number and drop it into one of several gauges; fill a gauge to **exactly** its
target to clear it for points; you may never overshoot; you lose when the drawn
number fits nowhere.

See [CONTEXT.md](./CONTEXT.md) for the full design.

## Stack

- **React + Vite + TypeScript** — full client, no backend, no contract.
- **Vitest** — unit tests for the pure game logic.
- **Biome** — format + lint.
- **pnpm** workspace + **Turbo** for task orchestration at the repo root.

The game logic is kept pure and isolated (`client/src/game`): a seedable RNG
module and a state reducer (placement legality, clear, lockout, scoring). It has
no UI dependency, so it is trivially unit-tested and could later be ported to an
on-chain/Dojo context.

## Develop

```bash
pnpm install
pnpm dev        # start the client (Vite dev server)
pnpm test       # run the unit tests
pnpm build      # type-check + production build -> client/dist
pnpm lint       # format + lint (Biome, with --write)
pnpm lint:check # CI-style check, no writes
```

All scripts run through Turbo from the repo root.

## Deploy to GitHub Pages

Deployment is fully automated via GitHub Actions — no `gh` CLI or local build
needed. On every push to `main`, [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)
builds the client and publishes `client/dist` to Pages.

One-time setup in the GitHub repo: **Settings → Pages → Build and deployment →
Source: GitHub Actions**.

The site is served from `https://<user>.github.io/gauge/`, so the Vite `base` is
set to `/gauge/` for production builds. If the repo is renamed or moved to a
custom domain, override it with the `VITE_BASE` env var (see
[`client/vite.config.ts`](client/vite.config.ts)).
