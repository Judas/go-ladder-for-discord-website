import { Link } from 'react-router-dom';

import Avatar from '../../Components/Avatar.jsx';
import Crest from '../../Components/Crest.jsx';
import { isFgcValid } from '../../fgc.js';

import './ProfileHeader.css';

/**
 * Who the profile is about, above the tabs and the same on all three: avatar, name, tier, rating, how far the next
 * tier is, and two chips that each lead to the tab that explains them.
 *
 * On a phone this used to come fourth, after the house, the league and the games: the single column kept the desktop
 * DOM order, where the identity card sat in the right-hand column.
 */
export default function ProfileHeader({player, tiers}) {
    const ranked = player.rating > 0;
    const house = player.house;
    const valid = isFgcValid(player);

    return (
        <header className={'ProfileHeader'} style={house ? {'--house-color': house.color} : undefined}>
            <Avatar src={player.discordAvatar} size={88} className={'ProfileHeader__Avatar'} alt={''} />

            <div className={'ProfileHeader__Identity'}>
                <h2 className={'ProfileHeader__Name'}>{player.discordName}</h2>
                <p className={'ProfileHeader__Tier'}>
                    {player.tierRank > 0 && (
                        <img className={'ProfileHeader__Shield'} width={28} height={28}
                             src={`/shields/shield-${player.tierRank}.svg`} alt={''} />
                    )}
                    <span className={'ProfileHeader__TierName'}>{player.tierName}</span>
                    {ranked
                        ? <span className={'ProfileHeader__Rating Numeric'}>{Math.round(player.rating)}</span>
                        : <span className={'ProfileHeader__Unranked'}>[Non classé]</span>}
                </p>
            </div>

            <TierProgress player={player} tiers={tiers} />

            <ul className={'ProfileHeader__Chips NoBulletList'}>
                <li>
                    <Link to={`/player/${player.discordId}/maison`} className={'ProfileHeader__Chip'}>
                        {house
                            ? <>
                                <Crest slug={house.slug} size={20} small={true} />
                                <span>{house.name}{house.rank != null && <> · {house.rank}<sup>e</sup></>}</span>
                            </>
                            : <span>Sans maison</span>}
                    </Link>
                </li>
                <li>
                    <Link to={`/player/${player.discordId}/compte`}
                          className={`ProfileHeader__Chip ProfileHeader__Chip--${valid ? 'valid' : 'invalid'}`}>
                        <span className={'ProfileHeader__ChipDot'} aria-hidden={'true'}>{valid ? '✓' : '✕'}</span>
                        <span>{valid ? 'Validé FGC' : 'Non validé FGC'}</span>
                    </Link>
                </li>
            </ul>

            <details className={'ProfileHeader__Scale'}>
                <summary>Échelle des paliers</summary>
                <TierScale player={player} tiers={tiers} />
            </details>
        </header>
    );
}

/**
 * Where the rating sits inside its tier, and what is left to the next one. `min`/`max` come from /api/tiers.
 *
 * Nothing is drawn for an unranked player (tierRank 0 matches no tier): there is no position to show, and the scale
 * below already shows the foot of the ladder they have ahead of them.
 */
function TierProgress({player, tiers}) {
    const index = tiers.findIndex(tier => tier.rank === player.tierRank);
    if (index === -1 || player.rating <= 0) { return null; }

    const tier = tiers[index];
    const next = tiers[index + 1];
    const rating = Math.round(player.rating);
    const span = Math.max(1, tier.max - tier.min);
    const progress = Math.min(100, Math.max(0, Math.round(((rating - tier.min) / span) * 100)));

    return (
        <div className={'ProfileHeader__Progress'}>
            <div className={'ProfileHeader__Bar'} role={'progressbar'} aria-valuemin={tier.min} aria-valuemax={tier.max}
                 aria-valuenow={rating} aria-label={`Progression dans le palier ${tier.name}`}>
                <span style={{width: `${progress}%`}} />
            </div>
            <p className={'ProfileHeader__ProgressLegend Numeric'}>
                <span>{tier.min}</span>
                <span>{next ? `${Math.max(0, next.min - rating)} pts avant ${next.name}` : 'Palier le plus haut'}</span>
            </p>
        </div>
    );
}

/** How many tiers to show either side of the player's own. */
const TIER_WINDOW = 2;

/**
 * The player's tier and its neighbours: two below, two above, fewer at the ends of the ladder.
 *
 * Replaces the progress bar between two tiers, which disappeared entirely at the top tier and for an unranked
 * player — the two cases it was least able to explain. Drawn from `/api/tiers` rather than a hardcoded eight: the
 * server owns how many there are, and the window follows whatever it sends.
 *
 * An unranked player has `tierRank: 0`, which matches no tier. The window then anchors at the bottom of the ladder,
 * which is what they have ahead of them, and nothing is picked out.
 */
function tierWindow(tiers, tierRank) {
    const index = tiers.findIndex(tier => tier.rank === tierRank);
    const anchor = index === -1 ? 0 : index;

    return tiers.slice(Math.max(0, anchor - TIER_WINDOW), anchor + TIER_WINDOW + 1);
}

function TierScale({player, tiers}) {
    return (
        <ol className={'PlayerProfile__TierScale NoBulletList'}>
            {tierWindow(tiers, player.tierRank).map(tier => (
                <li key={tier.rank}>
                    <span
                        className={`PlayerProfile__TierStep ${tier.rank === player.tierRank ? 'current' : ''}`}
                        data-name={tier.name}>
                        <img width="40" height="40" src={`/shields/shield-${tier.rank}.svg`} alt={tier.name} />
                        <span className={'PlayerProfile__TierStepRange Numeric'}>{tier.min}–{tier.max}</span>
                        {tier.rank === player.tierRank && <span className={'ReaderOnly'}>(palier actuel)</span>}
                    </span>
                </li>
            ))}
        </ol>
    );
}
