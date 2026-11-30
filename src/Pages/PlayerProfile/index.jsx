import { Link, Navigate, useParams } from 'react-router-dom';

import Crest from '../../Components/Crest.jsx';
import Loader from '../../Components/Loader.jsx';
import Tabs from '../../Components/Tabs.jsx';
import useApi from '../../hooks/useApi.js';
import { FGC_RULES } from '../../fgc.js';
import AccountTab from './AccountTab.jsx';
import GamesTab from './GamesTab.jsx';
import HouseLeagueTab from './HouseLeagueTab.jsx';
import ProfileHeader from './ProfileHeader.jsx';

import './PlayerProfile.css';

/**
 * The tabs, by the path segment that selects them. The first has none: `/player/:id` stays the games, so every link
 * to a profile written before the tabs existed still lands where it did.
 */
const PROFILE_TABS = [
    { slug: undefined, label: 'Parties' },
    { slug: 'maison', label: 'Maison & Ligue' },
    { slug: 'compte', label: 'Compte' },
];

/**
 * A player's profile: a header that says who they are, then three tabs — `/player/:id`, `/player/:id/maison`,
 * `/player/:id/compte`. Only the active tab is rendered.
 */
export default function PlayerProfile() {
    const { playerId, tab } = useParams();

    // Three requests, deliberately: the profile changes with the route, the tier scale does not, and the calendar
    // is not on the profile at all.
    const { status: playerFetchStatus, data: player, reload } = useApi(`/api/player/${playerId}`);
    const { status: tiersFetchStatus, data: tiers } = useApi('/api/tiers');
    // ⚠ `period` rides on the `house` and `league` blocks — and both are null exactly when the join buttons are
    // needed, so a profile alone cannot say whether the season is open. /api/houses always carries it.
    //
    // It also carries the four houses themselves, which is what the entry questionnaire and the summer CHANGE need:
    // both now name a destination, and its name, colour and crest belong to the server, not to a copy kept here.
    const { data: calendar } = useApi('/api/houses');

    // A tab nobody defined is a typo or an old link: send it to the profile itself rather than render nothing.
    if (tab !== undefined && !PROFILE_TABS.some(entry => entry.slug === tab)) {
        return <Navigate to={`/player/${playerId}`} replace={true} />;
    }

    if (playerFetchStatus === 'success' && tiersFetchStatus === 'success') {
        const base = `/player/${playerId}`;
        const items = PROFILE_TABS.map(entry => ({
            to: entry.slug ? `${base}/${entry.slug}` : base,
            label: entry.label,
            end: entry.slug === undefined,
        }));

        return (
            <article className={'PlayerProfile'}>
                <ProfileHeader player={player} tiers={tiers} />
                <Tabs label={'Profil'} items={items} />

                {tab === undefined && (
                    <div className={'PlayerProfile__Overview'}>
                        <GamesTab player={player} />
                        <ProfileSummary player={player} base={base} />
                    </div>
                )}
                {tab === 'maison' && (
                    <HouseLeagueTab player={player} period={calendar?.period} houses={calendar?.houses} reload={reload} />
                )}
                {tab === 'compte' && <AccountTab player={player} reload={reload} />}
            </article>
        );
    } else if (playerFetchStatus === 'pending' || tiersFetchStatus === 'pending') {
        return <div className={'FlexContainer'}><Loader/></div>;
    } else {
        return <div style={{display: 'grid', height: '100%',}}><p className={'Error'}>Echec lors de la récupération du profil.</p></div>;
    }
}

/**
 * Beside the games, from 1024px only: the house and the FGC standing at a glance, each leading to its tab. Hidden
 * on a phone, where the header's two chips already say the same thing.
 *
 * Crests here carry no alt: the name is written beside them, and the games list is where a crest names someone.
 */
function ProfileSummary({player, base}) {
    const house = player.house;

    return (
        <aside className={'PlayerProfile__Summary'} aria-label={'Résumé'}>
            <Link to={`${base}/maison`} className={'Card PlayerProfile__SummaryCard'}
                  style={house ? {'--house-color': house.color} : undefined}>
                <span className={'PlayerProfile__SummaryTitle'}>Maison</span>
                {house
                    ? <span className={'PlayerProfile__SummaryHouse'}>
                        <Crest slug={house.slug} size={48} />
                        <span>
                            <span className={'PlayerProfile__SummaryHouseName'}>{house.name}</span>
                            <span className={'PlayerProfile__SummaryFigures Numeric'}>
                                {house.rank}<sup>e</sup> · {house.points.total} pts
                            </span>
                        </span>
                    </span>
                    : <span className={'PlayerProfile__SummaryEmpty'}>Aucune maison</span>}
            </Link>

            <Link to={`${base}/compte`} className={'Card PlayerProfile__SummaryCard'}>
                <span className={'PlayerProfile__SummaryTitle'}>Validation FGC</span>
                {FGC_RULES.map(rule => (
                    <span key={rule.key} className={'PlayerProfile__SummaryRule'}>
                        <span>Parties{rule.gold ? ' GOLD' : ''}</span>
                        <span className={'Numeric'}>{player[rule.key]} / {rule.threshold}</span>
                    </span>
                ))}
            </Link>
        </aside>
    );
}
