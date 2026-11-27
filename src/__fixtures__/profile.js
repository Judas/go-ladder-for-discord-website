import fixtures from './profile.json';

/**
 * Profile fixtures for the house and league blocks of `GET /api/player/{id}`, captured on 17 August 2026 from a
 * local fulguro-server with `doc/seed-houses-dev.sql` and `doc/seed-league-dev.sql` applied.
 *
 * The player is synthetic (`900000000000000001`), so no real member data reaches this repository — fg_dev is a
 * snapshot of production and is not anonymised.
 *
 * Captured as served: the `house` block (rank 1 of Horde du Froid, 25 points broken down over the seven columns) and
 * the `league` block (rank 1, four matches, renown 18, and one of those matches `unplayed`).
 *
 * ⚠ Two things are **derived**, because the capture cannot hold them:
 *
 * - `tierRank` and `rating`. A synthetic player has never played a ranked game, so the server answers `tierRank: 0`
 *   and `rating: 0`. The ranked variants below are set to tier 5 and 1720, which sits inside Maître's 1600–1800.
 *   `unranked` is the capture untouched, and it is the honest "non classé" case.
 * - `withHouseOnly` and `withoutHouse`, made by nulling the blocks. Every synthetic house member was also put in the
 *   league, so no captured profile holds one without the other.
 */

/** In a house and in the league. */
export const withHouseAndLeague = fixtures.withHouseAndLeague;

/** In a house, not in the league — the state the league CTA is for. */
export const withHouseOnly = fixtures.withHouseOnly;

/** In neither, which is what the house CTA is for and what makes the league section refuse. */
export const withoutHouse = fixtures.withoutHouse;

/** Never played a ranked game: tierRank 0, rating 0. */
export const unranked = fixtures.unranked;

/**
 * Every finished game of a player, GOLD or not: the `recentGames` list. Captured on 27 November 2026 from a local
 * fulguro-server (branch `feat/profile-all-games`) with `doc/seed-profile-games-dev.sql` applied, untouched.
 *
 * The player is `900000000000000051`, synthetic like the others. The six games cover one case each — the seed's header
 * lists them — and the seventh, unfinished, is absent as it should be. Two things worth knowing when reading it:
 *
 * - The JSON **omits null fields**: an outsider's opponent has no `discordId`, `discordName`, `discordAvatar`,
 *   `tierRank` or `tierName` key at all, an unscored game has no `housePoints`, and a KGS or FOX game no `link`.
 * - Recaptured the same evening once `link` was added, from the same seed: the games are identical, `link` is the only
 *   difference. The OGS ids in it are the seed's negative ones, so the links point at no real game.
 * - Recaptured again for the opponent's `crest`, the seed now putting Test Vega in NEXUS_ALPHA: the three games against
 *   them carry it, the outsiders' do not.
 * - Recaptured a third time after `migration retrait fox validation fgc.sql` took FOX out of the FGC view: the FOX
 *   game (TEST_PG_5) lost its `fgc`, and nothing else moved.
 * - `totalRankedGames` and `goldRankedGames` are 0, as served: the seed creates `fgc_validity` at zero and FgcService
 *   had not reached the player before the capture. The `fgc` flag on each game is computed at request time and is
 *   right; only the counters lag.
 */
export const withAllGames = fixtures.withAllGames;

/** `GET /api/tiers` — the eight tiers with their bounds. */
export const tiers = fixtures.tiers;
