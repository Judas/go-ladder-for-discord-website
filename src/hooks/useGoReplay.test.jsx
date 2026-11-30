import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import useGoReplay from './useGoReplay.js';
import { commentedGame } from '../__fixtures__/sgf.js';

/** Runs the hook on the real vendored WGo (setupTests.js) and prints the move it stands on. */
function Probe({ startMove }) {
    const { boardRef, state } = useGoReplay(commentedGame, undefined, { startMove });
    return <><div ref={boardRef} /><p>{state ? `move ${state.move}` : 'loading'}</p></>;
}

describe('useGoReplay', () => {
    it('opens on the empty board by default', async () => {
        render(<Probe />);
        expect(await screen.findByText('move 0')).toBeInTheDocument();
    });

    it('opens at the move asked for', async () => {
        render(<Probe startMove={3} />);
        expect(await screen.findByText('move 3')).toBeInTheDocument();
    });

    it('stops at the last move when the game is shorter than the move asked for', async () => {
        // The record has seven moves.
        render(<Probe startMove={40} />);
        expect(await screen.findByText('move 7')).toBeInTheDocument();
    });
});
