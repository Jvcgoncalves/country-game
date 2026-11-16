# Guess Flags

Flag guessing game. Play in English or Brazilian Portuguese, choose a round length, and use up to three hints to identify each country.

The rebuilt app lives in `apps/web`, with its API in `apps/api`.

## Play the existing game

Live site: [guessflags.netlify.app](https://guessflags.netlify.app/)

Choose a language and round size on the start page, then guess each country from its flag. Reveal hints for the capital, currency, and first three letters of the answer. Review your score at the end and play again.

## Requirements

- Node.js 22.12 or newer within the 22.x release line (local, CI, and Vercel)
- npm 10.9 or newer

## Local setup

```sh
npm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Set `REST_COUNTRIES_API_KEY` in `apps/api/.env` for the API server. Keep it out of `VITE_*` variables and browser code. `API_PORT` defaults to `3001`. The API loads only its own `.env`; a root `.env` is not used.

The web app reads only `apps/web/.env` and its mode-specific variants. Set `VERCEL_API_DOMAIN` there before a production build, using the API's stable hostname without `https://` or a path, for example `country-game-api.vercel.app`. Local Vite development needs no web variables: it proxies `/api/*` to `http://localhost:3001`.

The API uses an in-memory cache during local development when Upstash settings are absent. For Vercel, create an Upstash Redis database and set both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. These credentials stay server-side.

Start both workspaces from the repository root:

```sh
npm run dev
```

The web app runs at `http://localhost:5173`; Fastify runs at `http://localhost:3001`. Vite forwards `/api/*` requests to Fastify.

## Workspace commands

```sh
npm run build
npm run build:api
npm run build:web
npm run dev:api
npm run dev:web
npm run lint
npm run typecheck
npm run test
```

`build:api` builds only the API into `apps/api/dist`, without loading web variables. `build:web` builds only the interface into `apps/web/dist`, without requiring API credentials. `build` remains an optional aggregate command. `npm run start --workspace=@guess-flags/api` starts the compiled API with `apps/api/.env`.

Both local development and Vercel use `apps/api/src/server.ts`. The entry registers routes and calls `listen()` without a top-level await: Vercel intercepts the native HTTP listener during import and binds it itself. Exporting a Fastify instance alone does not provide the native listener this runtime expects. Tests cover this import sequence and dependency-free health endpoints.

## Continuous integration

GitHub Actions runs lint, tests, and type checks on every push and pull request using Node.js 22. API and web builds run in separate matrix jobs. The web validation build uses a test hostname and is never deployed. Pushing a `v*` tag also validates that its version matches the root, web, and API package versions. Release jobs deploy the API source to Vercel, check production health and a game round, then build and deploy the web app using the Netlify production environment.

Configure these GitHub repository secrets for tag releases: `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID`. Add the repository variable `VERCEL_API_DOMAIN` with the stable API production hostname for API release health checks. Configure that hostname independently in Netlify as `VERCEL_API_DOMAIN` with Builds scope; the production web build reads it from Netlify. API credentials belong only in Vercel's project settings.

The web app bundles Atkinson Hyperlegible and Barlow Condensed locally. Their SIL Open Font License files are included in `apps/web/public/fonts`, so pages do not request fonts from Google at runtime.

## API and REST Countries v5

The API exposes `GET /`, `GET /api/health`, and `GET /api/round?count=5&language=en`. Round size defaults to 5 and accepts 1–50; requests above 50 are rejected. Language accepts `en` or `pt-BR`.

Round responses contain only each question's country code, selected-language answer and aliases, capital and currency hints, and public flag CDN URL. The REST Countries API key never reaches the web app. The server requests only `names.common`, `names.official`, `names.translations.por`, `codes.alpha_2`, `capitals`, and `currencies`.

The v5 response was checked with its demo key and the configured server key. The server returned 254 records over six pages, requesting at most 50 records per page (the free-plan maximum is 100); pagination metadata lives in `data.meta`, while records live in `data.objects`. Names use `names.common` and `names.translations.por.common` / `.official`. Capital entries are objects with `name` and optional `attributes.primary`; currency entries have `code` and `name`. A secret-free sample is kept in `apps/api/test/fixtures/rest-countries-v5-page.json`.

Records without a valid two-letter alpha-2 code or English common name are excluded. Missing Portuguese names fall back to the English common and official names. Missing capital or currency hints become `null`; a currency code fills in when its display name is absent.

Production stores normalized catalog data in Upstash Redis with a hard 72-hour expiration. The server checks its absolute expiration too. It attempts refresh after 24 hours, serves a still-valid cached catalog if refresh fails, and returns a safe `503` after the 72-hour limit when refresh still fails. A Redis lock deduplicates refreshes across Vercel instances; local development shares refreshes within its server process. `/api/round` is limited to 120 requests per client IP per minute; production rate-limit counters use the shared Redis store.

## Netlify web deployment

The root `netlify.toml` sets the base to the repository root, the build command to `npm run build:web`, and the publish directory to `apps/web/dist`. npm installs the monorepo dependencies, but the build runs only the web workspace. The package directory can be set to `apps/web` in Netlify's UI.

Set `VERCEL_API_DOMAIN` in the Netlify site's environment variables with Builds scope, for each deploy context in use. Use a stable API hostname, not the hostname of a single deployment. API keys and Redis credentials are not needed on Netlify.

Vite generates `_redirects` during the build. `/api/*` proxies to `https://<VERCEL_API_DOMAIN>/api/:splat`, preserving the same browser origin; every other unknown route redirects to `/`. Builds fail early if the hostname is missing or invalid. No manual placeholder replacement or browser API URL is needed.

The tag workflow runs `netlify deploy --build --context=production --prod` against the existing site. Netlify CLI builds with that site's production environment variables. Direct Git-based Netlify deployments use the same build configuration. After changing the hostname, rebuild the web app. See Netlify's [build environment variables](https://docs.netlify.com/build/configure-builds/environment-variables/) and [monorepo configuration](https://docs.netlify.com/build/configure-builds/monorepos/).

## Vercel API deployment

Create a separate Vercel project for this repository and set its Root Directory to `apps/api`. Keep the npm workspace root and lockfile available to the build by enabling **Include source files outside of the Root Directory**. `apps/api/vercel.json` selects Fastify. Leave Build Command and Output Directory overrides disabled: Vercel bundles the TypeScript API entry at `src/server.ts` directly, without building the web app. The API package pins Node.js to 22.x to match CI.

Add `REST_COUNTRIES_API_KEY`, `UPSTASH_REDIS_REST_URL`, and `UPSTASH_REDIS_REST_TOKEN` as Vercel server environment variables for the environments where the API runs. Missing API credentials or an incomplete Redis configuration prevent server startup and produce an invocation error, even on the health route. Never add these secrets to Netlify or a `VITE_*` variable. Set the stable API production hostname independently in Netlify and in the GitHub repository variable `VERCEL_API_DOMAIN`.

After applying the root directory, runtime, and environment settings, redeploy the API. Verify `GET /` and `GET /api/health` return `{"status":"ok"}`, then request `/api/round?count=1&language=en` to exercise Redis and REST Countries. An invocation timeout without external requests is consistent with the previous entry exporting Fastify without starting its native listener; production runtime logs are still needed to distinguish that from missing environment settings.

After validation, GitHub Actions runs `vercel deploy --prod`. Vercel builds the API with its production environment variables, including Secret values unavailable to `vercel pull`. Vercel's deployment instructions: [Fastify](https://vercel.com/kb/guide/ship-a-fastify-app-on-vercel) and [monorepos](https://vercel.com/docs/monorepos).

## Project

- Repository: [Jvcgoncalves/country-game](https://github.com/Jvcgoncalves/country-game)
- Legacy app version: `1.2.0.0`
- Author: João Vitor Gonçalves da Costa
- Contact: goncalvesdacosta05@gmail.com
