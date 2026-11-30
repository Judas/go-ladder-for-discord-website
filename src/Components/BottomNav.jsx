import { useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';

import { useAuth } from '../auth.js';
import { ADMIN, MORE_ICON, PRIMARY, SECONDARY, useDisclosure } from './navigation.jsx';

import './BottomNav.css';

/**
 * The navigation below 1024px: four destinations and a "Plus" sheet, fixed to the bottom of the screen where a thumb
 * reaches. CSS hides it from 1024px, where the top bar carries the same entries.
 *
 * Every entry is an icon with its label — the bare icons of the old mobile header did not say where they led.
 */
export default function BottomNav() {
    const { pathname } = useLocation();
    const { profile } = useAuth();
    const sheet = useRef(null);
    const [open, toggle] = useDisclosure(sheet);

    const more = profile?.admin === true ? [...SECONDARY, ...ADMIN] : SECONDARY;
    const moreActive = more.some(entry => entry.matches(pathname));

    return (
        <nav className={'BottomNav'} aria-label={'Navigation'} ref={sheet}>
            <ul id={'BottomNav-More'} className={'BottomNav__Sheet NoBulletList'} hidden={!open}>
                {more.map(entry => {
                    const current = entry.matches(pathname);
                    return (
                        <li key={entry.to}>
                            <Link to={entry.to} className={`BottomNav__SheetLink${current ? ' active' : ''}`}
                                  aria-current={current ? 'page' : undefined}>
                                {entry.icon}
                                <span>{entry.label}</span>
                            </Link>
                        </li>
                    );
                })}
            </ul>

            <ul className={'BottomNav__Bar NoBulletList'}>
                {PRIMARY.map(entry => {
                    const current = entry.matches(pathname);
                    return (
                        <li key={entry.to}>
                            <Link to={entry.to} className={`BottomNav__Item${current ? ' active' : ''}`}
                                  aria-current={current ? 'page' : undefined}>
                                {entry.icon}
                                <span>{entry.label}</span>
                            </Link>
                        </li>
                    );
                })}
                <li>
                    <button type={'button'} className={`BottomNav__Item${moreActive || open ? ' active' : ''}`}
                            aria-expanded={open} aria-controls={'BottomNav-More'} onClick={toggle}>
                        {MORE_ICON}
                        <span>Plus</span>
                    </button>
                </li>
            </ul>
        </nav>
    );
}
