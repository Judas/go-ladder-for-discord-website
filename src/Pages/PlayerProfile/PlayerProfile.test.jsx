import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import PlayerProfile from './index.jsx';
import { GAMES_SHOWN } from './GamesTab.jsx';
import { tiers, unranked, withAllGames, withHouseAndLeague, withHouseOnly, withoutHouse } from '../../__fixtures__/profile.js';
import { housesPopulated } from '../../__fixtures__/houses.js';
import { HOUSE_QUIZ_POOL, QUIZ_LENGTH } from '../../houseQuiz.js';
import { expectNoConsoleErrors, renderAt, stubApi } from '../../testUtils.jsx';

/**
 * The period is not on the profile — it rides on the `house` and `league` blocks, and both are null exactly when
 * the join buttons are needed — so the page reads it off /api/houses. That stub is not optional here.
 *
 * The same response carries the four houses, which both the entry questionnaire and a summer `CHANGE` need to name a
 * destination: the captured list, so a slug the site writes down and no longer exists shows up as a failure here.
 */
const renderProfile = (profile, { period = 'VACATION', tab, ...overrides } = {}) => {
    const fetchStub = stubApi({
        '/api/player/': profile,
        '/api/tiers': tiers,
        '/api/houses': { period, season: '2025-2026', houses: housesPopulated.houses },
        '/api/house/join': {},
        '/api/league/join': {},
        ...overrides,
    });
    const path = tab ? `/player/${profile.discordId}/${tab}` : `/player/${profile.discordId}`;
    const view = renderAt(<PlayerProfile />, { path, route: '/player/:playerId/:tab?' });
    return Object.assign(fetchStub, { unmount: view.unmount });
};

/**
 * The profile is three tabs, and only the active one is rendered: each block of tests renders on the tab its
 * subject lives on. `render` is shadowed per describe with the right tab; the default, no tab, is the games.
 */
const onTab = tab => (profile, options = {}) => renderProfile(profile, { tab, ...options });
const render = onTab(undefined);

/** The house lore the page displays comes from /api/houses, so the tests read it from the same place. */
const houseNamed = slug => housesPopulated.houses.find(house => house.slug === slug);

/**
 * The question on screen, read back from the pool.
 *
 * The site draws ten questions out of the pool and shuffles their answers, so a test cannot know in advance which
 * question is asked, nor in which order — only that whatever it shows comes from the pool. Matching on the question
 * text is what gives the answers back, and with them the house each one scores for.
 */
const currentQuestion = () => HOUSE_QUIZ_POOL.find(question => screen.queryByText(question.question) != null);

/**
 * Answers the whole questionnaire towards `slug`: every question offers exactly one answer per house, so ten answers
 * for the same house make it the winner outright and the draw never runs.
 */
const answerEverythingFor = async slug => {
    for (let asked = 0; asked < QUIZ_LENGTH; asked++) {
        const answer = currentQuestion().answers.find(candidate => candidate.house === slug);
        await userEvent.click(screen.getByRole('button', { name: answer.label }));
    }
};

/** Signs the visitor in as `discordId`, the way AuthProfile stores it. */
const signInAs = (discordId, admin = false) => {
    localStorage.setItem('user_profile', JSON.stringify({
        discordId,
        name: 'Moi',
        avatar: '',
        expirationDate: '2099-01-01T00:00:00Z',
        admin,
    }));
    localStorage.setItem('gold_uuid', JSON.stringify('admin-session'));
};

const sectionNamed = name => screen.getByText(name).closest('.Card');

describe('PlayerProfile', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.unstubAllGlobals();
    });

    /**
     * The purge button at the foot of the ranking card. It is the one destructive control on the site and it has no
     * undo, so the cases that matter are the two that stop it firing: it is invisible to a non-admin, and a cancel
     * must not reach the network.
     */
    describe('admin player purge', () => {
        const render = onTab('compte');

        const purged = { discordId: '900000000000000001', deleted: { house_members: 1, house_points: 3, discord_user_info: 1 } };

        it('shows the purge button only to an administrator', async () => {
            render(withHouseAndLeague);
            await screen.findByText('Test Boreale');
            expect(screen.queryByRole('button', { name: 'Purger' })).not.toBeInTheDocument();

            signInAs('999999999999999999');
            const memberView = render(withHouseAndLeague);
            await screen.findByText('Test Boreale');
            expect(screen.queryByRole('button', { name: 'Purger' })).not.toBeInTheDocument();
            memberView.unmount();

            signInAs('999999999999999999', true);
            render(withHouseAndLeague);
            expect(await screen.findByRole('button', { name: 'Purger' })).toBeInTheDocument();
        });

        it('asks for confirmation before purging, naming the player', async () => {
            signInAs('999999999999999999', true);
            render(withHouseAndLeague);
            await userEvent.click(await screen.findByRole('button', { name: 'Purger' }));

            const dialog = screen.getByRole('dialog', { name: 'Purger un joueur' });
            expect(within(dialog).getByText(/Test Boreale/)).toBeInTheDocument();
            expect(within(dialog).getByText(/irréversible/)).toBeInTheDocument();
            // The answer to "does this hurt the opponents?", which is the first thing an admin asks.
            expect(within(dialog).getByText(/gardent les points et la renommée/)).toBeInTheDocument();
        });

        it('cancelling closes the dialog without calling the API', async () => {
            signInAs('999999999999999999', true);
            const fetchStub = render(withHouseAndLeague, { '/api/admin/purge': purged });
            await userEvent.click(await screen.findByRole('button', { name: 'Purger' }));
            await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));

            expect(screen.queryByRole('dialog', { name: 'Purger un joueur' })).not.toBeInTheDocument();
            expect(fetchStub.mock.calls.some(([url]) => String(url).includes('/api/admin/purge'))).toBe(false);
        });

        it('confirming posts the player id with the admin session header', async () => {
            signInAs('999999999999999999', true);
            const fetchStub = render(withHouseAndLeague, { '/api/admin/purge': purged });
            await userEvent.click(await screen.findByRole('button', { name: 'Purger' }));
            await userEvent.click(screen.getByRole('button', { name: 'Confirmer la purge' }));

            await waitFor(() => {
                expect(fetchStub.mock.calls.some(([url]) => String(url).includes('/api/admin/purge'))).toBe(true);
            });
            const call = fetchStub.mock.calls.find(([url]) => String(url).includes('/api/admin/purge'));
            expect(call[1].method).toBe('POST');
            expect(call[1].headers['X-Gold-Id']).toBe('admin-session');
            expect(JSON.parse(call[1].body)).toEqual({ discordId: '900000000000000001' });
        });

        it('reports how many rows went, then leaves for the roster', async () => {
            signInAs('999999999999999999', true);
            render(withHouseAndLeague, { '/api/admin/purge': purged });
            await userEvent.click(await screen.findByRole('button', { name: 'Purger' }));
            await userEvent.click(screen.getByRole('button', { name: 'Confirmer la purge' }));

            // 1 + 3 + 1 — summed on the client, since the server reports the map and no total.
            expect(await screen.findByText(/5 ligne\(s\) supprimée\(s\)/)).toBeInTheDocument();

            await userEvent.click(screen.getByRole('button', { name: 'Retour à la liste' }));
            // The profile route no longer matches, so the page it was showing is gone.
            await waitFor(() => { expect(screen.queryByText('Test Boreale')).not.toBeInTheDocument(); });
        });

        it.each([
            [401, /session a expiré/],
            [403, /accès administrateur a été retiré/],
            [503, /temporairement indisponible/],
            [500, /Impossible de purger/],
        ])('explains a %i without closing the dialog', async (status, message) => {
            signInAs('999999999999999999', true);
            render(withHouseAndLeague, { '/api/admin/purge': { status } });
            await userEvent.click(await screen.findByRole('button', { name: 'Purger' }));
            await userEvent.click(screen.getByRole('button', { name: 'Confirmer la purge' }));

            expect(await screen.findByText(message)).toBeInTheDocument();
            expect(screen.getByRole('dialog', { name: 'Purger un joueur' })).toBeInTheDocument();
        });

        it('refreshes the authenticated profile when the server revokes admin access', async () => {
            signInAs('999999999999999999', true);
            const fetchStub = render(withHouseAndLeague, { '/api/admin/purge': { status: 403 } });
            await userEvent.click(await screen.findByRole('button', { name: 'Purger' }));
            const before = fetchStub.mock.calls.filter(([url]) => String(url).includes('/api/auth/profile')).length;

            await userEvent.click(screen.getByRole('button', { name: 'Confirmer la purge' }));

            await waitFor(() => {
                const after = fetchStub.mock.calls.filter(([url]) => String(url).includes('/api/auth/profile')).length;
                expect(after).toBeGreaterThan(before);
            });
        });

        it('renders the admin control without console errors', async () => {
            signInAs('999999999999999999', true);
            await expectNoConsoleErrors(async () => {
                render(withHouseAndLeague, { '/api/admin/purge': purged });
                await userEvent.click(await screen.findByRole('button', { name: 'Purger' }));
                await screen.findByRole('dialog', { name: 'Purger un joueur' });
            });
        });
    });

    /**
     * Taking a player out of the league. The same write as their own leave, so the cases that matter are who sees it and
     * what reaches the server.
     */
    describe('admin league removal', () => {
        const render = onTab('maison');

        const removeCalls = fetchStub => fetchStub.mock.calls.filter(([url]) => String(url).includes('/api/admin/league/remove'));

        it('shows the removal only to an administrator, and not on their own profile', async () => {
            signInAs('999999999999999999');
            const memberView = render(withHouseAndLeague);
            await screen.findByText('Test Boreale');
            expect(screen.queryByRole('button', { name: 'Retirer de la ligue' })).not.toBeInTheDocument();
            memberView.unmount();

            signInAs(withHouseAndLeague.discordId, true);
            const selfView = render(withHouseAndLeague);
            await screen.findByRole('button', { name: 'Quitter la ligue' });
            expect(screen.queryByRole('button', { name: 'Retirer de la ligue' })).not.toBeInTheDocument();
            selfView.unmount();

            signInAs('999999999999999999', true);
            render(withHouseAndLeague);
            expect(await screen.findByRole('button', { name: 'Retirer de la ligue' })).toBeInTheDocument();
        });

        it('asks first, and a cancel sends nothing', async () => {
            signInAs('999999999999999999', true);
            const fetchStub = render(withHouseAndLeague, { '/api/admin/league/remove': { status: 204 } });
            await userEvent.click(await screen.findByRole('button', { name: 'Retirer de la ligue' }));
            expect(screen.getByText(/ne sera plus tiré au sort/)).toBeInTheDocument();

            await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
            expect(removeCalls(fetchStub)).toHaveLength(0);
        });

        it('confirming posts the player id with the admin header, then reloads the profile', async () => {
            signInAs('999999999999999999', true);
            const fetchStub = render(withHouseAndLeague, { '/api/admin/league/remove': { status: 204 } });
            await userEvent.click(await screen.findByRole('button', { name: 'Retirer de la ligue' }));
            const loadsBefore = fetchStub.mock.calls.filter(([url]) => String(url).includes('/api/player/')).length;
            await userEvent.click(screen.getByRole('button', { name: 'Confirmer le retrait' }));

            await waitFor(() => expect(removeCalls(fetchStub)).toHaveLength(1));
            const [, init] = removeCalls(fetchStub)[0];
            expect(init.headers['X-Gold-Id']).toBe('admin-session');
            expect(JSON.parse(init.body)).toEqual({ discordId: withHouseAndLeague.discordId });
            await waitFor(() => {
                const loads = fetchStub.mock.calls.filter(([url]) => String(url).includes('/api/player/')).length;
                expect(loads).toBeGreaterThan(loadsBefore);
            });
        });

        it.each([
            [404, /pas membre de la ligue/],
            [403, /accès administrateur a été retiré/],
            [500, /Le retrait a échoué/],
        ])('explains a %i', async (status, message) => {
            signInAs('999999999999999999', true);
            render(withHouseAndLeague, { '/api/admin/league/remove': { status } });
            await userEvent.click(await screen.findByRole('button', { name: 'Retirer de la ligue' }));
            await userEvent.click(screen.getByRole('button', { name: 'Confirmer le retrait' }));
            expect(await screen.findByText(message)).toBeInTheDocument();
        });
    });

    /**
     * The house points adjustment in the house block. The POST answer is not read — success reloads the profile — so
     * the stubs carry a status only and no invented body.
     */
    describe('admin house points adjustment', () => {
        const render = onTab('maison');

        const adjustCalls = fetchStub => fetchStub.mock.calls.filter(([url]) => String(url).includes('/api/admin/house/points'));
        const open = async () => {
            await userEvent.click(await screen.findByRole('button', { name: 'Ajuster les points' }));
            return screen.getByRole('dialog', { name: 'Ajuster les points de maison' });
        };
        const fill = async (dialog, { direction = 'Retirer', amount = '3', reason = 'Abandon répété' } = {}) => {
            await userEvent.click(within(dialog).getByRole('radio', { name: direction }));
            await userEvent.type(within(dialog).getByRole('spinbutton', { name: 'Points' }), amount);
            await userEvent.type(within(dialog).getByRole('textbox', { name: /Raison/ }), reason);
        };

        it('shows the control only to an administrator, and only for a player in a house', async () => {
            signInAs('999999999999999999');
            const memberView = render(withHouseAndLeague);
            await screen.findByText('Test Boreale');
            expect(screen.queryByRole('button', { name: 'Ajuster les points' })).not.toBeInTheDocument();
            memberView.unmount();

            signInAs('999999999999999999', true);
            const noHouseView = render(withoutHouse);
            await screen.findByText(withoutHouse.discordName);
            expect(screen.queryByRole('button', { name: 'Ajuster les points' })).not.toBeInTheDocument();
            noHouseView.unmount();

            render(withHouseAndLeague);
            expect(await screen.findByRole('button', { name: 'Ajuster les points' })).toBeInTheDocument();
        });

        it('keeps the confirmation disabled until direction, amount and reason are all set', async () => {
            signInAs('999999999999999999', true);
            render(withHouseAndLeague);
            const dialog = await open();
            const confirm = within(dialog).getByRole('button', { name: "Confirmer l'ajustement" });

            expect(confirm).toBeDisabled();
            await userEvent.type(within(dialog).getByRole('spinbutton', { name: 'Points' }), '5');
            await userEvent.type(within(dialog).getByRole('textbox', { name: /Raison/ }), 'Tournoi');
            expect(confirm).toBeDisabled();  // no direction: a penalty is never a default

            await userEvent.click(within(dialog).getByRole('radio', { name: 'Ajouter' }));
            expect(confirm).toBeEnabled();

            await userEvent.clear(within(dialog).getByRole('spinbutton', { name: 'Points' }));
            await userEvent.type(within(dialog).getByRole('spinbutton', { name: 'Points' }), '101');
            expect(confirm).toBeDisabled();
        });

        it('cancelling sends nothing', async () => {
            signInAs('999999999999999999', true);
            const fetchStub = render(withHouseAndLeague, { '/api/admin/house/points': { status: 200 } });
            const dialog = await open();
            await fill(dialog);
            await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }));

            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
            expect(adjustCalls(fetchStub)).toHaveLength(0);
        });

        it('posts a signed amount and the trimmed reason with the admin header, then reloads the profile', async () => {
            signInAs('999999999999999999', true);
            const fetchStub = render(withHouseAndLeague, { '/api/admin/house/points': { status: 200 } });
            const dialog = await open();
            await fill(dialog, { reason: '  Abandon répété ' });
            expect(within(dialog).getByRole('status')).toHaveTextContent('−3 points');

            const loadsBefore = fetchStub.mock.calls.filter(([url]) => String(url).includes('/api/player/')).length;
            await userEvent.click(within(dialog).getByRole('button', { name: "Confirmer l'ajustement" }));

            await waitFor(() => expect(adjustCalls(fetchStub)).toHaveLength(1));
            const [, init] = adjustCalls(fetchStub)[0];
            expect(init.headers['X-Gold-Id']).toBe('admin-session');
            expect(JSON.parse(init.body)).toEqual({
                discordId: withHouseAndLeague.discordId,
                points: -3,
                reason: 'Abandon répété',
            });
            await waitFor(() => {
                const loads = fetchStub.mock.calls.filter(([url]) => String(url).includes('/api/player/')).length;
                expect(loads).toBeGreaterThan(loadsBefore);
            });
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        });

        it.each([
            [404, /dans aucune maison/],
            [409, /Hors saison/],
            [403, /accès administrateur a été retiré/],
            [500, /L'ajustement a échoué/],
        ])('explains a %i', async (status, message) => {
            signInAs('999999999999999999', true);
            render(withHouseAndLeague, { '/api/admin/house/points': { status } });
            const dialog = await open();
            await fill(dialog);
            await userEvent.click(within(dialog).getByRole('button', { name: "Confirmer l'ajustement" }));
            expect(await within(dialog).findByText(message)).toBeInTheDocument();
        });

        it('shows a bonus already inside the total, without adding it again', async () => {
            const adjusted = {
                ...withHouseAndLeague,
                house: { ...withHouseAndLeague.house, points: { ...withHouseAndLeague.house.points, adjustment: 4 } },
            };
            render(adjusted);
            const bonus = await screen.findByText('Dont bonus');
            expect(bonus.nextSibling).toHaveTextContent('+4');
            expect(screen.getByText('Points').nextSibling).toHaveTextContent(String(withHouseAndLeague.house.points.total));
        });
    });

    describe('admin account unlinking', () => {
        const render = onTab('compte');

        it('shows unlink controls only to an administrator', async () => {
            const regularView = render(withHouseAndLeague);
            await screen.findByText(withHouseAndLeague.tierName);
            expect(screen.queryByRole('button', { name: 'Délier' })).not.toBeInTheDocument();
            regularView.unmount();

            signInAs(withHouseAndLeague.discordId, true);
            const adminView = render(withHouseAndLeague);
            expect(await screen.findByRole('button', { name: 'Délier' })).toBeInTheDocument();
            adminView.unmount();
        });

        it('names the player and exact account in the confirmation and can cancel', async () => {
            signInAs(withHouseAndLeague.discordId, true);
            render(withHouseAndLeague);
            await userEvent.click(await screen.findByRole('button', { name: 'Délier' }));

            const dialog = screen.getByRole('dialog', { name: 'Délier un compte' });
            const account = withHouseAndLeague.accounts[0];
            expect(within(dialog).getByText(withHouseAndLeague.discordName)).toBeInTheDocument();
            expect(within(dialog).getByText(account.server)).toBeInTheDocument();
            expect(within(dialog).getByText(account.name)).toBeInTheDocument();
            expect(within(dialog).getByText(account.id)).toBeInTheDocument();

            await userEvent.click(within(dialog).getByRole('button', { name: 'Annuler' }));
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        });

        it('sends the protected unlink payload and reloads the profile', async () => {
            signInAs(withHouseAndLeague.discordId, true);
            const fetchStub = render(withHouseAndLeague, { '/api/admin/unlink': {} });
            await screen.findByText(withHouseAndLeague.tierName);
            const profileCalls = () => fetchStub.mock.calls.filter(([url]) => String(url).includes('/api/player/')).length;
            const before = profileCalls();

            await userEvent.click(screen.getByRole('button', { name: 'Délier' }));
            await userEvent.click(screen.getByRole('button', { name: 'Confirmer la déliaison' }));
            await waitFor(() => expect(profileCalls()).toBeGreaterThan(before));

            const call = fetchStub.mock.calls.find(([url]) => String(url).includes('/api/admin/unlink'));
            expect(call[1].headers['X-Gold-Id']).toBe('admin-session');
            expect(JSON.parse(call[1].body)).toEqual({
                discordId: withHouseAndLeague.discordId,
                account: withHouseAndLeague.accounts[0].server,
                accountId: withHouseAndLeague.accounts[0].id,
            });
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        });

        it('disables both actions while unlinking', async () => {
            signInAs(withHouseAndLeague.discordId, true);
            const baseFetch = render(withHouseAndLeague);
            let finishUnlink;
            vi.stubGlobal('fetch', vi.fn((url, options) => {
                if (String(url).includes('/api/admin/unlink')) {
                    return new Promise(resolve => { finishUnlink = resolve; });
                }
                return baseFetch(url, options);
            }));

            await userEvent.click(await screen.findByRole('button', { name: 'Délier' }));
            await userEvent.click(screen.getByRole('button', { name: 'Confirmer la déliaison' }));
            expect(screen.getByRole('button', { name: 'Annuler' })).toBeDisabled();
            expect(screen.getByRole('button', { name: 'Déliaison…' })).toBeDisabled();

            finishUnlink({ ok: true, status: 200 });
            await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        });

        it.each([
            [401, /session a expiré/],
            [403, /accès administrateur a été retiré/],
            [404, /déjà délié ou a été remplacé/],
            [503, /temporairement indisponible/],
            [500, /Impossible de délier/],
        ])('shows the dedicated unlink error for HTTP %s', async (status, message) => {
            signInAs(withHouseAndLeague.discordId, true);
            render(withHouseAndLeague, { '/api/admin/unlink': { status } });
            await userEvent.click(await screen.findByRole('button', { name: 'Délier' }));
            await userEvent.click(screen.getByRole('button', { name: 'Confirmer la déliaison' }));
            expect(await screen.findByText(message)).toBeInTheDocument();
        });

        it('refreshes the authenticated profile when the server revokes admin access', async () => {
            signInAs(withHouseAndLeague.discordId, true);
            const fetchStub = render(withHouseAndLeague, { '/api/admin/unlink': { status: 403 } });
            await screen.findByRole('button', { name: 'Délier' });
            const authCalls = () => fetchStub.mock.calls.filter(([url]) => String(url).includes('/api/auth/profile')).length;
            const before = authCalls();

            await userEvent.click(screen.getByRole('button', { name: 'Délier' }));
            await userEvent.click(screen.getByRole('button', { name: 'Confirmer la déliaison' }));
            await waitFor(() => expect(authCalls()).toBeGreaterThan(before));
        });
    });

    describe('rank', () => {
        /** Two tiers either side of the player's own, and nothing else of the ladder. */
        it('shows the player\'s tier with two neighbours either side, and warns about nothing', async () => {
            await expectNoConsoleErrors(async () => {
                render(withHouseAndLeague);
                await screen.findByText(withHouseAndLeague.tierName);
            });

            const current = withHouseAndLeague.tierRank;
            const shown = tiers.filter(t => Math.abs(t.rank - current) <= 2);
            const hidden = tiers.filter(t => Math.abs(t.rank - current) > 2);
            expect(shown.length, 'the fixture player should sit away from both ends').toBe(5);
            expect(hidden.length).toBeGreaterThan(0);

            for (const tier of shown) { expect(screen.getByAltText(tier.name)).toBeInTheDocument(); }
            for (const tier of hidden) { expect(screen.queryByAltText(tier.name)).not.toBeInTheDocument(); }
            expect(screen.getByText('(palier actuel)')).toBeInTheDocument();
        });

        /** At the top of the ladder there is nothing above, so the window is simply shorter. */
        it('shortens the window at the end of the ladder', async () => {
            const top = tiers[tiers.length - 1];
            render({ ...withHouseAndLeague, tierRank: top.rank, tierName: top.name });
            await screen.findByText(top.name);

            expect(screen.getByAltText(top.name)).toBeInTheDocument();
            expect(screen.getByAltText(tiers[tiers.length - 3].name)).toBeInTheDocument();
            expect(screen.queryByAltText(tiers[tiers.length - 4].name)).not.toBeInTheDocument();
        });

        /** The ladder comes from /api/tiers; a ninth tier is reachable without a code change. */
        it('follows the served tiers rather than a hardcoded eight', async () => {
            const mythique = { rank: 9, name: 'Mythique', min: 2400, max: 2600 };
            render({ ...withHouseAndLeague, tierRank: 9, tierName: 'Mythique' }, { '/api/tiers': [...tiers, mythique] });
            await screen.findByText('Mythique');

            expect(screen.getByAltText('Mythique')).toBeInTheDocument();
        });

        it('keeps the tier name and the rating', async () => {
            render(withHouseAndLeague);

            expect(await screen.findByText(withHouseAndLeague.tierName)).toBeInTheDocument();
            expect(screen.getByText(String(Math.round(withHouseAndLeague.rating)))).toBeInTheDocument();
        });

        /**
         * tierRank 0 matches no tier at all, so nothing is picked out and the window anchors at the bottom of the
         * ladder — what an unranked player has ahead of them.
         */
        it('picks nothing out for an unranked player, and shows the foot of the ladder', async () => {
            render(unranked);

            expect(await screen.findByText('[Non classé]')).toBeInTheDocument();
            expect(screen.queryByText('(palier actuel)')).not.toBeInTheDocument();
            expect(screen.getByAltText(tiers[0].name)).toBeInTheDocument();
            expect(screen.queryByAltText(tiers[tiers.length - 1].name)).not.toBeInTheDocument();
        });
    });

    describe('house', () => {
        const render = onTab('maison');

        it('shows the house, the rank in it and the points earned', async () => {
            render(withHouseAndLeague);
            await screen.findByText(withHouseAndLeague.tierName);

            const section = sectionNamed('Maison');
            const house = withHouseAndLeague.house;
            expect(within(section).getByText(house.name)).toBeInTheDocument();
            expect(within(section).getByText(String(house.rank))).toBeInTheDocument();
            expect(within(section).getByText(String(house.points.total))).toBeInTheDocument();
            expect(within(section).getByRole('link')).toHaveAttribute('href', `/house/${house.slug}`);
        });

        it('offers no join button on somebody else\'s profile', async () => {
            render(withoutHouse);
            await screen.findByText(withoutHouse.tierName);

            expect(within(sectionNamed('Maison')).queryByRole('button')).not.toBeInTheDocument();
        });

        /**
         * The card is tinted with the house colour, and the slug modifier is what lets a near-white house switch to
         * dark ink. Lose the modifier and Nexus Alpha's header goes white-on-cyan — unreadable, and silently so.
         */
        it('tints the card with the house colour, keyed by slug', async () => {
            render(withHouseAndLeague);
            await screen.findByText(withHouseAndLeague.tierName);

            const card = sectionNamed('Maison');
            const house = withHouseAndLeague.house;
            expect(card).toHaveClass(`PlayerProfile__HouseCard--${house.slug}`);
            expect(card.style.getPropertyValue('--house-color')).toBe(house.color);
        });

        it('leaves the card untinted when there is no house', async () => {
            render(withoutHouse);
            await screen.findByText(withoutHouse.tierName);

            const card = sectionNamed('Maison');
            expect(card).not.toHaveClass('PlayerProfile__HouseCard');
            expect(card.style.getPropertyValue('--house-color')).toBe('');
        });

        /**
         * The summer intentions. Only during the break — the server answers 403 the rest of the year — and only on
         * one's own profile, since the body carries the Discord id and nothing authenticates it.
         */
        it('offers the three intentions during the break, on one\'s own profile', async () => {
            signInAs(withHouseAndLeague.discordId);
            render(withHouseAndLeague, { period: 'VACATION' });
            await screen.findByText(withHouseAndLeague.tierName);

            const section = sectionNamed('Maison');
            for (const label of ['Rester', 'Changer', 'Quitter']) {
                expect(within(section).getByRole('button', { name: label })).toBeInTheDocument();
            }
        });

        it('offers no intention in season, when the server would refuse anyway', async () => {
            signInAs(withHouseAndLeague.discordId);
            render(withHouseAndLeague, { period: 'SEASON' });
            await screen.findByText(withHouseAndLeague.tierName);

            expect(within(sectionNamed('Maison')).queryByRole('button', { name: 'Rester' })).not.toBeInTheDocument();
        });

        it('offers no intention on somebody else\'s profile', async () => {
            render(withHouseAndLeague, { period: 'VACATION' });
            await screen.findByText(withHouseAndLeague.tierName);

            expect(within(sectionNamed('Maison')).queryByRole('button', { name: 'Rester' })).not.toBeInTheDocument();
        });

        /** `slug` is left out entirely rather than sent empty: the server ignores it here, and an empty one is a 400. */
        it('records an intention and reads the profile again', async () => {
            signInAs(withHouseAndLeague.discordId);
            const fetchStub = render(withHouseAndLeague, { period: 'VACATION', '/api/house/choice': {} });
            await screen.findByText(withHouseAndLeague.tierName);

            const profileCalls = () => fetchStub.mock.calls.filter(([url]) => String(url).includes('/api/player/')).length;
            const before = profileCalls();
            await userEvent.click(screen.getByRole('button', { name: 'Rester' }));

            const posted = await waitFor(() => {
                const call = fetchStub.mock.calls.find(([url]) => String(url).includes('/api/house/choice'));
                expect(call).toBeDefined();
                return call;
            });
            expect(JSON.parse(posted[1].body)).toEqual({ discordId: withHouseAndLeague.discordId, action: 'STAY' });
            await waitFor(() => expect(profileCalls()).toBeGreaterThan(before));
        });

        /**
         * A `CHANGE` carries its destination now — the draw is gone from the server, which answers 400 to a `CHANGE`
         * with no slug. So the button opens the picker instead of posting a request that would be refused.
         */
        it('asks which house before recording a change, and never posts one without', async () => {
            signInAs(withHouseAndLeague.discordId);
            const fetchStub = render(withHouseAndLeague, { period: 'VACATION', '/api/house/choice': {} });
            await screen.findByText(withHouseAndLeague.tierName);

            await userEvent.click(screen.getByRole('button', { name: 'Changer' }));
            expect(fetchStub.mock.calls.some(([url]) => String(url).includes('/api/house/choice'))).toBe(false);

            const destination = houseNamed('NEXUS_ALPHA');
            await userEvent.click(screen.getByRole('button', { name: destination.name }));

            const posted = await waitFor(() => {
                const call = fetchStub.mock.calls.find(([url]) => String(url).includes('/api/house/choice'));
                expect(call).toBeDefined();
                return call;
            });
            expect(JSON.parse(posted[1].body)).toEqual({
                discordId: withHouseAndLeague.discordId,
                action: 'CHANGE',
                slug: 'NEXUS_ALPHA',
            });
        });

        /** Naming one's own house is a 400 on the server, so offering it would be offering that error. */
        it('offers the three other houses, never the one the player is in', async () => {
            signInAs(withHouseAndLeague.discordId);
            render(withHouseAndLeague, { period: 'VACATION' });
            await screen.findByText(withHouseAndLeague.tierName);

            await userEvent.click(screen.getByRole('button', { name: 'Changer' }));

            const section = sectionNamed('Maison');
            const own = withHouseAndLeague.house.slug;
            const others = housesPopulated.houses.filter(house => house.slug !== own);
            expect(others).toHaveLength(3);

            for (const house of others) {
                expect(within(section).getByRole('button', { name: house.name })).toBeInTheDocument();
            }
            expect(within(section).queryByRole('button', { name: houseNamed(own).name })).not.toBeInTheDocument();
        });

        /**
         * `pendingHouse` is what lets the site name a recorded change back rather than only say that one was asked
         * for. It rides on the profile, only during the break and only on a `CHANGE`.
         */
        it('names the house a recorded change points at', async () => {
            signInAs(withHouseAndLeague.discordId);
            const destination = houseNamed('LUNAIRES_AETHER');
            const changing = {
                ...withHouseAndLeague,
                house: {
                    ...withHouseAndLeague.house,
                    pendingAction: 'CHANGE',
                    pendingHouse: { slug: destination.slug, name: destination.name, color: destination.color },
                },
            };
            render(changing, { period: 'VACATION' });
            await screen.findByText(changing.tierName);

            const section = sectionNamed('Maison');
            expect(within(section).getByText(destination.name)).toBeInTheDocument();
            expect(within(section).getByText(/rejoindrez cette maison/)).toBeInTheDocument();
            expect(within(section).getByRole('button', { name: 'Changer' })).toHaveAttribute('aria-pressed', 'true');
        });

        /**
         * ⚠ Rows recorded before the server asked for a destination hold a `CHANGE` with none. Reading that as a
         * house would print an empty crest; it is a change still waiting to be aimed.
         */
        it('asks for a destination when a recorded change has none', async () => {
            signInAs(withHouseAndLeague.discordId);
            const changing = {
                ...withHouseAndLeague,
                house: { ...withHouseAndLeague.house, pendingAction: 'CHANGE', pendingHouse: null },
            };
            render(changing, { period: 'VACATION' });
            await screen.findByText(changing.tierName);

            expect(within(sectionNamed('Maison')).getByText(/Désignez la maison/)).toBeInTheDocument();
        });

        it('marks the intention already recorded', async () => {
            signInAs(withHouseAndLeague.discordId);
            const chosen = { ...withHouseAndLeague, house: { ...withHouseAndLeague.house, pendingAction: 'LEAVE' } };
            render(chosen, { period: 'VACATION' });
            await screen.findByText(chosen.tierName);

            expect(screen.getByRole('button', { name: 'Quitter' })).toHaveAttribute('aria-pressed', 'true');
            expect(screen.getByRole('button', { name: 'Rester' })).toHaveAttribute('aria-pressed', 'false');
        });

        /**
         * Null means "has not chosen", not "chose to stay". The two land in the same place on 1 September, but
         * pre-selecting Rester would claim a choice nobody made.
         */
        it('marks nothing when no intention has been recorded', async () => {
            signInAs(withHouseAndLeague.discordId);
            expect(withHouseAndLeague.house.pendingAction).toBeNull();
            render(withHouseAndLeague, { period: 'VACATION' });
            await screen.findByText(withHouseAndLeague.tierName);

            for (const label of ['Rester', 'Changer', 'Quitter']) {
                expect(screen.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'false');
            }
        });

        /** The full drawing here: there is room, and no row to repeat it down. */
        it('uses the full crest, not the simplified one', async () => {
            render(withHouseAndLeague);
            await screen.findByText(withHouseAndLeague.tierName);

            const house = withHouseAndLeague.house;
            expect(within(sectionNamed('Maison')).getByAltText(house.name))
                .toHaveAttribute('src', `/crests/${house.slug}.svg`);
        });

        /**
         * Joining is refused outside the season — the server answers 403 — so the button is replaced by the date it
         * reopens rather than left to fail.
         */
        it('says when joining reopens instead of offering a button that would 403', async () => {
            signInAs(withoutHouse.discordId);
            render(withoutHouse);
            await screen.findByText(withoutHouse.tierName);

            const section = sectionNamed('Maison');
            expect(within(section).getByText(/à partir du 1/)).toBeInTheDocument();
            expect(within(section).queryByRole('button')).not.toBeInTheDocument();
        });

        /**
         * The server no longer draws a house: `join` takes a slug, so something on this side has to name one. The
         * questionnaire is what leads there — the whole of it, ten questions, before any house is on offer — and what
         * it produces is a bilan: an affinity for each of the four, each with its own way in.
         */
        it('puts the questionnaire in the way, then shows an affinity and a button for each house', async () => {
            signInAs(withoutHouse.discordId);
            render(withoutHouse, { period: 'SEASON' });
            await screen.findByText(withoutHouse.tierName);

            expect(screen.getByText(`Question 1 sur ${QUIZ_LENGTH}`)).toBeInTheDocument();
            for (const house of housesPopulated.houses) {
                expect(screen.queryByRole('button', { name: `Rejoindre ${house.name}` })).not.toBeInTheDocument();
            }

            await answerEverythingFor('SABRE_SILENCIEUX');

            // Every house is named with the lore the server serves, not with a copy of it kept in the site.
            const section = sectionNamed('Maison');
            for (const house of housesPopulated.houses) {
                expect(within(section).getByText(house.name)).toBeInTheDocument();
                expect(within(section).getByText(house.tagline)).toBeInTheDocument();
                expect(within(section).getByRole('button', { name: `Rejoindre ${house.name}` })).toBeInTheDocument();
                expect(section.querySelector(`img[src="/crests/${house.slug}.svg"]`)).toBeInTheDocument();
            }

            // Ten answers for one house is a hundred per cent of them, and nothing at all for the other three.
            const found = houseNamed('SABRE_SILENCIEUX');
            expect(within(section).getByText(/^100 % d'affinité/)).toBeInTheDocument();
            expect(within(section).getAllByText(/^0 % d'affinité/)).toHaveLength(3);

            // The house the answers point to is marked, in the order the bilan is read: strongest first.
            expect(within(section).getByText('la plus forte').closest('li'))
                .toHaveTextContent(found.name);
            expect([...section.querySelectorAll('.PlayerProfile__AffinityName')][0]).toHaveTextContent(found.name);
        });

        /**
         * ⚠ The bilan guides, it does not decide: the button under any crest joins that house, including one the
         * answers did not point to. A quiz that only offered its own verdict would be a gate with extra steps.
         */
        it('joins whichever house is clicked, not the one the answers point to', async () => {
            signInAs(withoutHouse.discordId);
            const fetchStub = render(withoutHouse, { period: 'SEASON' });
            await screen.findByText(withoutHouse.tierName);

            const profileCalls = () => fetchStub.mock.calls.filter(([url]) => String(url).includes('/api/player/')).length;
            const before = profileCalls();

            await answerEverythingFor('SABRE_SILENCIEUX');
            expect(fetchStub.mock.calls.some(([url]) => String(url).includes('/api/house/join'))).toBe(false);

            const other = houseNamed('LUNAIRES_AETHER');
            await userEvent.click(screen.getByRole('button', { name: `Rejoindre ${other.name}` }));

            const posted = await waitFor(() => {
                const call = fetchStub.mock.calls.find(([url]) => String(url).includes('/api/house/join'));
                expect(call).toBeDefined();
                return call;
            });
            expect(posted[1].method).toBe('POST');
            expect(JSON.parse(posted[1].body)).toEqual({ discordId: withoutHouse.discordId, slug: other.slug });

            // The profile is what says whether the player is in a house, so nothing else would show the result.
            await waitFor(() => expect(profileCalls()).toBeGreaterThan(before));
        });

        /** Ten questions with no way back would let one misclick decide a season. */
        it('takes back an answer', async () => {
            signInAs(withoutHouse.discordId);
            render(withoutHouse, { period: 'SEASON' });
            await screen.findByText(withoutHouse.tierName);

            const first = currentQuestion();
            await userEvent.click(screen.getByRole('button', { name: first.answers[0].label }));
            expect(screen.getByText(`Question 2 sur ${QUIZ_LENGTH}`)).toBeInTheDocument();

            await userEvent.click(screen.getByRole('button', { name: /question précédente/ }));
            expect(screen.getByText(`Question 1 sur ${QUIZ_LENGTH}`)).toBeInTheDocument();

            // The same question, not a fresh draw: going back has to land where the player was, answers and all.
            expect(currentQuestion().id).toBe(first.id);
            expect(screen.getByRole('button', { name: first.answers[0].label })).toBeInTheDocument();

            // Nothing to go back to on the first question, so nothing offers it.
            expect(screen.queryByRole('button', { name: /question précédente/ })).not.toBeInTheDocument();
        });

        /** A questionnaire whose scoring is readable on screen is a menu with extra steps. */
        it('never says which house an answer leads to', async () => {
            signInAs(withoutHouse.discordId);
            render(withoutHouse, { period: 'SEASON' });
            await screen.findByText(withoutHouse.tierName);

            for (let asked = 0; asked < QUIZ_LENGTH; asked++) {
                const question = currentQuestion();
                for (const house of housesPopulated.houses) {
                    expect(screen.queryByText(house.name), `${question.id} names ${house.slug}`).not.toBeInTheDocument();
                }
                await userEvent.click(screen.getByRole('button', { name: question.answers[0].label }));
            }
        });

        /** Joining is refused during the break, so the questionnaire is not offered then either. */
        it('does not open the questionnaire during the break', async () => {
            signInAs(withoutHouse.discordId);
            render(withoutHouse, { period: 'VACATION' });
            await screen.findByText(withoutHouse.tierName);

            expect(screen.queryByText(`Question 1 sur ${QUIZ_LENGTH}`)).not.toBeInTheDocument();
        });

        it('warns about nothing while the questionnaire runs', async () => {
            signInAs(withoutHouse.discordId);
            await expectNoConsoleErrors(async () => {
                render(withoutHouse, { period: 'SEASON' });
                await screen.findByText(withoutHouse.tierName);
                await answerEverythingFor('HORDE_DU_FROID');
            });
        });
    });

    describe('league', () => {
        const render = onTab('maison');

        it('shows the rank and the renown earned', async () => {
            render(withHouseAndLeague);
            await screen.findByText(withHouseAndLeague.tierName);

            const section = sectionNamed('Ligue');
            const league = withHouseAndLeague.league;
            expect(within(section).getByText(String(league.renown.total))).toBeInTheDocument();
            expect(within(section).getByText(new RegExp(`${league.played} joué`))).toBeInTheDocument();
        });

        /** The server refuses with a 404 that says nothing; the site knows this condition already, so it says it. */
        it('says a house is required when the player has none', async () => {
            signInAs(withoutHouse.discordId);
            render(withoutHouse);
            await screen.findByText(withoutHouse.tierName);

            const section = sectionNamed('Ligue');
            expect(within(section).getByText(/appartenir à une maison/)).toBeInTheDocument();
            expect(within(section).queryByRole('button')).not.toBeInTheDocument();
        });

        it('offers the join button to a housed player, in season', async () => {
            signInAs(withHouseOnly.discordId);
            const fetchStub = render(withHouseOnly, { period: 'SEASON' });
            await screen.findByText(withHouseOnly.tierName);

            await userEvent.click(screen.getByRole('button', { name: 'Rejoindre la ligue' }));

            await waitFor(() => {
                const posted = fetchStub.mock.calls.find(([url]) => String(url).includes('/api/league/join'));
                expect(posted).toBeDefined();
                expect(JSON.parse(posted[1].body)).toEqual({ discordId: withHouseOnly.discordId });
            });
        });

        it('offers no join button on somebody else\'s profile', async () => {
            render(withHouseOnly);
            await screen.findByText(withHouseOnly.tierName);

            expect(within(sectionNamed('Ligue')).queryByRole('button')).not.toBeInTheDocument();
        });

        /**
         * Leaving is possible **in season**, unlike a house — there is nothing to protect against out of season, and
         * refusing would leave someone who wants out waiting until September. So no period condition here.
         */
        it('offers the way out to an active member, in season and out of it', async () => {
            signInAs(withHouseAndLeague.discordId);

            for (const period of ['SEASON', 'VACATION']) {
                const view = render(withHouseAndLeague, { period });
                await screen.findByText(withHouseAndLeague.tierName);

                expect(
                    within(sectionNamed('Ligue')).getByRole('button', { name: 'Quitter la ligue' }),
                    `should be offered during ${period}`,
                ).toBeInTheDocument();

                view.unmount();
            }
        });

        it('asks before leaving, and names what does not come back', async () => {
            signInAs(withHouseAndLeague.discordId);
            const fetchStub = render(withHouseAndLeague, { '/api/league/leave': {} });
            await screen.findByText(withHouseAndLeague.tierName);

            await userEvent.click(screen.getByRole('button', { name: 'Quitter la ligue' }));

            // A drawn match stays to be played, and counts as unplayed if it is not — the one thing leaving costs.
            expect(screen.getByText(/match déjà tiré reste à jouer/)).toBeInTheDocument();
            expect(fetchStub.mock.calls.some(([url]) => String(url).includes('/api/league/leave'))).toBe(false);

            await userEvent.click(screen.getByRole('button', { name: 'Confirmer' }));

            const posted = await waitFor(() => {
                const call = fetchStub.mock.calls.find(([url]) => String(url).includes('/api/league/leave'));
                expect(call).toBeDefined();
                return call;
            });
            expect(JSON.parse(posted[1].body)).toEqual({ discordId: withHouseAndLeague.discordId });
        });

        it('backs out of the confirmation', async () => {
            signInAs(withHouseAndLeague.discordId);
            const fetchStub = render(withHouseAndLeague);
            await screen.findByText(withHouseAndLeague.tierName);

            await userEvent.click(screen.getByRole('button', { name: 'Quitter la ligue' }));
            await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));

            expect(screen.getByRole('button', { name: 'Quitter la ligue' })).toBeInTheDocument();
            expect(fetchStub.mock.calls.some(([url]) => String(url).includes('/api/league/leave'))).toBe(false);
        });

        it('offers no way out on somebody else\'s profile', async () => {
            render(withHouseAndLeague);
            await screen.findByText(withHouseAndLeague.tierName);

            expect(screen.queryByRole('button', { name: 'Quitter la ligue' })).not.toBeInTheDocument();
        });

        /** Already inactive: there is nothing left to leave, and the server would answer on a row already at 0. */
        it('offers no way out to a member who has already left', async () => {
            signInAs(withHouseAndLeague.discordId);
            const inactive = { ...withHouseAndLeague, league: { ...withHouseAndLeague.league, active: false } };
            render(inactive);
            await screen.findByText(inactive.tierName);

            expect(screen.queryByRole('button', { name: 'Quitter la ligue' })).not.toBeInTheDocument();
        });

        it('marks a member who is no longer drawn', async () => {
            const inactive = { ...withHouseAndLeague, league: { ...withHouseAndLeague.league, active: false } };
            render(inactive);
            await screen.findByText(inactive.tierName);

            expect(within(sectionNamed('Ligue')).getByText(/plus tiré au sort/)).toBeInTheDocument();
        });

        /**
         * The way back in. A member who left keeps their `league` block with `active: false`, which used to send them
         * down the branch that shows figures and nothing else — no button, and no way back from the site at all. The
         * server takes them back: only an *active* membership is a 409.
         */
        it('offers the way back to a member who has left, in season', async () => {
            signInAs(withHouseAndLeague.discordId);
            const inactive = { ...withHouseAndLeague, league: { ...withHouseAndLeague.league, active: false } };
            const fetchStub = render(inactive, { period: 'SEASON' });
            await screen.findByText(inactive.tierName);

            await userEvent.click(
                within(sectionNamed('Ligue')).getByRole('button', { name: 'Rejoindre la ligue' }),
            );

            await waitFor(() => {
                const posted = fetchStub.mock.calls.find(([url]) => String(url).includes('/api/league/join'));
                expect(posted).toBeDefined();
                expect(JSON.parse(posted[1].body)).toEqual({ discordId: inactive.discordId });
            });
        });

        /** The server answers 403 out of season, so the button is not offered — same rule as a first join. */
        it('offers no way back out of season', async () => {
            signInAs(withHouseAndLeague.discordId);
            const inactive = { ...withHouseAndLeague, league: { ...withHouseAndLeague.league, active: false } };
            render(inactive, { period: 'VACATION' });
            await screen.findByText(inactive.tierName);

            expect(
                within(sectionNamed('Ligue')).queryByRole('button', { name: 'Rejoindre la ligue' }),
            ).not.toBeInTheDocument();
        });

        it('offers no way back on somebody else\'s profile', async () => {
            const inactive = { ...withHouseAndLeague, league: { ...withHouseAndLeague.league, active: false } };
            render(inactive, { period: 'SEASON' });
            await screen.findByText(inactive.tierName);

            expect(
                within(sectionNamed('Ligue')).queryByRole('button', { name: 'Rejoindre la ligue' }),
            ).not.toBeInTheDocument();
        });
    });

    /**
     * The header is the same on every tab; the tabs each own their sections, and only the active one is rendered.
     */
    describe('header and tabs', () => {
        const tabs = () => screen.getByRole('navigation', { name: 'Profil' });

        it('opens on the games, with the identity above the tabs, and warns about nothing', async () => {
            await expectNoConsoleErrors(async () => {
                render(withHouseAndLeague);
                await screen.findByText(withHouseAndLeague.tierName);
            });

            expect(screen.getByRole('heading', { name: withHouseAndLeague.discordName })).toBeInTheDocument();
            expect(within(tabs()).getAllByRole('link').map(link => link.textContent))
                .toEqual(['Parties', 'Maison & Ligue', 'Compte']);
            expect(within(tabs()).getByRole('link', { name: 'Parties' })).toHaveAttribute('aria-current', 'page');

            expect(screen.getByRole('heading', { name: 'Parties récentes' })).toBeInTheDocument();
            expect(screen.queryByRole('heading', { name: 'Comptes' })).not.toBeInTheDocument();
            expect(screen.queryByRole('heading', { name: 'Ligue' })).not.toBeInTheDocument();
        });

        it.each([
            ['maison', ['Maison', 'Ligue'], ['Parties récentes', 'Comptes']],
            ['compte', ['Comptes', 'Validation FGC'], ['Parties récentes', 'Ligue']],
        ])('renders the %s tab alone, and warns about nothing', async (tab, shown, absent) => {
            await expectNoConsoleErrors(async () => {
                renderProfile(withHouseAndLeague, { tab });
                await screen.findByText(withHouseAndLeague.tierName);
            });

            for (const name of shown) { expect(screen.getByRole('heading', { name })).toBeInTheDocument(); }
            for (const name of absent) { expect(screen.queryByRole('heading', { name })).not.toBeInTheDocument(); }
        });

        it('sends an unknown tab back to the profile itself', async () => {
            renderProfile(withHouseAndLeague, { tab: 'nimporte' });

            expect(await screen.findByRole('heading', { name: 'Parties récentes' })).toBeInTheDocument();
            expect(within(tabs()).getByRole('link', { name: 'Parties' })).toHaveAttribute('aria-current', 'page');
        });

        it('switches tab from the strip, and from the two chips of the header', async () => {
            render(withHouseAndLeague);
            await screen.findByText(withHouseAndLeague.tierName);

            await userEvent.click(within(tabs()).getByRole('link', { name: 'Compte' }));
            expect(await screen.findByRole('heading', { name: 'Comptes' })).toBeInTheDocument();

            await userEvent.click(screen.getByRole('link', { name: new RegExp(withHouseAndLeague.house.name) }));
            expect(await screen.findByRole('heading', { name: 'Ligue' })).toBeInTheDocument();
            expect(within(tabs()).getByRole('link', { name: 'Maison & Ligue' })).toHaveAttribute('aria-current', 'page');

            await userEvent.click(screen.getByRole('link', { name: /validé FGC/i }));
            expect(await screen.findByRole('heading', { name: 'Validation FGC' })).toBeInTheDocument();
        });

        it('says whether the player is FGC-valid in the header, by the thresholds of src/fgc.js', async () => {
            const view = render({ ...withHouseAndLeague, totalRankedGames: 4, goldRankedGames: 2 });
            expect(await screen.findByRole('link', { name: /^Validé FGC$/ })).toBeInTheDocument();
            view.unmount();

            render({ ...withHouseAndLeague, totalRankedGames: 4, goldRankedGames: 1 });
            expect(await screen.findByRole('link', { name: /Non validé FGC/ })).toBeInTheDocument();
        });

        it('shows how far the next tier is, and no bar for an unranked player', async () => {
            const view = render(withHouseAndLeague);
            await screen.findByText(withHouseAndLeague.tierName);

            const index = tiers.findIndex(tier => tier.rank === withHouseAndLeague.tierRank);
            const next = tiers[index + 1];
            const rating = Math.round(withHouseAndLeague.rating);
            expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(rating));
            expect(screen.getByText(`${next.min - rating} pts avant ${next.name}`)).toBeInTheDocument();
            view.unmount();

            render(unranked);
            await screen.findByText('[Non classé]');
            expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        });
    });

    describe('account tab', () => {
        const render = onTab('compte');

        /**
         * The threshold is only worth printing while it is a target. Once met, "5/4" reads like a cap that has been
         * exceeded rather than a condition that is satisfied.
         */
        it('drops the threshold from an FGC counter that has been met', async () => {
            render({ ...withHouseAndLeague, totalRankedGames: 2, goldRankedGames: 5 });
            await screen.findByText(withHouseAndLeague.tierName);

            expect(screen.getByText('2/4')).toBeInTheDocument();
            expect(screen.getByText('5')).toBeInTheDocument();
            expect(screen.queryByText('5/2')).not.toBeInTheDocument();
        });

        /** On the page, in a disclosure: it used to be a modal behind an icon no keyboard could reach. */
        it('keeps the game-validity rules in a disclosure under the counters', async () => {
            render(withHouseAndLeague);
            await screen.findByText(withHouseAndLeague.tierName);

            const summary = screen.getByText('Quelles parties comptent ?');
            const details = summary.closest('details');
            expect(details).not.toHaveAttribute('open');
            await userEvent.click(summary);
            expect(details).toHaveAttribute('open');
            expect(within(details).getByText('Komi compris entre 6 et 9')).toBeInTheDocument();
        });

        it('links to the account linking page on one\'s own profile only', async () => {
            const view = render(withHouseAndLeague);
            await screen.findByText(withHouseAndLeague.tierName);
            expect(screen.queryByRole('link', { name: 'Lier un compte' })).not.toBeInTheDocument();
            view.unmount();

            signInAs(withHouseAndLeague.discordId);
            render(withHouseAndLeague);
            expect(await screen.findByRole('link', { name: 'Lier un compte' })).toHaveAttribute('href', '/link');
        });

        it('keeps the administration card from anyone but an administrator', async () => {
            signInAs(withHouseAndLeague.discordId);
            render(withHouseAndLeague);
            await screen.findByText(withHouseAndLeague.tierName);

            expect(screen.queryByRole('heading', { name: 'Administration' })).not.toBeInTheDocument();
        });
    });

    /**
     * The season's matches, under the league figures. Captured matches all have a winner, so the no-winner states are
     * derived from them here — the shape is the server's, only `won`/`result`/`award` are set by hand.
     */
    describe('league matches', () => {
        const render = onTab('maison');
        const matches = withHouseAndLeague.league.matches;
        const list = () => screen.getByRole('list', { name: 'Matchs de la saison' });

        it('lists the matches latest session first, with the outcome from the player\'s side', async () => {
            render(withHouseAndLeague);
            await screen.findByText(withHouseAndLeague.tierName);

            const items = within(list()).getAllByRole('listitem');
            expect(items).toHaveLength(matches.length);
            const sessions = items.map(item => within(item).getAllByRole('link')[0].textContent);
            expect(sessions).toEqual([...matches].sort((a, b) => b.session - a.session).map(m => `S${m.session}`));

            for (const match of matches) {
                const item = items.find(i => within(i).getAllByRole('link')[0].textContent === `S${match.session}`);
                expect(within(item).getByText(match.won ? 'Victoire' : 'Défaite')).toBeInTheDocument();
                expect(within(item).getByRole('link', { name: match.opponent.discordName }))
                    .toHaveAttribute('href', `/player/${match.opponent.discordId}`);
            }
        });

        it('never reads a match with no winner as a defeat', async () => {
            const [first, second, third, fourth] = matches;
            const league = {
                ...withHouseAndLeague.league,
                matches: [
                    { ...first, won: undefined, result: undefined },
                    { ...second, won: undefined, result: 'unplayed' },
                    { ...third, won: undefined, result: 'jigo' },
                    { ...fourth, won: true, result: 'adjudicated', award: 'WINNER' },
                ],
            };
            render({ ...withHouseAndLeague, league });
            await screen.findByText(withHouseAndLeague.tierName);

            expect(within(list()).queryByText('Défaite')).not.toBeInTheDocument();
            expect(within(list()).getByText('À jouer')).toBeInTheDocument();
            expect(within(list()).getByText('Non jouée')).toBeInTheDocument();
            expect(within(list()).getByText('Sans vainqueur')).toBeInTheDocument();
            // Named for the ruling, coloured by its effect: the server sets `won` from it.
            expect(within(list()).getByText('Vainqueur')).toHaveClass('PlayerProfile__MatchOutcome--won');
        });

        it('prints the lost count beside the others', async () => {
            render(withHouseAndLeague);
            await screen.findByText(withHouseAndLeague.tierName);

            const { lost } = withHouseAndLeague.league;
            expect(screen.getByText(new RegExp(`${lost} perdus?`))).toBeInTheDocument();
        });
    });

    /**
     * The recent games, GOLD or not. Every flag is the server's: the list prints them, it decides none of them. The
     * fixture's six games are one case each, in date order — see `doc/seed-profile-games-dev.sql`.
     */
    describe('recent games', () => {
        const rowOf = element => element.closest('[role="row"]');
        /** The three games against the member Test Vega, most recent first: OGS 19x19, OGS 13x13, FOX. */
        const vegaRows = () => screen.getAllByText('Test Vega').map(rowOf);

        it('lists GOLD and non-GOLD games alike, and warns about nothing', async () => {
            await expectNoConsoleErrors(async () => {
                render(withAllGames);
                await screen.findByText('InventedOutsider');
            });

            expect(screen.getAllByText('Test Vega')).toHaveLength(3);
            expect(screen.getByText('InventedOutsider')).toBeInTheDocument();
            expect(screen.getByText('fake_kgs9')).toBeInTheDocument();
            // Six games, under the ten the tab shows before asking: all of them at once, and no button.
            expect(screen.getByText('MadeUpRival')).toBeInTheDocument();
            expect(screen.queryByRole('button', { name: /Afficher les/ })).not.toBeInTheDocument();
        });

        it('shows an outsider by their server name and rank, with no shield', async () => {
            render(withAllGames);
            const row = rowOf(await screen.findByText('InventedOutsider'));

            expect(within(row).getByText('3k')).toBeInTheDocument();
            const community = within(row).getByText('hors communauté');
            expect(community.tagName).toBe('EM');
            expect(community.parentElement).toHaveTextContent('OGS · hors communauté');
            expect(within(row).queryByRole('img')).not.toBeInTheDocument();
            expect(row.querySelector('.Avatar__Silhouette')).not.toBeNull();
        });

        /**
         * The game page only shows games between two rated members on OGS or KGS. Any other OGS game opens on OGS, in a
         * new tab, from the `link` the server builds; KGS and FOX have no page to open.
         */
        it('sends an OGS game the game page cannot show to OGS, and leaves KGS and FOX without a link', async () => {
            render(withAllGames);
            const outsider = rowOf(await screen.findByText('InventedOutsider'));
            const [ogs, , fox] = vegaRows();

            const external = within(outsider).getByRole('link', { name: 'Voir la partie sur OGS' });
            expect(external).toHaveAttribute('href', withAllGames.recentGames.find(game => game.goldId === 'TEST_PG_2').link);
            expect(external).toHaveAttribute('target', '_blank');
            expect(external).toHaveAttribute('rel', 'noopener noreferrer');

            // A GOLD OGS game has a link too, but the site's own replay page wins.
            expect(within(ogs).getAllByRole('link')).toHaveLength(1);
            expect(within(ogs).getByRole('link')).toHaveAttribute('href', '/game/TEST_PG_1');

            expect(within(rowOf(screen.getByText('fake_kgs9'))).queryByRole('link')).not.toBeInTheDocument();
            expect(within(fox).queryByRole('link')).not.toBeInTheDocument();
        });

        it('shows a member with their shield, and links the games the game page can show', async () => {
            render(withAllGames);
            await screen.findByText('InventedOutsider');
            const [ogs, small, fox] = vegaRows();

            expect(within(ogs).getByRole('img', { name: 'Elite' })).toBeInTheDocument();
            expect(within(ogs).getByRole('link', { name: 'Voir la partie' })).toHaveAttribute('href', '/game/TEST_PG_1');
            expect(within(small).getByRole('link', { name: 'Voir la partie' })).toHaveAttribute('href', '/game/TEST_PG_4');
            // GOLD, but FOX: api_games has no FOX, so the game page would answer 404.
            expect(within(fox).queryByRole('link')).not.toBeInTheDocument();
        });

        it('tags exactly the games that count for the FGC, and no game as GOLD', async () => {
            render(withAllGames);
            const outsider = rowOf(await screen.findByText('InventedOutsider'));
            const [ogs, small, fox] = vegaRows();
            const tags = row => within(row).queryAllByText(/^(GOLD|FGC)$/).map(tag => tag.textContent);

            expect(tags(ogs)).toEqual(['FGC']);
            expect(tags(small)).toEqual([]);
            // FOX never counts for the FGC, GOLD or not: the rule is OGS or KGS.
            expect(tags(fox)).toEqual([]);
            expect(tags(outsider)).toEqual(['FGC']);
            expect(tags(rowOf(screen.getByText('fake_kgs9')))).toEqual([]);
            expect(tags(rowOf(screen.getByText('MadeUpRival')))).toEqual([]);
        });

        it('prints the house points as stored, and a dash for a game never scored', async () => {
            render(withAllGames);
            const outsider = rowOf(await screen.findByText('InventedOutsider'));
            const [ogs, small, fox] = vegaRows();

            expect(within(ogs).getByText('+11')).toBeInTheDocument();
            // 13x13: the columns add up to 7, the server halves and rounds up. The page prints 4, never 7.
            expect(within(small).getByText('+4')).toBeInTheDocument();
            expect(within(outsider).getByText('+4')).toBeInTheDocument();
            expect(within(fox).getByText('—')).toBeInTheDocument();
        });

        it('prints a negative total with a minus sign', async () => {
            const games = withAllGames.recentGames.map((game, index) => index === 0 ? { ...game, housePoints: -3 } : game);
            render({ ...withAllGames, recentGames: games });
            await screen.findByText('InventedOutsider');

            expect(within(vegaRows()[0]).getByText('−3')).toBeInTheDocument();
        });

        it('shows ten games and offers the rest', async () => {
            const games = Array.from({ length: 25 }, (_, index) => ({
                ...withAllGames.recentGames[1],
                goldId: `TEST_PG_MANY_${index}`,
            }));
            render({ ...withAllGames, recentGames: games });
            await screen.findAllByText('InventedOutsider');

            expect(screen.getAllByText('InventedOutsider')).toHaveLength(GAMES_SHOWN);
            await userEvent.click(screen.getByRole('button', { name: 'Afficher les 25 parties' }));
            expect(screen.getAllByText('InventedOutsider')).toHaveLength(25);
            expect(screen.getByRole('button', { name: 'Afficher moins' })).toBeInTheDocument();
        });

        it('keeps the legend in a dialog opened from the header', async () => {
            render(withAllGames);
            await screen.findByText('InventedOutsider');

            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
            await userEvent.click(screen.getByRole('button', { name: 'Légende des parties' }));
            const legend = screen.getByRole('dialog', { name: 'Légende des parties' });
            expect(within(legend).getByText(/partie qui compte pour la validation FGC/)).toBeInTheDocument();

            await userEvent.click(within(legend).getByRole('button', { name: 'Fermer' }));
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        });

        it("shows the house a member opponent is in, and none for an outsider", async () => {
            render(withAllGames);
            const outsider = rowOf(await screen.findByText('InventedOutsider'));

            for (const row of vegaRows()) {
                const crest = within(row).getByRole('img', { name: 'Nexus Alpha' });
                expect(crest).toHaveAttribute('src', '/crests/NEXUS_ALPHA_SMALL.svg');
            }
            expect(outsider.querySelector('.PlayerProfile__GameHouse img')).toBeNull();
        });

        it('leaves the house cell empty for a member in no house', async () => {
            const games = withAllGames.recentGames.map(game =>
                ({ ...game, opponent: { ...game.opponent, crest: undefined } }));
            render({ ...withAllGames, recentGames: games });
            await screen.findByText('InventedOutsider');

            expect(screen.queryByRole('img', { name: 'Nexus Alpha' })).not.toBeInTheDocument();
            expect(within(vegaRows()[0]).getByRole('img', { name: 'Elite' })).toBeInTheDocument();
        });

        it('says so when there is no game', async () => {
            render({ ...withAllGames, recentGames: [] });

            expect(await screen.findByText('Aucune partie récente')).toBeInTheDocument();
        });
    });
});
