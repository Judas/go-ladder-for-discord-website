import useGoReplay from '../hooks/useGoReplay.js';

import './GoPreview.css';

/** The move the thumbnail shows: the opening is laid out by then, and a short game shows its last move instead. */
const PREVIEW_MOVE = 40;

/**
 * A game at move 40 as a small, inert board: the game page's board style, no controls, no marker on the last
 * stone. Decorative — whatever leads to the game names it — so it is hidden from screen readers.
 *
 * The board is sized to this element's width, so the caller sets the width (see `.GoPreview`).
 */
export default function GoPreview({ sgf, className = '' }) {
    const { boardRef } = useGoReplay(sgf, undefined, { startMove: PREVIEW_MOVE, lastMove: false });

    return (
        <div className={`GoPreview ${className}`.trim()} aria-hidden={'true'}>
            <div className={'GoPreview__board'} ref={boardRef} />
        </div>
    );
}
