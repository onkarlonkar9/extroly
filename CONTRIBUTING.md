# Contributing to EXTROLY

Thanks for helping build EXTROLY (social activity discovery for Pune).

## Prerequisites

- Node.js 20+ and npm 10+
- PostgreSQL 16+ with PostGIS (or a Neon branch)
- Redis

## Setup

```bash
npm install
cp apps/api/.env.example apps/api/.env
cp apps/mobile/.env.example apps/mobile/.env
# edit .env files with real values, then:
npm run db:migrate --workspace=@extroly/api
npm run db:seed --workspace=@extroly/api
```

## Development

```bash
npm run typecheck       # all workspaces
npm run lint            # eslint
npm run test            # workspaces' tests
npm run build           # build contracts, api, admin
```

## Coding standards

- TypeScript strict mode; no `any` without justification.
- No hardcoded hex colors in mobile screens (use theme tokens).
- Run typecheck + lint + tests before opening a PR.
- Keep migrations numbered and idempotent; never edit a shipped migration.

## Pull requests

- One logical change per PR.
- Update `CHANGELOG.md` under `[Unreleased]`.
- Add tests for new behavior.