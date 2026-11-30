import { NavLink } from 'react-router-dom';

import './Tabs.css';

/**
 * A strip of tabs where each tab is a page of its own, with a URL that can be shared and survives a reload.
 *
 * Links in a `<nav>`, not the ARIA `tablist` pattern: that pattern is for panels swapped in place with arrow-key
 * navigation, and announces "tab" for something that here behaves as a link — the router marks the current one with
 * `aria-current="page"`.
 *
 * `end` on an entry keeps the first tab (the bare path) from reading as current under its siblings' paths.
 */
export default function Tabs({label, items}) {
    return (
        <nav className={'Tabs'} aria-label={label}>
            <ul className={'Tabs__List NoBulletList'}>
                {items.map(item => (
                    <li key={item.to}>
                        <NavLink to={item.to} end={item.end} replace={true} className={'Tabs__Tab'}>
                            {item.label}
                        </NavLink>
                    </li>
                ))}
            </ul>
        </nav>
    );
}
