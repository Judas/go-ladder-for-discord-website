import { useEffect, useRef } from 'react';

/**
 * The two layouts WGo picks between, narrow first.
 *
 * Built inside the effect rather than in the component body, which is what the array used to be: a fresh array on
 * every render is a fresh dependency on every render, so listing it would have rebuilt the whole board each time —
 * and leaving it out was a lie the linter was right to flag. It also reads `window.WGo`, which only exists once the
 * vendored scripts in index.html have run, so it cannot be a module-level constant either.
 */
function layouts() {
    return [
        {
            // Narrow layout. WGo measures its own element, not the viewport: below 640px of board container the info
            // box goes on top and the controls under the board — the site's own 640px breakpoint.
            conditions: {
                maxWidth: 640,
            },
            layout: {
                top: ["InfoBox"],
                bottom: ["Control", "CommentBox"]
            },
            className: "wgo-xsmall",
        },
        {
            // Desktop layout
            layout: window.WGo.BasicPlayer.layouts["right_top"],
            className: "wgo-twocols wgo-large",
        }
    ];
}

export default function WGOPlayer({sgf, move = 0}) {
    const wgoref = useRef(null);

    useEffect(() => {
        const elem = wgoref.current;
        const player = new window.WGo.BasicPlayer(elem, {
            sgf: sgf,
            layout: layouts(),
            move: parseInt(move)
        });

        // WGo appends its own DOM to the container and has no teardown of its own, so a re-run has to clear it —
        // otherwise a second board is built beside the first instead of replacing it.
        //
        // ⚠ It also adds a `resize` listener to `window` and keeps no handle to remove it (public/wgo/basicplayer.js).
        // The listener does nothing while `noresize` is set, so setting it here stops a detached board from being
        // measured and redrawn on every resize for the rest of the session. The closure itself stays — removing it
        // would mean patching the vendored minified file.
        return () => {
            player.noresize = true;
            elem.innerHTML = '';
        };
    }, [sgf, move])

    return <div ref={wgoref} />
}
