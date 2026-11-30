# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Frontend of the GOLD project (GO Ladder for Discord) — a Go/baduk ranking ladder for a Discord community (FulguroGo). Vite 8, React 19, react-router-dom 7, no TypeScript. Yarn Classic is the package manager (`packageManager` pinned to yarn 1.22.22, Node >= 22.12 — Vite 8's floor).

The UI is in **French**. All user-facing strings, labels and error messages are written in French — keep it that way when adding screens.

## Never push to master

`master` is auto-built and deployed to production by Render. **Never push to `master`.** Always work on a branch and open a PR. This applies to the backend repo too.

## Commands

```bash
yarn devstart        # dev: Vite (:3000) + API proxy (:8080) via concurrently
yarn devreact        # Vite dev server alone
yarn devapiproxy     # API proxy alone (server-proxy-only.js, targets 127.0.0.1:4567)
yarn build           # production build into build/
yarn start           # production: express serves build/ + proxies /api (server.js)
yarn preview         # serve the built output without the Express layer
yarn lint            # eslint (flat config, eslint.config.mjs)
yarn test            # vitest watch mode
yarn test --run                    # single pass
yarn test --run -t "name"          # one test by name
```

Vite writes to `build/`, not `dist/` — `build.outDir` is set so that `server.js` and the Dockerfile keep working unchanged.

`yarn lint` passes **clean — 0 errors, 0 warnings**, and is worth keeping that way. Two rules that spent the migration as warnings are errors now that nothing violates them: `eqeqeq` (with `== null` still allowed, the one case where `==` says something `===` cannot) and `react-hooks/set-state-in-effect`.

Docker: `docker compose -f docker-compose.dev.yml up` runs the dev target (port 3000, `./src` and `index.html` bind-mounted). `Dockerfile` builds the production image (port 8080). Both images are `node:22-alpine`.

### Tests

Vitest + jsdom + Testing Library. Two conventions worth keeping:

- **Fixtures are captured, not written.** `src/__fixtures__/api.json` comes from a running backend. When you need a new shape, capture it from `fulguro-server` rather than inventing one — an invented payload makes the test pass and the site break. Where that was impossible (`src/__fixtures__/houses.js`, built while the backend was down), the file says so at the top and states what was observed versus hand-built. Keep that habit: a fixture whose provenance is unstated is a fixture nobody can trust.
- **⚠ No real member data, ever.** fg_dev is not anonymised, so capture against synthetic players (`9000000000000xxx`) — see the seeds in `doc/`. `src/__fixtures__/fixtures.test.js` enforces this and checks avatar URLs too, since one embeds the id it belongs to. `api.json` was captured from real players before that rule existed and has since been anonymised in place; the values are the originals, the identities are not.
- **`console.error` is a failure.** `expectNoConsoleErrors` in `src/testUtils.jsx` wraps a render and fails on any React warning, which is how missing list keys and invalid DOM attributes surface. Use it on every new page. `stubApi()` and `renderAt()` in the same file cover the fetch stubbing and the router wrapper.

`src/setupTests.js` does two non-obvious things. It stubs `window.WGo`, which index.html provides and jsdom cannot. And it redefines `globalThis.localStorage`. Node 24+ ships its own `localStorage` global that is undefined without `--localstorage-file`, and under Vitest the jsdom window *is* globalThis, so that accessor shadows jsdom's storage — `localStorage` and `window.localStorage` both come back undefined. `src/AuthProfile.js` touches a bare `localStorage` on every page load, so without the shim the app throws on render in tests only.

## Backend

The API lives in a separate repo, **fulguro-server** (`git@github.com:Judas/fulguro-server.git`), checked out locally at `/Users/julestrehorel/Workspace/gold/fulguro-server`. Kotlin + Javalin + Gradle, split into modules (`api`, `gold`, `league`, `house`, `discord`, `fgc`, `kgs`, `ogs`, `common`, …). It has its own CLAUDE.md — read it before touching backend code.

Useful landmarks when a frontend question is really an API question:

- `modules/api/.../ApiModule.kt` — the full route table (`get("/gold/api/players", …)` etc.). Source of truth for which endpoints exist.
- `modules/api/.../Api.kt` — the handlers.
- `modules/api/.../db/model/Api*.kt` — the JSON payload shapes (`ApiPlayer`, `ApiGame`, `ApiGoldTier`, `ApiProfile`, `LinkRequestBody`, …). Check these instead of guessing a response field.

The backend listens on the port set by the `gold.api.port` config key; the frontend dev proxy assumes **4567**. Start it with `./gradlew :app:run` from the fulguro-server root — never from the fat jar, and check `grep db.name modules/common/src/main/resources/config.properties` says `fg_dev` first.

### Test data

Some states cannot be seen without seeding: houses and league are empty on the dev database, and the period is whatever the calendar says.

⚠ **`fg_dev` and `fg_prod` are two schemas on the same server. Never write to `fg_prod`.** `fg_dev` is also a snapshot of production and is **not anonymised** — it holds real Discord ids, names and avatars, and none of that may reach a commit, a fixture or a log line. Seed with synthetic players instead (`9000000000000000xx` ids, invented names); that is what `doc/seed-houses-dev.sql` and `doc/seed-league-dev.sql` do, and their headers carry the connection command and the rollback. The league seed needs the house one first: a league member has to be in a house. Clean up when you are done.

It exposes more than this site consumes today — notably `/gold/api/houses*` and `/gold/api/league*`.

## The /api proxy

The frontend never talks to the backend directly. Every component calls relative paths like `/api/players`, and an express proxy rewrites `^/api` → `/gold/api` on the GOLD backend:

- `server.js` (production, `yarn start`) — proxies to the deployed backend, then serves `build/` and falls back to `index.html` for client-side routes.
- `server-proxy-only.js` (dev, `yarn devapiproxy`) — proxy only, targets `http://127.0.0.1:4567`, i.e. a backend running locally. `server.proxy` in `vite.config.mjs` sends the dev server's `/api` calls to it.

So local development against real data requires the GOLD backend running on port 4567.

⚠ Two traps in these two files, both already paid for:

- The proxy is selected with `pathFilter: '/api'`, **not** mounted as `app.use('/api', proxy)`. Since http-proxy-middleware 3, mounting strips the prefix before the middleware sees the URL, so the `^/api` → `/gold/api` rewrite silently stops matching and every call reaches the backend as `/api/...` → 404 on everything, with a server that starts fine.
- The SPA fallback is `app.get('/*splat')`. Express 5 (path-to-regexp 8) throws at startup on a bare `'/*'`.

Endpoints in use: `/api/players`, `/api/player/:discordId`, `/api/tiers`, `/api/games`, `/api/games/live` (503 when the server's OGS list is stale — not the same as no game), `/api/game/:goldId`, `/api/accounts`, `/api/link` (POST), `/api/auth` (POST), `/api/auth/profile?goldId=`. Admin-only, all POST with the `X-Gold-Id` header through `src/adminApi.js` (purge still inlines its own fetch): `/api/admin/purge`, `/api/admin/unlink`, `/api/admin/league/remove` (profile, league section), `/api/admin/league/adjudicate` (session page, `Components/MatchRuling.jsx` — one ruling per match covering both sides, since the server refuses a one-sided one) and `/api/admin/house/points` (profile, house block, `Components/HousePointsAdjustment.jsx` — `{discordId, points, reason}`, `points` signed and 409 out of season).

A 404 on one of these usually means the proxy rewrite, not a missing route — compare against `ApiModule.kt`.

## Auth model

Discord OAuth, held in React state by `src/AuthProvider.jsx` and read through `useAuth()` / `useIsSelf()` from `src/auth.js`. `src/AuthProfile.js` is the storage-and-network half and knows nothing about React. There is no token in a header and no session:

1. The site mints a `gold_uuid` (crypto.randomUUID) on first visit. The server files the Discord credentials against it, so **anyone holding that uuid is the session** — which is why the routes taking a Discord id in a body are not authentication.
2. The Discord login link is `import.meta.env.VITE_DISCORD_AUTH_URL` (different client id / redirect per env — see `.env.development` and `.env.production`, both committed).
3. Discord redirects to `/auth/discord`; `Pages/DiscordAuth.jsx` POSTs `{code, goldId}` to `/api/auth`, then calls `refresh()` and navigates home.
4. `AuthProvider` reads the stored profile synchronously at init, so a returning visitor never flashes as signed out, and asks `/api/auth/profile?goldId=` only when nothing valid is stored. An expired `user_profile` reads as absent.

⚠ This replaced a version that read localStorage *during render*. React never learned the value changed, so signing in only appeared because the profile fetch ended with `window.location.replace` — a full page reload. Don't reintroduce either: read the identity through the hooks, and let state do the re-render.

## Code conventions

**Fetch-and-status pattern.** Every page owns its data, with a status cycling `'pending' | 'success' | 'error'`; rendering branches on it and shows `<Loader/>` while pending. Don't introduce a data-fetching library.

**`src/hooks/useApi.js` is that pattern, and every GET goes through it.** It returns `{status, data, httpStatus, reload}`, and takes `acceptErrorStatus` (parse the body of a non-2xx instead of throwing it away — `/api/health` answers 503 with the diagnosis) and `refreshMs` (polling). Don't hand-roll a `fetch` in a component.

Two things it does that the hand-written version did not: a path change reads as `pending` at once instead of serving the previous payload, and an in-flight response is dropped after unmount. It writes state only in async continuations, never in the effect body, which is why it raises no `react-hooks/set-state-in-effect`.

The exceptions are not GETs: `Pages/DiscordAuth.jsx` POSTs the OAuth code once on mount, `Pages/AccountLink.jsx`'s class component POSTs the link form, and `AuthProfile.js` runs outside React entirely.

**Tables are ARIA divs, not `<table>`.** `src/Components/Table/` wraps `role="table" | "rowgroup" | "row" | "columnheader" | "gridcell"` divs so CSS grid can lay them out; every element forwards extra props (`title`, `aria-*`, `data-*`) to the DOM. `RowElement` often contains a bare `<Link>`/`<a>` as its last child, made to cover the row with `position: absolute; inset: 0` — **not** with an `a::before`, which leaves the link in the grid flow, where it opens an empty implicit row under every line. Screen-reader-only headers use the `ReaderOnly` class. A global `div[role="gridcell"]` rule in `Common.css` centres every cell; a page that lays out its own cells outweighs it with `.Row > [role='gridcell']`.

**Lists on a phone are two-line rows, not squeezed grids.** The pattern used by the players list, the profile's games, the league standings and the house ranking: `grid-template-areas` with two rows below 640px (name and the figure people rank on, then the detail), one row with visible column headers from 640px. Wide tables that cannot fold (the house's seven scoring columns) open compact and offer a toggle, with the identifying columns `position: sticky` while the figures scroll.

**Styling.** Plain CSS, one file per component/page, imported from the JSX (`import './PlayerList.css'`). Class names are BEM-ish (`PlayerProfile__TierShield`). Reuse the Common.css primitives before writing new styles.

- **Tokens** live in `:root` in `src/Common.css`: colour roles (`--bg`, `--surface-1/2/3`, `--border`, `--border-strong`, `--text`, `--text-muted`, `--accent`, `--success`, `--danger` and their `-soft` variants), `--space-1…8` (4px steps), `--text-xs…3xl`, `--radius-s/m/l`, `--z-*`, `--tap` (44px), `--header-height`, `--bottom-nav-height`. The old names (`--sun`, `--tundora`, `--mine-shaft`, `--white-87`, …) are **aliases of the roles**, kept so nothing broke during the rework — don't use them in new CSS.
- **Breakpoints are mobile-first, 640px and 1024px only**, written as `min-width` (a `max-width: 639.98px` / `1023.98px` mirror where a phone-only rule is simpler). Custom properties can't be read in a media query, so the two values are a convention, documented at the top of Common.css. 1024px is also where the bottom bar gives way to the top navigation.
- **Touch.** Every `:hover` sits inside `@media (hover: hover)`, or a tap leaves it stuck on a phone. Tap targets are at least `--tap` in both directions. Use `100dvh`, not `100vh`.
- **`overflow: clip`, not `hidden`, on a box that holds something sticky.** `hidden` makes the box a scroll container and the sticky child then measures its offset from that box — the player list's header row hung mid-list until this changed.
- **Fonts:** index.html loads Lato 400, 400 italic and 700, and Teko 500/600/700. Lato has no 600: ask for 700, or the browser fakes a bold.
- **Primitives:** `Card` / `CardHeader`, `Button` (+ `--secondary`, `--danger`), `IconButton`, `SmallButton`, `PageTitle` (visible at every width), `SectionTitle`, `Error` / `Success` / `Info`, `Container` (page column with the side gutter), `FlexContainer`, `ReaderOnly`, `Numeric` (tabular figures).

**Shell.** `Components/Header.jsx` is a 56/64px sticky top bar: the destinations from 1024px, the account at every width. `Components/BottomNav.jsx` is the navigation below 1024px — four destinations and a "Plus" sheet (Lore, À propos, and the admin pages for an admin). Both read the same list, `Components/navigation.jsx`, where each entry's `matches` decides when it reads as current (a profile is under Joueurs, a session under Ligue); add a page there, not in either bar. `--bottom-nav-height` is reserved as padding on `.App`. Unknown paths render `Pages/NotFound.jsx`.

**Components** are function components with default exports and destructured props; `Pages/AccountLink.jsx` still contains one legacy class component. A file that exports a component exports nothing else that is not a primitive constant (`react-refresh/only-export-components`) — helpers go in a sibling `.js`, as `PlayerProfile/post.js` does. Files use `.jsx` except `AuthProfile.js` / `setupTests.js` — anything containing JSX must be `.jsx`, esbuild will not parse it out of a `.js`.

## Domain concepts

- **Tier / division**: a player has `tierRank` + `tierName`. Shields are static SVGs at `public/shields/shield-{tierRank}.svg`, referenced by absolute path (`/shields/...`) — Vite serves `public/` at the root. `/api/tiers` returns `{rank, name, min, max}`, used by the profile header for the progress bar to the next tier and the tier scale, and by the About page for the ranges.
- **Player profile**: `/player/:playerId/:tab?`, in `src/Pages/PlayerProfile/`. A header (`ProfileHeader.jsx`: identity, tier, progress, a house chip and an FGC chip that each lead to their tab), then `Components/Tabs.jsx` — link-based, one URL per tab — and only the active tab is rendered: no tab is `GamesTab.jsx` (so every older `/player/:id` link still lands on the games), `maison` is `HouseLeagueTab.jsx`, `compte` is `AccountTab.jsx` (accounts, FGC with its rules in a `<details>`, and the purge in an admin-only card). An unknown tab redirects to the bare profile. Tests render on the tab their subject lives on — see `onTab()` in the test file. The league matches list keeps `won == null` apart from a defeat: it is a match still to play, closed unplayed, or with no winner.
- **House**: four of them, keyed by `slug` (`HORDE_DU_FROID`, `NEXUS_ALPHA`, `SABRE_SILENCIEUX`, `LUNAIRES_AETHER`). Crests follow the shields' convention at `public/crests/{SLUG}.svg` — this repo's call, the server plan leaves it open — and go through `Components/Crest.jsx`. **The four files are placeholders**; swapping in real artwork is a file change, not a code change. `Components/SeasonBanner.jsx` renders the `period`/`season` pair that every house and league response carries; never compute a season or a period on the client, the server ships both for that reason. ⚠ **Never add up the seven scoring columns either.** `points.total` is not their sum: the server divides the scale by the board — 19×19 as is, 13×13 halved, 9×9 quartered, rounded up, other formats not scored at all — so on a small-board player the columns come to more than the points they actually hold. The columns are the detail of how a game was judged, `total` is what it was worth and the only figure anyone is ranked on. `BOARD_SCALING` in `Pages/House.jsx` is the legend that explains this to players, and the only place on the site that does. The eighth figure, `points.adjustment`, is an administrator's bonus or penalty, signed, and is **also already inside `total`**: print it, never add it. Totals can therefore be negative.
- **Joining a house**: `POST /api/house/join` takes `{discordId, slug}` and `POST /api/house/choice` takes `{discordId, action, slug}` — the slug required on `CHANGE`, ignored on `STAY`/`LEAVE`, and a 400 when it names the player's own house. The server **draws no house any more**, so the site is what leads a player to one: a ten-question quiz, four answers each (one per house). ⚠ It **guides, it does not choose** — the end of it is a bilan, the four houses ranked by affinity with a percentage each and a join button under every crest in that house's colour, so the player can join one the answers did not point to. Nothing draws lots any more, ties included: two houses level at the top are two houses offered. ⚠ The questions and the scoring exist **only in `src/houseQuiz.js`**, like the FGC thresholds below — the server takes a slug and asks no questions. The ten questions asked are **drawn from a pool of twenty-two** and their answers shuffled (`drawQuiz`), once per opening — no two players sit the same quiz. Editing the pool touches that file alone, since `Components/HouseQuiz.jsx` only knows the shape and the tests only check the invariants. An answer never reveals which house it scores for — a readable scale turns the quiz into a menu; the bilan at the end names all four, which is where the choice is made. The house's name, colour and motto always come from `/api/houses`; only the slug is the site's.
- **FGC validation**: a player is "valid" when `totalRankedGames >= 4 && goldRankedGames >= 2`. ⚠ Those two numbers exist **only in `src/fgc.js`** — the server counts the games but applies no threshold and exposes no boolean, so the rule is the site's own. A GOLD game is one played between two ladder members; the full game-validity rules are spelled out in the `Tooltip` of `PlayerProfile.jsx`.
- **Game replay**: SGF records are replayed with **WGo.js**, a non-npm vendored library in `public/wgo/` loaded via classic `<script>` tags in the root `index.html` (never bundled). Only its engine is used — `WGo.Player`, which parses the SGF, keeps the position and draws the board canvas — and **only `src/hooks/useGoReplay.js` touches `window.WGo`**. Its `BasicPlayer` interface is not used any more: the scoreboard, controls, chat and details on `Pages/Game.jsx` are the site's own. The hook turns off WGo's wheel (it hijacked the page scroll) and keys (it took `document.onkeydown` for good); the page binds ←/→/Home/End itself. `src/goRecord.js` reads the record — main-line length, OGS's `Name: message` chat lines, the header in French — and is pure. Board looks are entries in `src/goBoardStyles.js` — `flat` (wood tone, WGo's MONO stones) and `gold` (the page as board, accent grid and stones, drawn by the file's own stone handler, colours read from `--bg`/`--accent`); adding one is adding an entry, and it appears in the picker on the game's Infos panel (remembered in localStorage, `gold_board_style`). A style can bring its own `lastMove` marker, in which case WGo's hardcoded circle is turned off (`markLastMove: false`) and the hook draws the style's on each update; `gold` uses a centred dot in the opposite colour. Under Vitest, `setupTests.js` loads the **real** `wgo.min.js` and `wgo.player.min.js` and swaps only the canvas board, so the game tests run WGo's own reader. SGF test records are in `src/__fixtures__/sgf.js` — hand-written in the captured format, with invented players. Do not npm-install wgo.

## Deployment

Render auto-builds and deploys `master` from the production Dockerfile to `https://fulguro-gold.onrender.com`. A merge into `master` *is* a production release — see "Never push to master" above.

## Current work

`doc/plan-9.1.md` is the plan for catching up with the backend's 9.1 features (houses, league, health), in seven iterations. Read it before starting anything in that area — it records the contract constraints the server imposes and the decisions already taken. Iterations 1 and 2 are done.

`doc/audit-9.1.md` is the state of the existing pages: what was fixed, what was left open and why, and a checklist of what still needs verifying in a real browser.

`doc/audit-ui-mobile.md` is the mobile audit behind the UI rework (branch `ui-rework`) and the state of each finding after it. ⚠ To screenshot a phone width, use real device emulation (CDP `Emulation.setDeviceMetricsOverride` with `mobile: true`): `chrome --headless --window-size=375,…` silently lays the page out at 500px, Chrome's minimum window width.
