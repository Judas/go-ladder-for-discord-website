import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import AuthProvider from './AuthProvider.jsx';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import App from './App.jsx';

/**
 * A smoke test, not a feature test: it renders the whole app through the router and asserts the chrome is there.
 *
 * Its job is to catch a dependency bump that breaks rendering — React, react-router and react-icons all sit on this
 * path — which a build alone does not, since the build never executes a component.
 */
describe('App', () => {
    beforeEach(() => {
        // Every page fetches on mount. Reject, so the pages land in their 'error' branch rather than hanging.
        vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('no backend in tests'))));
        localStorage.clear();
    });

    const renderAt = path => render(<MemoryRouter initialEntries={[path]}><AuthProvider><App /></AuthProvider></MemoryRouter>);
    const topBar = () => screen.getByRole('navigation', { name: 'Navigation principale' });
    const bottomBar = () => screen.getByRole('navigation', { name: 'Navigation' });
    /*
     * The provider asks the server again at boot and adopts its answer, so a stored profile alone does not survive
     * the first render here, where every fetch is rejected: the profile request has to answer too.
     */
    const signInAs = admin => {
        const profile = {
            discordId: '900000000000000001', name: 'Moi', avatar: '', expirationDate: '2099-01-01T00:00:00Z', admin,
        };
        localStorage.setItem('user_profile', JSON.stringify(profile));
        localStorage.setItem('gold_uuid', JSON.stringify('test-session'));
        vi.stubGlobal('fetch', vi.fn(url => String(url).startsWith('/api/auth/profile')
            ? Promise.resolve(new Response(JSON.stringify(profile), { status: 200 }))
            : Promise.reject(new Error('no backend in tests'))));
    };

    it('renders both navigations on the home route, without the credits footer, which is the games page', () => {
        renderAt('/');

        // Both are in the DOM; CSS shows the top one from 1024px and the bottom one below it.
        const top = within(topBar()).getAllByRole('link').map(link => link.textContent);
        expect(top).toEqual(['Parties', 'Joueurs', 'Maisons', 'Ligue', 'Lore', 'À propos']);
        const bottom = within(bottomBar()).getAllByRole('link').map(link => link.textContent);
        expect(bottom).toEqual(['Parties', 'Joueurs', 'Maisons', 'Ligue']);
        expect(within(bottomBar()).getByRole('button', { name: 'Plus' })).toHaveAttribute('aria-expanded', 'false');

        expect(screen.getByRole('heading', { name: 'Parties' })).toBeInTheDocument();
        expect(screen.getByRole('region', { name: 'Parties live' })).toBeInTheDocument();
        expect(screen.getByRole('region', { name: 'Parties récentes' })).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Judas' })).not.toBeInTheDocument();
    });

    it('marks the section a page belongs to as current, not only its own path', () => {
        renderAt('/player/900000000000000001');

        expect(within(topBar()).getByRole('link', { name: 'Joueurs' })).toHaveAttribute('aria-current', 'page');
        expect(within(bottomBar()).getByRole('link', { name: 'Joueurs' })).toHaveAttribute('aria-current', 'page');
        expect(within(bottomBar()).getByRole('link', { name: 'Parties' })).not.toHaveAttribute('aria-current');
    });

    it('follows a link of the top bar', async () => {
        const user = userEvent.setup();
        renderAt('/');

        await user.click(within(topBar()).getByRole('link', { name: 'Joueurs' }));
        expect(await screen.findByRole('heading', { name: 'Liste des joueurs' })).toBeInTheDocument();
    });

    it('opens the Plus sheet on the lore and the about page, and closes it when a link is followed', async () => {
        const user = userEvent.setup();
        renderAt('/');

        // Closed, its links are not there to follow.
        expect(within(bottomBar()).queryByRole('link', { name: 'Lore' })).not.toBeInTheDocument();

        const more = within(bottomBar()).getByRole('button', { name: 'Plus' });
        await user.click(more);
        expect(more).toHaveAttribute('aria-expanded', 'true');
        const sheet = document.getElementById('BottomNav-More');
        expect(within(sheet).getAllByRole('link').map(link => link.textContent)).toEqual(['Lore', 'À propos']);

        await user.click(within(sheet).getByRole('link', { name: 'Lore' }));
        expect(await screen.findByRole('heading', { name: "La chute de l'Harmonie" })).toBeInTheDocument();
        expect(more).toHaveAttribute('aria-expanded', 'false');
        // The sheet's page is current, so "Plus" reads as the active entry.
        expect(more).toHaveClass('active');
    });

    it('closes the Plus sheet on Escape', async () => {
        const user = userEvent.setup();
        renderAt('/');

        const more = within(bottomBar()).getByRole('button', { name: 'Plus' });
        await user.click(more);
        await user.keyboard('{Escape}');
        expect(more).toHaveAttribute('aria-expanded', 'false');
    });

    it('shows the admin pages to an admin only, in both navigations', async () => {
        const user = userEvent.setup();
        signInAs(true);
        renderAt('/');

        const toggle = within(topBar()).getByRole('button', { name: 'Admin' });
        await user.click(toggle);
        expect(within(document.getElementById('NavGroup-Admin')).getAllByRole('link').map(l => l.textContent))
            .toEqual(['Logs', 'Services']);

        await user.click(within(bottomBar()).getByRole('button', { name: 'Plus' }));
        expect(within(document.getElementById('BottomNav-More')).getAllByRole('link').map(l => l.textContent))
            .toEqual(['Lore', 'À propos', 'Logs', 'Services']);
    });

    it('hides the admin pages from a signed-in player who is not one', async () => {
        const user = userEvent.setup();
        signInAs(false);
        renderAt('/');

        expect(within(topBar()).queryByRole('button', { name: 'Admin' })).not.toBeInTheDocument();
        await user.click(within(bottomBar()).getByRole('button', { name: 'Plus' }));
        expect(within(document.getElementById('BottomNav-More')).queryByRole('link', { name: 'Logs' })).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Mon profil (Moi)' })).toHaveAttribute('href', '/player/900000000000000001');
    });

    it('answers an unknown path with a page of its own', async () => {
        const user = userEvent.setup();
        renderAt('/nulle/part');

        expect(screen.getByRole('heading', { name: 'Page introuvable' })).toBeInTheDocument();
        await user.click(screen.getByRole('link', { name: 'Retour aux parties' }));
        expect(await screen.findByRole('heading', { name: 'Parties' })).toBeInTheDocument();
    });

    it('leads home from the logo', async () => {
        const user = userEvent.setup();
        renderAt('/about');
        await screen.findByRole('heading', { name: 'À propos' });

        await user.click(screen.getByRole('link', { name: 'Accueil' }));
        expect(await screen.findByRole('heading', { name: 'Parties' })).toBeInTheDocument();
    });

    it('no longer links the services page from the footer', () => {
        render(<MemoryRouter initialEntries={['/']}><AuthProvider><App /></AuthProvider></MemoryRouter>);

        expect(screen.queryByRole('link', { name: 'État des services' })).not.toBeInTheDocument();
    });

    it('offers Discord sign-in when no profile is stored', () => {
        render(<MemoryRouter initialEntries={['/']}><AuthProvider><App /></AuthProvider></MemoryRouter>);

        expect(screen.getByRole('link', { name: 'Discord' })).toBeInTheDocument();
    });

    it('renders the about page, including the tier fetch failure', async () => {
        render(<MemoryRouter initialEntries={['/about']}><AuthProvider><App /></AuthProvider></MemoryRouter>);

        expect(await screen.findByRole('heading', { name: 'À propos' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Judas' })).toBeInTheDocument();
    });
});
