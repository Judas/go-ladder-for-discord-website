import { describe, expect, it } from 'vitest';

import { BOARD_STYLES } from './goBoardStyles.js';

/** A canvas context that records the colour and the size of what it is asked to fill. */
const context = () => {
    const calls = [];
    return { calls, beginPath() {}, arc(x, y, r) { this.r = r; }, fill() { calls.push([this.fillStyle, this.r]); } };
};
const board = stone => ({ getX: x => x * 10, getY: y => y * 10, stoneRadius: 20, obj_arr: { 3: { 3: [stone] } } });
const { B, W } = window.WGo;

describe('the flat board', () => {
    const style = BOARD_STYLES.flat;

    it('rings its stones with a line a radius over 20, never under a pixel', () => {
        const width = style.board(window.WGo).theme.markupLinesWidth;
        expect(width({ stoneRadius: 40 })).toBe(2);
        expect(width({ stoneRadius: 10 })).toBe(1);
    });

    it('marks the stone just played with a centred dot of the other colour, a quarter of the radius', () => {
        const dot = style.lastMove().stone;

        const onBlack = context();
        dot.draw.call(onBlack, { x: 3, y: 3 }, board({ c: B }));
        expect(onBlack.calls).toEqual([['#FFFFFF', 5]]);

        const onWhite = context();
        dot.draw.call(onWhite, { x: 3, y: 3 }, board({ c: W }));
        expect(onWhite.calls).toEqual([['#000000', 5]]);
    });
});
