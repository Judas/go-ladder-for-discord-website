import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import Game from './Game.jsx';
import { commentedGame, silentGame } from '../__fixtures__/sgf.js';
import { expectNoConsoleErrors, fixtures, renderAt, stubApi } from '../testUtils.jsx';

/**
 * The game page replays its record with the real vendored WGo (setupTests.js) — only the canvas is missing — so
 * stepping, the move counter, the side to play and the chat all come from WGo's own reader here.
 *
 * The payload is the captured `gameDetail` with its `sgf` swapped for a hand-written record that carries chat and a
 * full header (see __fixtures__/sgf.js); everything else in it is as the server sends it.
 */
const render = (sgf = commentedGame) => {
    stubApi({ '/api/game/': { ...fixtures.gameDetail, sgf } });
    return renderAt(<Game />, { path: `/game/${fixtures.gameDetail.goldId}`, route: '/game/:gameId' });
};

const position = () => document.querySelector('.Game__Position');
/** The chat lines marked as said at the current move. */
const current = () => [...document.querySelectorAll('#game-chat [aria-current="step"]')].map(line => line.getAttribute('aria-label'));

describe('Game', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('shows both players, the board and the start of the game, and warns about nothing', async () => {
        await expectNoConsoleErrors(async () => {
            render();
            await screen.findByRole('slider', { name: 'Coup' });
        });

        const { black, white } = fixtures.gameDetail;
        expect(screen.getByRole('link', { name: black.discordName })).toHaveAttribute('href', `/player/${black.discordId}`);
        expect(screen.getByRole('link', { name: new RegExp(white.discordName) })).toHaveTextContent('vainqueur');
        expect(screen.getByRole('img', { name: 'Goban' })).toBeInTheDocument();

        expect(position()).toHaveTextContent('Coup 0 / 7');
        expect(position()).toHaveTextContent('Noir joue');
        expect(screen.getByRole('button', { name: 'Coup précédent' })).toBeDisabled();
        expect(screen.getByRole('button', { name: 'Début de la partie' })).toBeDisabled();
        // The root's two greetings are what was said "at move 0".
        expect(current()).toEqual(['Coup 0 : Test Vega, Bonne partie :)', 'Coup 0 : Test Boreale, Bonne partie !']);
    });

    it('steps through the game with the buttons, and marks what was said at each move', async () => {
        render();
        await screen.findByRole('slider', { name: 'Coup' });

        await userEvent.click(screen.getByRole('button', { name: 'Coup suivant' }));
        expect(position()).toHaveTextContent('Coup 1 / 7');
        expect(position()).toHaveTextContent('Blanc joue');
        expect(current()).toEqual(['Coup 1 : Test Boreale, on y va']);

        await userEvent.click(screen.getByRole('button', { name: 'Coup suivant' }));
        expect(current()).toEqual([]);

        await userEvent.click(screen.getByRole('button', { name: 'Coup précédent' }));
        expect(position()).toHaveTextContent('Coup 1 / 7');
    });

    it('stops at the end, with nothing left to step to', async () => {
        render();
        await screen.findByRole('slider', { name: 'Coup' });

        await userEvent.click(screen.getByRole('button', { name: 'Fin de la partie' }));
        expect(position()).toHaveTextContent('Coup 7 / 7');
        expect(position()).toHaveTextContent('Fin de partie');
        expect(screen.getByRole('button', { name: 'Coup suivant' })).toBeDisabled();
    });

    it('jumps to any move from the scrubber, and from a chat line', async () => {
        render();
        await screen.findByRole('slider', { name: 'Coup' });

        fireEvent.change(screen.getByRole('slider', { name: 'Coup' }), { target: { value: '4' } });
        expect(position()).toHaveTextContent('Coup 4 / 7');
        expect(current()).toEqual(['Coup 4 : Test Vega, hm', 'Coup 4 : Test Boreale, hmm']);

        await userEvent.click(screen.getByRole('button', { name: 'Coup 1 : Test Boreale, on y va' }));
        expect(position()).toHaveTextContent('Coup 1 / 7');
        expect(screen.getByRole('button', { name: 'Coup 1 : Test Boreale, on y va' })).toHaveAttribute('aria-current', 'step');
    });

    it('steps with the arrow keys and jumps with Home and End, but leaves the scrubber its own arrows', async () => {
        render();
        await screen.findByRole('slider', { name: 'Coup' });

        await userEvent.keyboard('{ArrowRight}{ArrowRight}');
        expect(position()).toHaveTextContent('Coup 2 / 7');
        await userEvent.keyboard('{End}');
        expect(position()).toHaveTextContent('Coup 7 / 7');
        await userEvent.keyboard('{Home}');
        expect(position()).toHaveTextContent('Coup 0 / 7');

        // Focused, the range input moves itself; the page must not move it a second time.
        const slider = screen.getByRole('slider', { name: 'Coup' });
        slider.focus();
        fireEvent.keyDown(slider, { key: 'ArrowRight' });
        expect(position()).toHaveTextContent('Coup 0 / 7');
    });

    it('opens on the details, with the result, switches to the chat, and links the game on OGS', async () => {
        render();
        await screen.findByRole('slider', { name: 'Coup' });

        const chat = document.getElementById('game-chat');
        const info = document.getElementById('game-info');
        // Details first, both in the switch and in the page's order.
        expect(screen.getAllByRole('button', { name: /^(Infos|Discussion)/ }).map(b => b.textContent))
            .toEqual(['Infos', 'Discussion 5']);
        expect(info.compareDocumentPosition(chat) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(info).toHaveClass('is-active');
        expect(chat).not.toHaveClass('is-active');

        // The game's title heads the details, and is not repeated as a line of them.
        expect(within(info).getByRole('heading', { name: 'FGC10 - Test' })).toBeInTheDocument();
        expect(within(info).queryByText('Partie')).not.toBeInTheDocument();
        expect(within(info).getByText('Blanc gagne par abandon')).toBeInTheDocument();
        expect(within(info).getByText('japonaises · komi 6,5')).toBeInTheDocument();
        expect(within(info).queryByText('Goban')).not.toBeInTheDocument();
        expect(within(info).getByText('3 min + 10 fischer')).toBeInTheDocument();
        expect(within(info).getByRole('link', { name: 'Voir sur OGS ↗' }))
            .toHaveAttribute('href', 'https://online-go.com/game/90000001');

        await userEvent.click(screen.getByRole('button', { name: /^Discussion/ }));
        expect(chat).toHaveClass('is-active');
        expect(info).not.toHaveClass('is-active');
    });

    it('says so when nothing was said, and leaves out what the record does not carry', async () => {
        render(silentGame);
        await screen.findByRole('slider', { name: 'Coup' });

        expect(screen.getByText('Aucun message dans cette partie.')).toBeInTheDocument();
        const info = document.getElementById('game-info');
        // No title in the record: the details keep a plain heading.
        expect(within(info).getByRole('heading', { name: 'Infos' })).toBeInTheDocument();
        expect(within(info).queryByText('Cadence')).not.toBeInTheDocument();
        expect(within(info).getByText('2 pierres')).toBeInTheDocument();
        expect(within(info).queryByRole('link')).not.toBeInTheDocument();
    });
});

describe('Game board', () => {
    afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

    /** The WGo player the page built, caught on its way through the constructor. */
    const spyPlayer = () => {
        const Real = window.WGo.Player;
        let built;
        vi.spyOn(window.WGo, 'Player').mockImplementation(function (config) {
            built = new Real(config);
            return built;
        });
        return () => built;
    };
    const markers = player => player.board.objects.filter(o => typeof o.type === 'object');

    it('marks the stone just played with one dot of its own, never WGo\'s circle', async () => {
        const player = spyPlayer();
        render();
        await screen.findByRole('slider', { name: 'Coup' });

        expect(player().config.markLastMove).toBe(false);
        expect(player().board.objects.filter(o => o.type === 'CR')).toEqual([]);
        expect(markers(player())).toEqual([]);

        await userEvent.click(screen.getByRole('button', { name: 'Coup suivant' }));
        await userEvent.click(screen.getByRole('button', { name: 'Coup suivant' }));
        // Move 2 is W[dd]: column d, row d — (3, 3). One dot, the first one gone.
        expect(markers(player())).toHaveLength(1);
        expect(markers(player())[0]).toMatchObject({ x: 3, y: 3 });

        // Move 6 is a pass: no stone, so no dot.
        fireEvent.change(screen.getByRole('slider', { name: 'Coup' }), { target: { value: '6' } });
        expect(markers(player())).toEqual([]);
    });
});
