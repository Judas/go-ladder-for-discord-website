import { useEffect, useMemo, useRef, useState } from 'react';

import { readRecord } from '../goRecord.js';
import { BOARD_STYLES, DEFAULT_BOARD_STYLE } from '../goBoardStyles.js';

/**
 * Replays an SGF on a goban, and hands the page what it needs to draw everything around it.
 *
 * This is the only place on the site that touches `window.WGo` (vendored in public/wgo/, loaded by index.html). Only
 * WGo's engine is used — `WGo.Player`, which parses the record, keeps the position and draws the board canvas. Its
 * `BasicPlayer` interface is not: the controls, the scoreboard, the chat and the details are the site's own.
 *
 * Returns `boardRef` (attach it to an empty element: the board canvas is appended to it and sized to its width),
 * `state` (null until the record is read, `{error: true}` if it cannot be) and `controls`.
 *
 * What WGo is told not to do, and why:
 * - `enableWheel: false` — it turns the wheel over the board into moves, and with `lockScroll` swallows the page's
 *   scroll whenever the pointer crosses the board.
 * - `enableKeys: false` — it would take `document.onkeydown` for itself, arrow keys included, on every page until
 *   reload. The game page binds its own keys.
 */
export default function useGoReplay(sgf, styleKey = DEFAULT_BOARD_STYLE) {
    const boardRef = useRef(null);
    const playerRef = useRef(null);
    const [state, setState] = useState(null);

    useEffect(() => {
        const WGo = window.WGo;
        const container = boardRef.current;
        if (!WGo || !container || !sgf) { return undefined; }

        const style = BOARD_STYLES[styleKey] ?? BOARD_STYLES[DEFAULT_BOARD_STYLE];
        let record = null;

        const snapshot = player => {
            const reader = player.kifuReader;
            const node = reader.node;
            return {
                record,
                move: reader.path.m,
                turn: reader.game.turn === WGo.B ? 'black' : 'white',
                captures: { black: reader.game.getCaptureCount(WGo.B), white: reader.game.getCaptureCount(WGo.W) },
                lastMove: node.move ? { colour: node.move.c === WGo.B ? 'black' : 'white', pass: !!node.move.pass } : null,
            };
        };

        let player;
        try {
            player = new WGo.Player({
                sgf,
                enableWheel: false,
                lockScroll: false,
                enableKeys: false,
                board: style.board(WGo),
                kifuLoaded: event => { record = readRecord(event.kifu); },
                update: event => setState(snapshot(event.target)),
            });
        } catch {
            // A record WGo cannot read throws out of the constructor. Reported from a microtask, like useApi's
            // results, so no state is set in the effect body itself.
            queueMicrotask(() => setState({ error: true }));
            return undefined;
        }

        playerRef.current = player;
        container.appendChild(player.element);

        // The board has no size until it is given one. Sized now, then whenever its container changes width.
        const resize = width => { if (width > 0) { player.board.setWidth(Math.floor(width)); } };
        resize(container.clientWidth);
        const observer = typeof ResizeObserver === 'undefined'
            ? null
            : new ResizeObserver(entries => resize(entries[0].contentRect.width));
        observer?.observe(container);

        return () => {
            observer?.disconnect();
            player.setWheel(false);
            playerRef.current = null;
            container.innerHTML = '';
        };
    }, [sgf, styleKey]);

    const controls = useMemo(() => ({
        first: () => playerRef.current?.first(),
        previous: () => playerRef.current?.previous(),
        next: () => playerRef.current?.next(),
        last: () => playerRef.current?.last(),
        goTo: move => playerRef.current?.goTo(move),
    }), []);

    return { boardRef, state, controls };
}
