import { useEffect, useState } from 'react';
import { FaUsers, FaShieldHalved, FaTrophy, FaBookOpen, FaScroll, FaHeartPulse, FaEllipsis } from 'react-icons/fa6';
import { IoMdInformationCircleOutline } from 'react-icons/io';
import { TbGoGame } from 'react-icons/tb';
import { useLocation } from 'react-router-dom';

/*
 * The site's destinations, as data, read by both the top bar (desktop) and the bottom bar (mobile) so the two cannot
 * drift apart. `matches` decides when an entry reads as current: it covers the pages reached from inside a section
 * (a profile is under Joueurs, a game under Parties, a session under Ligue), not only the entry's own path.
 */
export const PRIMARY = [
    { to: '/', label: 'Parties', icon: <TbGoGame />, matches: path => path === '/' || /^\/game(\/|$)/.test(path) },
    { to: '/players', label: 'Joueurs', icon: <FaUsers />, matches: path => /^\/players?(\/|$)/.test(path) },
    { to: '/houses', label: 'Maisons', icon: <FaShieldHalved />, matches: path => /^\/houses?(\/|$)/.test(path) },
    { to: '/league', label: 'Ligue', icon: <FaTrophy />, matches: path => /^\/league(\/|$)/.test(path) },
];

/* Reached from the top bar on desktop, and from the "Plus" sheet on mobile. */
export const SECONDARY = [
    { to: '/lore', label: 'Lore', icon: <FaBookOpen />, matches: path => /^\/lore(\/|$)/.test(path) },
    { to: '/about', label: 'À propos', icon: <IoMdInformationCircleOutline />, matches: path => /^\/about(\/|$)/.test(path) },
];

/* Admins only. The server enforces the permission; this only decides what is shown. */
export const ADMIN = [
    { to: '/admin', label: 'Logs', icon: <FaScroll />, matches: path => /^\/admin(\/|$)/.test(path) },
    { to: '/health', label: 'Services', icon: <FaHeartPulse />, matches: path => /^\/health(\/|$)/.test(path) },
];

export const MORE_ICON = <FaEllipsis />;

/**
 * Open/closed state for a menu anchored to `ref`: closes on Escape, on a pointer down outside it, and whenever the
 * route changes — following a link inside the menu is a route change, so links need no handler of their own.
 */
export function useDisclosure(ref) {
    const [open, setOpen] = useState(false);
    const { pathname } = useLocation();
    const [openedAt, setOpenedAt] = useState(pathname);

    // A route change closes the menu. Derived during render, not in an effect, so it never paints open on the new page.
    if (open && openedAt !== pathname) {
        setOpen(false);
    }

    useEffect(() => {
        if (!open) return undefined;
        const onPointerDown = event => {
            if (ref.current && !ref.current.contains(event.target)) setOpen(false);
        };
        const onKeyDown = event => {
            if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open, ref]);

    const toggle = () => {
        setOpenedAt(pathname);
        setOpen(o => !o);
    };

    return [open, toggle, () => setOpen(false)];
}
