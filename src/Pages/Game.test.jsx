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
const now = () => document.querySelector('.Game__Now');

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
        expect(within(now()).getByText('Bonne partie :)')).toBeInTheDocument();
    });

    it('steps through the game with the buttons, and says who plays and what was said', async () => {
        render();
        await screen.findByRole('slider', { name: 'Coup' });

        await userEvent.click(screen.getByRole('button', { name: 'Coup suivant' }));
        expect(position()).toHaveTextContent('Coup 1 / 7');
        expect(position()).toHaveTextContent('Blanc joue');
        expect(within(now()).getByText('on y va')).toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'Coup suivant' }));
        expect(within(now()).getByText('Aucun message à ce coup.')).toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'Coup précédent' }));
        expect(position()).toHaveTextContent('Coup 1 / 7');
    });

    it('shows the result at the end, and nothing left to step to', async () => {
        render();
        await screen.findByRole('slider', { name: 'Coup' });

        await userEvent.click(screen.getByRole('button', { name: 'Fin de la partie' }));
        expect(position()).toHaveTextContent('Coup 7 / 7');
        expect(position()).toHaveTextContent('Fin de partie');
        expect(within(now()).getByText('Blanc gagne par abandon')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Coup suivant' })).toBeDisabled();
    });

    it('says when a player passes', async () => {
        render();
        await screen.findByRole('slider', { name: 'Coup' });

        fireEvent.change(screen.getByRole('slider', { name: 'Coup' }), { target: { value: '6' } });
        expect(within(now()).getByText('Blanc passe.')).toBeInTheDocument();
    });

    it('jumps to any move from the scrubber, and from a chat line', async () => {
        render();
        await screen.findByRole('slider', { name: 'Coup' });

        fireEvent.change(screen.getByRole('slider', { name: 'Coup' }), { target: { value: '4' } });
        expect(position()).toHaveTextContent('Coup 4 / 7');
        expect(within(now()).getByText('hm')).toBeInTheDocument();
        expect(within(now()).getByText('hmm')).toBeInTheDocument();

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

    it('switches between the chat and the details, and links the game on OGS', async () => {
        render();
        await screen.findByRole('slider', { name: 'Coup' });

        const chat = document.getElementById('game-chat');
        const info = document.getElementById('game-info');
        expect(chat).toHaveClass('is-active');
        expect(info).not.toHaveClass('is-active');

        await userEvent.click(screen.getByRole('button', { name: 'Infos' }));
        expect(info).toHaveClass('is-active');
        expect(chat).not.toHaveClass('is-active');
        expect(within(info).getByText('japonaises · komi 6,5')).toBeInTheDocument();
        expect(within(info).getByText('3 min + 10 fischer')).toBeInTheDocument();
        expect(within(info).getByRole('link', { name: 'Voir sur OGS ↗' }))
            .toHaveAttribute('href', 'https://online-go.com/game/90000001');
    });

    it('says so when nothing was said, and leaves out what the record does not carry', async () => {
        render(silentGame);
        await screen.findByRole('slider', { name: 'Coup' });

        expect(screen.getByText('Aucun message dans cette partie.')).toBeInTheDocument();
        const info = document.getElementById('game-info');
        expect(within(info).queryByText('Cadence')).not.toBeInTheDocument();
        expect(within(info).getByText('2 pierres')).toBeInTheDocument();
        expect(within(info).queryByRole('link')).not.toBeInTheDocument();
    });
});

const players = [];

describe('Game board styles', () => {
    afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear(); players.length = 0; });

    /** The board WGo built last: the hook appends its element into the goban container. */
    const board = () => document.querySelector('.Game__Board > div');
    const spyPlayers = () => {
        const Real = window.WGo.Player;
        vi.spyOn(window.WGo, 'Player').mockImplementation(function (config) {
            const player = new Real(config);
            players.push(player);
            return player;
        });
        return () => players[players.length - 1];
    };

    it('opens on the flat board, with WGo\'s own marker on the last stone', async () => {
        const latest = spyPlayers();
        render();
        await screen.findByRole('slider', { name: 'Coup' });

        expect(board()).toBeInTheDocument();
        expect(latest().config.markLastMove).toBe(true);
        expect(latest().board.config.background).toBe('#D8B26A');
    });

    it('switches to the gold board from the details, keeps the move, and remembers the choice', async () => {
        const latest = spyPlayers();
        render();
        await screen.findByRole('slider', { name: 'Coup' });
        fireEvent.change(screen.getByRole('slider', { name: 'Coup' }), { target: { value: '3' } });

        await userEvent.click(screen.getByRole('button', { name: 'Or' }));
        expect(screen.getByRole('button', { name: 'Or' })).toHaveAttribute('aria-pressed', 'true');
        expect(latest().config.markLastMove).toBe(false);
        expect(latest().board.config.background).toBe('#0E0D0B');
        expect(document.querySelector('.Game__Position')).toHaveTextContent('Coup 3 / 7');
        expect(localStorage.getItem('gold_board_style')).toBe('gold');
    });

    it('puts exactly one dot, on the stone just played, and none at the start', async () => {
        localStorage.setItem('gold_board_style', 'gold');
        const latest = spyPlayers();
        render();
        await screen.findByRole('slider', { name: 'Coup' });

        const markers = () => latest().board.objects.filter(o => typeof o.type === 'object');
        expect(markers()).toEqual([]);

        await userEvent.click(screen.getByRole('button', { name: 'Coup suivant' }));
        await userEvent.click(screen.getByRole('button', { name: 'Coup suivant' }));
        // Move 2 is W[dd]: column d, row d — (3, 3).
        expect(markers()).toHaveLength(1);
        expect(markers()[0]).toMatchObject({ x: 3, y: 3 });

        // Move 6 is a pass: no stone, so no dot.
        fireEvent.change(screen.getByRole('slider', { name: 'Coup' }), { target: { value: '6' } });
        expect(markers()).toEqual([]);
    });
});
