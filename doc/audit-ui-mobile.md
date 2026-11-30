# Mobile UI audit — baseline (2026-11-30)

The baseline before the `ui-rework` branch changes anything. The findings come from reading the CSS and JSX. They were then checked in headless Chrome with real device emulation (CDP `Emulation.setDeviceMetricsOverride`, `mobile: true`, touch on) at 375×812, 768×1024 and 1280×900, against a local backend on `fg_dev`. **No screenshots are committed**: `fg_dev` is not anonymised.

⚠ Plain `chrome --headless --window-size=375,…` lays the page out at **500px**, Chrome's minimum window width. Screenshots taken that way look like mobile and are not. Check `innerWidth` before trusting any capture.

Status: ✅ confirmed in the browser · ⚪ read in code, not visible in a capture · ❌ ruled out.

## After the rework

Every finding below was addressed on `ui-rework` and re-checked in the same emulated browser at 375, 768 and 1280px
(plus 812×375 for the game page). No route scrolls sideways at any of those widths. Page heights on a 375px phone:

| Page | Before | After |
|---|---|---|
| Home | 8 960px | 2 340px |
| Players | 18 020px | 12 190px |
| Session 5 | 10 037px | 5 660px |
| About | 2 300px | 940px |

Still open:

- **Game page in landscape** (812×375): the board fits at its 200px floor, but WGo's two player rows above it push its
  bottom edge a few pixels under the bottom bar. Fitting it fully would mean hiding the bottom bar in landscape.
- **S6 (stuck hover) and the touch targets** are fixed in code (`@media (hover: hover)`, `--tap`) but can only be
  confirmed on a real device: headless Chrome has no finger.
- **Not checked as an admin or a signed-in player in a browser**: the admin dialogs, the house choice and the quiz
  are covered by the tests only. Worth a pass with a real Discord login before merging.

## Shell and navigation

| # | Finding | Status | Where |
|---|---|---|---|
| S1 | The sticky header is 96px tall at every width, which is 12% of a 812px screen. | ✅ | `Header.css:7` |
| S2 | Under 980px the nav shows icons only. "Communauté" and "Aurak" can't be told apart without labels. | ✅ | `Header.css:182` |
| S3 | Nav tap targets are about 30px at ≤560px, under the 44px minimum. | ⚪ | `Header.css:192-226` |
| S4 | While the home page is loading or empty, `justify-content: center` on the single-column `.App` grid shrinks the header to its content width and centres it. | ✅ (seen on a capture taken before the data arrived) | `App.css:13` |
| S5 | `--header-height` is defined (92px) but never used. `96px` is hard-coded three times. | ⚪ | `Common.css:21`, `Header.css:139`, `PlayerList.css:122` |
| S6 | `:hover` is not guarded by `@media (hover: hover)`, so a hover state sticks after a tap. | ⚪ (headless can't show it) | `Header.css:36` and others |
| S7 | Five unrelated breakpoints (980/760/720/600/560), all `max-width`. The 561–980 range is barely handled. | ✅ | see the plan |

## Pages

| # | Finding | Status | Where |
|---|---|---|---|
| P1 | **Profile:** on mobile the identity card (name, rank) comes 4th, after Maison, Ligue and Parties récentes. | ✅ | `PlayerProfile.jsx:66-112` |
| P2 | **Profile:** a games row hides the opponent's name entirely at 375px. Only the date, result, avatar, crest, rank and points remain. | ✅ | `PlayerProfile.css:329-347` |
| P3 | **Profile:** the names in the header are squeezed by `margin: auto 144px`. | ⚪ (short names fit) | `Common.css:335` |
| P4 | **Profile:** the FGC ⓘ is a `<span onClick>` with a 24px icon. A keyboard can't reach it. | ⚪ | `PlayerProfile.jsx:108` |
| P5 | **Game:** `all: initial` drops the site's font. Player names render in the default **serif** on mobile. | ✅ | `Game.css:16` |
| P6 | **Game:** the board takes the full width with no height cap, and the info box starts below the fold. | ✅ | `Game.css`, `WGOPlayer.jsx` |
| P7 | **Home:** each recent game is a full WGo board. The page is **8960px tall on mobile** (2557px on desktop). | ✅ | `RecentGames.jsx:55` |
| P8 | **Players:** on mobile each row takes about 110px (the tier name wraps over two lines) and the h2 is hidden for screen readers only. The page is **18 000px tall**. | ✅ | `PlayerList.css`, `PlayerList.jsx:39` |
| P9 | **House:** the ranking scrolls sideways. On the first screen only 3 of the 9 figure columns show, the headers are emoji only, and long names are cut. | ✅ | `House.css:130-147` |
| P10 | **House:** the crest card takes most of the first screen. | ✅ | `House.jsx:96` |
| P11 | **League:** the standings scroll sideways. The J/V/D/E headers have no visible explanation (`ColHeaderElement` drops `title`). | ✅ / ⚪ | `League.css:89-107`, `Table/ColHeaderElement.jsx` |
| P12 | **Session:** at 375px each match card stacks crest, player, status, player, crest. That makes about 340px per match, **10 000px** for the page. | ✅ | `LeagueSession.css:225` |
| P13 | **About:** the 8 shields are stacked one per row, about 1 600px for 8 icons. | ✅ | `About.css:26-32` |
| P14 | Dialogs use `100vh` with no internal scroll, so they get clipped in landscape. | ⚪ | `MatchRuling.css:32`, `HousePointsAdjustment.css:22`, profile dialogs |
| P15 | Font weights 600/bold are used but only Lato 400 and Teko 700 are loaded, so the browser fakes the bold. | ⚪ | `index.html:7` |
| P16 | WGo adds a `resize` listener that is never removed, so every board mounted leaks one. | ⚪ | `public/wgo/basicplayer.js:172` |
| P17 | At least 8 tap targets are under 40px: modal close, ⓘ icons, `.SmallButton`, MatchRuling, unlink, quiz back, House scoring, nav at ≤560. | ⚪ | see the plan |

## Ruled out

- **Horizontal scrolling at page level.** `scrollWidth === innerWidth` on every route at every width. The overflow stays inside cards (P2) and inside tables that scroll on purpose (P9, P11).
