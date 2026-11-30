import { describe, expect, it } from 'vitest';

import { BOARD_STYLES } from './goBoardStyles.js';

/** A canvas context that records the colours it is asked to paint with. */
const context = () => {
    const calls = [];
    return {
        calls,
        beginPath() {}, arc() {}, stroke() { calls.push(['stroke', this.strokeStyle]); }, fill() { calls.push(['fill', this.fillStyle]); },
    };
};
const board = stone => ({ getX: x => x * 10, getY: y => y * 10, stoneRadius: 10, obj_arr: { 3: { 3: [stone] } } });
const colours = { bg: '#000001', accent: '#FFFF01' };
const { B, W } = window.WGo;

describe('the gold board', () => {
    const style = BOARD_STYLES.gold;
    const stones = style.board(window.WGo, colours).stoneHandler.stone;

    it('draws black stones solid accent, and white stones the page ringed with accent', () => {
        const black = context();
        stones.draw.call(black, { x: 3, y: 3, c: B }, board({ c: B }));
        expect(black.calls).toEqual([['fill', colours.accent], ['stroke', colours.accent]]);

        const white = context();
        stones.draw.call(white, { x: 3, y: 3, c: W }, board({ c: W }));
        expect(white.calls).toEqual([['fill', colours.bg], ['stroke', colours.accent]]);
    });

    it('marks the stone just played with a dot of the other colour', () => {
        const dot = style.lastMove(colours).stone;

        const onBlack = context();
        dot.draw.call(onBlack, { x: 3, y: 3 }, board({ c: B }));
        expect(onBlack.calls).toEqual([['fill', colours.bg]]);

        const onWhite = context();
        dot.draw.call(onWhite, { x: 3, y: 3 }, board({ c: W }));
        expect(onWhite.calls).toEqual([['fill', colours.accent]]);
    });

    it('draws the grid and the star points in the accent, on the page colour', () => {
        const config = style.board(window.WGo, colours);
        expect(config.background).toBe(colours.bg);
        expect(config.theme.gridLinesColor).toBe(colours.accent);
        expect(config.theme.starColor).toBe(colours.accent);
    });
});
