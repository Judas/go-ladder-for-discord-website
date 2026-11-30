/**
 * How the goban is drawn. Each style is a function of the `WGo` global, since the draw handlers and the base theme
 * live on it and it only exists once the vendored scripts have run.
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
            stoneHandler: WGo.Board.drawHandlers.NORMAL,
            theme: {
                ...WGo.Board.themes.default,
                gridLinesColor: '#5A4120',
                starColor: '#4A3418',
                shadowColor: 'rgba(40, 25, 10, .35)',
                shadowTransparentColor: 'rgba(40, 25, 10, 0)',
            },
        }),
    },
};

export const DEFAULT_BOARD_STYLE = 'flat';
