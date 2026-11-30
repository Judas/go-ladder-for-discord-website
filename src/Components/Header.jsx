import { useRef } from 'react';
import { FaDiscord, FaUserShield, FaChevronDown } from 'react-icons/fa6';
import { Link, useLocation } from 'react-router-dom';

import { useAuth } from '../auth.js';
import Avatar from './Avatar.jsx';
import { ADMIN, PRIMARY, SECONDARY, useDisclosure } from './navigation.jsx';

import './Header.css';

/**
 * The top bar: the logo, the destinations from 1024px up, and the signed-in player or the Discord sign-in.
 *
 * Below 1024px the destinations move to `BottomNav` and the bar keeps only the logo and the account, at 56px — it
 * was 96px at every width, an eighth of a phone screen held by a sticky bar.
 */
export default function Header() {
    const { profile } = useAuth();
    const { pathname } = useLocation();

    return (
        <header className={'Header'}>
            <Link to={'/'} className={'Header__Home'} aria-label={'Accueil'}>
                <img
                    src='https://cdn.discordapp.com/app-icons/772833152434831381/39981f8231efcd7aebf265764ce80b7c.png'
                    width={36}
                    height={36}
                    alt='' />
                <span className={'Header__Brand'} aria-hidden={'true'}>GOLD</span>
            </Link>

            <nav className={'Header__Nav'} aria-label={'Navigation principale'}>
                <ul className={'Header__Links NoBulletList'}>
                    {[...PRIMARY, ...SECONDARY].map(entry => {
                        const current = entry.matches(pathname);
                        return (
                            <li key={entry.to}>
                                <Link to={entry.to} className={`Header__Link${current ? ' active' : ''}`}
                                      aria-current={current ? 'page' : undefined}>
                                    {entry.label}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
                {profile?.admin === true && <AdminMenu pathname={pathname} />}
            </nav>

            <div className={'Header__Account'}>
                {profile != null ? (
                    <Link to={`/player/${profile.discordId}`} className={'Header__Me'} aria-label={`Mon profil (${profile.name})`}>
                        <Avatar size={36} src={profile.avatar} alt={''} />
                    </Link>
                ) : (
                    <Link className={'DiscordAuth'} to={import.meta.env.VITE_DISCORD_AUTH_URL}>
                        <FaDiscord aria-hidden={'true'} />
                        <span>Discord</span>
                    </Link>
                )}
            </div>
        </header>
    );
}

/**
 * The admin pages, as a menu: a button that opens a list of links, never a link itself. Opened on click so it
 * behaves the same with a mouse and a finger; closes on Escape, a click elsewhere, or following one of its links.
 */
function AdminMenu({ pathname }) {
    const ref = useRef(null);
    const [open, toggle] = useDisclosure(ref);
    const active = ADMIN.some(entry => entry.matches(pathname));

    return (
        <div className={'NavGroup'} ref={ref}>
            <button
                type={'button'}
                className={`Header__Link NavGroup__Toggle${active ? ' active' : ''}`}
                aria-expanded={open}
                aria-controls={'NavGroup-Admin'}
                onClick={toggle}
            >
                <FaUserShield aria-hidden={'true'} />
                <span>Admin</span>
                <FaChevronDown aria-hidden={'true'} className={'NavGroup__Chevron'} />
            </button>

            <ul id={'NavGroup-Admin'} className={'NavGroup__Menu NoBulletList'} hidden={!open}>
                {ADMIN.map(entry => (
                    <li key={entry.to}>
                        <Link to={entry.to} className={'NavGroup__Link'}
                              aria-current={entry.matches(pathname) ? 'page' : undefined}>
                            {entry.icon}
                            <span>{entry.label}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
}
