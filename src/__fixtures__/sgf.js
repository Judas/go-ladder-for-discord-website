/**
 * SGF records for the game page's tests.
 *
 * ⚠ Hand-written, not captured — and said so, per the fixture rule in CLAUDE.md. What is real is the format, not the
 * game: the header properties and the chat convention (`C[Name: message]`, one line per message, several on one node)
 * are the ones observed on 30 November 2026 in an OGS game served by `/gold/api/game/{id}` on fg_dev — PB, PW, BR,
 * WR, KM, RE, DT, RU, TM, OT, GN, PC. The players are invented (`Test Boreale`, `Test Vega`); fg_dev is not
 * anonymised, so nothing was copied from the captured record but its shape.
 *
 * The record is parsed by the real vendored WGo (see setupTests.js), so a shape WGo reads differently fails here.
 */

/** Seven nodes on the main line: chat on the root, at moves 1 and 4, two lines on move 4, a pass at move 6. */
export const commentedGame = '(;FF[4]CA[UTF-8]GM[1]SZ[19]'
    + 'PB[Test Boreale]PW[Test Vega]BR[5k]WR[4k]KM[6.5]RE[W+R]DT[2026-11-27]RU[Japanese]TM[180]OT[10 fischer]'
    + 'GN[FGC10 - Test]PC[OGS: https://online-go.com/game/90000001]'
    + 'C[Test Vega: Bonne partie :)\nTest Boreale: Bonne partie !]'
    + ';B[pd]C[Test Boreale: on y va]'
    + ';W[dd]'
    + ';B[pq]'
    + ';W[dp]C[Test Vega: hm\nTest Boreale: hmm]'
    + ';B[qk]'
    + ';W[]'
    + ';B[])';

/** A game with nothing said and few properties: no chat, no time, no place. */
export const silentGame = '(;FF[4]GM[1]SZ[13]PB[Test Boreale]PW[Test Vega]KM[0.5]RE[B+3.5]HA[2]'
    + ';W[cc];B[kk];W[ck])';
