/**
 * How the goban is drawn. Each style's `board` is a function of the `WGo` global — the draw handlers and the base
 * theme live on it, and it only exists once the vendored scripts have run — and of the site's colours, read from the
 * CSS custom properties at the moment the board is built (`--bg`, `--accent`), so a board follows the theme.
 *
 * A style may also bring `lastMove`, its own marker for the stone just played. When it does, WGo's own marker (a
 * circle it hardcodes) is turned off and `useGoReplay` draws this one instead.
 *
 * Adding a style is adding an entry here, and it appears in the page's picker. The wood texture and WGo's shell
 * stones, for instance, are `{ background: WGo.DIR + 'wood1.jpg', stoneHandler: WGo.Board.drawHandlers.SHELL }` with
 * the default theme.
 */
export const BOARD_STYLES = {
    flat: {
        label: 'Uni',
        board: WGo => ({
            // A flat wood tone, no texture: it sits on the dark page without the photographic grain of wood1.jpg.
            background: '#D8B26A',
            stoneHandler: WGo.Board.drawHandlers.MONO,
            theme: {
                ...WGo.Board.themes.default,
                gridLinesColor: '#5A4120',
                starColor: '#4A3418',
                shadowColor: 'rgba(40, 25, 10, .35)',
                shadowTransparentColor: 'rgba(40, 25, 10, 0)',
            },
        }),
    },

    /*
     * The site's own colours: the board is the page, the grid and the star points are the accent, black stones are
     * solid accent and white stones are the page ringed with it. The stone just played carries a dot in the other
     * colour — the page on a black stone, the accent on a white one.
     */
    gold: {
        label: 'Or',
        board: (WGo, colours) => ({
            background: colours.bg,
            stoneHandler: monoStones({
                black: { fill: colours.accent, stroke: colours.accent },
                white: { fill: colours.bg, stroke: colours.accent },
            }),
            theme: {
                ...WGo.Board.themes.default,
                gridLinesColor: colours.accent,
                starColor: colours.accent,
            },
        }),
        lastMove: colours => centreDot({ black: colours.bg, white: colours.accent }),
    },
};

export const DEFAULT_BOARD_STYLE = 'flat';

/**
 * Flat stones in given colours — WGo's MONO, whose black and white are hardcoded, with the colours as parameters.
 * Same geometry: a disc of the stone radius less the border, the border drawn on its edge.
 *
 * `this` is the canvas context of the board's stone layer, which is how WGo calls a draw handler.
 */
function monoStones(colours) {
    return {
        stone: {
            draw(args, board) {
                const x = board.getX(args.x);
                const y = board.getY(args.y);
                const lineWidth = Math.max(1, board.stoneRadius / 8);
                const colour = args.c === window.WGo.W ? colours.white : colours.black;

                this.beginPath();
                this.arc(x, y, Math.max(0, board.stoneRadius - lineWidth), 0, 2 * Math.PI, true);
                this.fillStyle = colour.fill;
                this.fill();
                this.lineWidth = lineWidth;
                this.strokeStyle = colour.stroke;
                this.stroke();
            },
        },
    };
}

/**
 * A small filled dot at the centre of the stone just played, in the colour given for that stone's colour. Drawn on
 * the stone's field like WGo's own markers, so it is cleared and redrawn with the field.
 */
function centreDot(colours) {
    return {
        stone: {
            draw(args, board) {
                const stone = board.obj_arr[args.x][args.y][0];
                const x = board.getX(args.x);
                const y = board.getY(args.y);

                this.beginPath();
                this.arc(x, y, Math.max(2, board.stoneRadius / 4), 0, 2 * Math.PI, true);
                this.fillStyle = stone && stone.c === window.WGo.W ? colours.white : colours.black;
                this.fill();
            },
        },
    };
}

/** The site's colours, for the canvas, which cannot read a CSS variable itself. Falls back on the token values. */
export function siteColours() {
    const read = (name, fallback) => {
        const value = typeof document === 'undefined'
            ? ''
            : getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        return value || fallback;
    };
    return { bg: read('--bg', '#0E0D0B'), accent: read('--accent', '#FCA311') };
}
