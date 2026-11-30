import { describe, expect, it } from 'vitest';

import { formatResult, formatTime, parseComment, readRecord } from './goRecord.js';
import { commentedGame, silentGame } from './__fixtures__/sgf.js';

/** Parsed by the real vendored WGo, loaded in setupTests.js. */
const kifuOf = sgf => window.WGo.Kifu.fromSgf(sgf);

describe('readRecord', () => {
    it('counts the main line as WGo\'s reader does, the root being 0', () => {
        expect(readRecord(kifuOf(commentedGame)).length).toBe(7);
        expect(readRecord(kifuOf(silentGame)).length).toBe(3);
    });

    it('reads every chat line with its move and its author, in order', () => {
        const { comments } = readRecord(kifuOf(commentedGame));

        expect(comments).toEqual([
            { move: 0, author: 'Test Vega', text: 'Bonne partie :)' },
            { move: 0, author: 'Test Boreale', text: 'Bonne partie !' },
            { move: 1, author: 'Test Boreale', text: 'on y va' },
            { move: 4, author: 'Test Vega', text: 'hm' },
            { move: 4, author: 'Test Boreale', text: 'hmm' },
        ]);
    });

    it('reads the details in French, and leaves out what the record does not say', () => {
        expect(readRecord(kifuOf(commentedGame)).info).toEqual({
            name: 'FGC10 - Test',
            date: '2026-11-27',
            result: 'Blanc gagne par abandon',
            rules: 'japonaises',
            komi: '6,5',
            handicap: null,
            time: '3 min',
            overtime: '10 fischer',
            size: 19,
            link: 'https://online-go.com/game/90000001',
        });

        const silent = readRecord(kifuOf(silentGame));
        expect(silent.comments).toEqual([]);
        expect(silent.info).toMatchObject({ result: 'Noir gagne de 3,5 points', handicap: 2, size: 13, time: null, link: null, rules: null });
    });
});

describe('parseComment', () => {
    it('keeps a line with no author whole', () => {
        expect(parseComment('Une note sans auteur')).toEqual([{ author: null, text: 'Une note sans auteur' }]);
    });

    it('does not take a colon deep inside a sentence for an author', () => {
        expect(parseComment('Ceci est une très longue phrase qui finit par une question : vraiment ?'))
            .toEqual([{ author: null, text: 'Ceci est une très longue phrase qui finit par une question : vraiment ?' }]);
    });
});

describe('formatResult', () => {
    it.each([
        ['B+R', 'Noir gagne par abandon'],
        ['W+Resign', 'Blanc gagne par abandon'],
        ['B+T', 'Noir gagne au temps'],
        ['W+F', 'Blanc gagne par forfait'],
        ['W+0.5', 'Blanc gagne de 0,5 point'],
        ['B+12', 'Noir gagne de 12 points'],
        ['B+', 'Noir gagne'],
        ['0', 'Partie nulle'],
        ['Jigo', 'Partie nulle'],
        ['Void', 'Sans résultat'],
        ['quelque chose', 'quelque chose'],
    ])('%s → %s', (re, words) => {
        expect(formatResult(re)).toBe(words);
    });
});

describe('formatTime', () => {
    it.each([[180, '3 min'], [90, '1 min 30 s'], [45, '45 s'], [3600, '1 h'], [5400, '1 h 30'], [0, null]])(
        '%s s → %s', (seconds, words) => { expect(formatTime(seconds)).toBe(words); });
});
