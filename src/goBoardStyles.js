/**
 * How the goban is drawn. Each style is a function of the `WGo` global, since the draw handlers and the base theme
 * live on it and it only exists once the vendored scripts have run.
 *
 * A style may also bring `lastMove`, a draw handler for the marker on the stone just played. When it does, WGo's own
 * marker (a circle it hardcodes) is turned off and `useGoReplay` places this one on every update instead.
 *
 * Adding a style is adding an entry here — `useGoReplay` takes its key, and nothing else needs to know. The wood
 * texture and WGo's shell stones, for instance, are `{ background: WGo.DIR + 'wood1.jpg', stoneHandler:
 * WGo.Board.drawHandlers.SHELL }`, with the default theme.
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
                // MONO strokes its stones with this width — WGo's default, a radius over 8, ringed the white stones
                // too heavily. It is also the width of the SGF's own markup (squares, triangles), thinner with it.
                markupLinesWidth: board => Math.max(1, board.stoneRadius / 20),
            },
        }),
        // A dot rather than WGo's circle: white on a black stone, black on a white one.
        lastMove: () => centreDot({ black: '#FFFFFF', white: '#000000' }),
    },
};

export const DEFAULT_BOARD_STYLE = 'flat';

/**
 * A small filled dot at the centre of the stone just played, in the colour given for that stone's colour. Placed on
 * the stone's field like WGo's own markers, so it is cleared and redrawn with the field.
 *
 * `this` is the canvas context of the layer, which is how WGo calls a draw handler.
 */
function centreDot(colours) {
    return {
        stone: {
            draw(args, board) {
                const stone = board.obj_arr[args.x][args.y][0];
                this.beginPath();
                this.arc(board.getX(args.x), board.getY(args.y), Math.max(2, board.stoneRadius / 4), 0, 2 * Math.PI, true);
                this.fillStyle = stone && stone.c === window.WGo.W ? colours.white : colours.black;
                this.fill();
            },
        },
    };
}
