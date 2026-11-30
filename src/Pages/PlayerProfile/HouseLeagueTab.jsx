import { useState } from 'react';
import { Link } from 'react-router-dom';

import { useAuth, useIsSelf } from '../../auth.js';
import { ADMIN_ERRORS, adminFailure, adminPost } from '../../adminApi.js';
import Avatar from '../../Components/Avatar.jsx';
import Crest from '../../Components/Crest.jsx';
import HousePointsAdjustment from '../../Components/HousePointsAdjustment.jsx';
import HouseQuiz from '../../Components/HouseQuiz.jsx';
import { awardLabel } from '../../leagueAwards.js';
import { affinities, leaders } from '../../houseQuiz.js';
import { Action } from './actions.jsx';
import { post } from './post.js';

import './HouseLeagueTab.css';

/**
 * The "Maison & Ligue" tab: the house block (or the way into one), then the league block and the season's matches.
 *
 * Moved as it was from the single-file profile; what changed is around it — a card per block, the season's matches
 * listed under the league figures, and the `lost` count in the record line.
 */
export default function HouseLeagueTab({player, period, houses, reload}) {
    return (
        <div className={'PlayerProfile__Panel'}>
            {/* The card takes the house colour when there is one, so it is recognisable before it is read. */}
            <section
                className={`Card ${player.house ? `PlayerProfile__HouseCard PlayerProfile__HouseCard--${player.house.slug}` : ''}`}
                style={player.house ? {'--house-color': player.house.color} : undefined}>
                <h2 className={'CardHeader'}><span>Maison</span></h2>
                <HouseSection player={player} period={period} houses={houses} reload={reload} />
            </section>

            <section className={'Card'}>
                <h2 className={'CardHeader'}><span>Ligue</span></h2>
                <LeagueSection player={player} period={period} reload={reload} />
            </section>
        </div>
    );
}

/**
 * The house block, or the way into one.
 *
 * `house` is null for a player in none. Joining is refused outside the season — the server answers 403, and the
 * choices of the summer are what move people — so the button is replaced by the date it reopens rather than left to
 * fail. `period` comes from /api/houses, never from a date computed here.
 */
function HouseSection({player, period, houses, reload}) {
    // Hooks before any branch: the early return below is exactly what rules-of-hooks is about.
    const isSelf = useIsSelf(player.discordId);
    const house = player.house;

    if (house == null) {
        return <JoinHouse player={player} period={period} houses={houses} reload={reload} />;
    }

    return (
        <div className={'PlayerProfile__House'} style={{'--house-color': house.color}}>
            {/* The full crest, not the simplified one: there is room here, and no row to repeat it down. */}
            <Link to={`/house/${house.slug}`} className={'PlayerProfile__HouseIdentity'}>
                <Crest slug={house.slug} name={house.name} size={128} />
                <span className={'PlayerProfile__HouseText'}>
                    <span className={'PlayerProfile__HouseName'}>{house.name}</span>
                    <span className={'PlayerProfile__HouseTagline'}>{house.tagline}</span>
                </span>
            </Link>

            <dl className={'PlayerProfile__Figures'}>
                <div>
                    <dt>Rang</dt>
                    <dd>{house.rank}</dd>
                </div>
                <div>
                    <dt>Points</dt>
                    <dd>{house.points.total}</dd>
                </div>
                {/* Already inside the total above, so it is shown as detail and never added to it. */}
                {(house.points.adjustment ?? 0) !== 0 && (
                    <div>
                        <dt>Dont bonus</dt>
                        <dd>{house.points.adjustment > 0 ? '+' : ''}{house.points.adjustment}</dd>
                    </div>
                )}
            </dl>

            <HousePointsAdjustment player={player} onAdjusted={reload} />

            {period === 'VACATION' && isSelf && <HouseChoice player={player} houses={houses} reload={reload} />}
        </div>
    );
}

/**
 * Leaving the league.
 *
 * Unlike a house, this is possible **during** the season — there is nothing to protect against out of season, and
 * refusing would leave someone who wants out waiting until September. So no period condition, only membership.
 *
 * Nothing is withdrawn: the renown already earned stays, and rejoining lands on the same row with `active` back to
 * 1. What does not come back is a match already drawn — it stays to be played, and the unplayed rule applies to it
 * like any other. That is the one consequence worth a confirmation step.
 */
function LeaveLeague({player, reload}) {
    const [state, setState] = useState('idle');

    const leave = () => {
        setState('pending');
        post('/api/league/leave', { discordId: player.discordId })
            .then(() => {
                setState('idle');
                reload();
            })
            .catch(() => setState('error'));
    };

    if (state !== 'confirming') {
        return (
            <div className={'PlayerProfile__Leave'}>
                <button
                    type={'button'}
                    className={'PlayerProfile__LeaveButton'}
                    disabled={state === 'pending'}
                    onClick={() => setState('confirming')}>
                    {state === 'pending' ? 'En cours…' : 'Quitter la ligue'}
                </button>
                {state === 'error' && <p className={'Error'}>Le retrait a échoué.</p>}
            </div>
        );
    }

    return (
        <div className={'PlayerProfile__Leave'}>
            <p className={'PlayerProfile__LeaveWarning'}>
                Votre renommée reste acquise, et vous pourrez revenir. En revanche, un match déjà tiré reste à jouer :
                non joué, il comptera comme tel.
            </p>
            <div className={'PlayerProfile__LeaveActions'}>
                <button type={'button'} className={'PlayerProfile__LeaveButton confirm'} onClick={leave}>
                    Confirmer
                </button>
                <button type={'button'} className={'PlayerProfile__LeaveButton'} onClick={() => setState('idle')}>
                    Annuler
                </button>
            </div>
        </div>
    );
}

/**
 * An administrator taking a player out of the league. Admin-only, read off `profile.admin` like the purge button — the
 * server gates the route on the same Discord roles, so this hides a control rather than protecting one.
 *
 * Not offered on one's own profile, where `LeaveLeague` already does the same thing.
 *
 * It is the player's own leave, done for them: `active` goes to 0, the renown stays, and nothing stops them from
 * rejoining. The match already drawn for them stays too — to be played, closed as unplayed, or ruled on from the session
 * page. That is what the confirmation says, because it is what the admin needs to know before clicking.
 */
function RemoveFromLeague({player, reload}) {
    const { profile, refresh } = useAuth();
    const [state, setState] = useState('idle');

    if (profile?.admin !== true) { return null; }

    const remove = async () => {
        setState('pending');
        try {
            const { ok, status } = await adminPost('/api/admin/league/remove', { discordId: player.discordId });
            if (ok) {
                setState('idle');
                reload();
                return;
            }
            setState(adminFailure(status));
            if (status === 403) { await refresh(); }
        } catch {
            setState('error');
        }
    };

    const error = REMOVE_ERRORS[state];

    if (state !== 'confirming' && state !== 'pending') {
        return (
            <div className={'PlayerProfile__Leave'}>
                <button type={'button'} className={'PlayerProfile__LeaveButton'} onClick={() => setState('confirming')}>
                    Retirer de la ligue
                </button>
                {error && <p className={'Error'} role={'alert'}>{error}</p>}
            </div>
        );
    }

    return (
        <div className={'PlayerProfile__Leave'}>
            <p className={'PlayerProfile__LeaveWarning'}>
                <strong>{player.discordName}</strong> ne sera plus tiré au sort. Sa renommée reste acquise et il pourra
                revenir. Un match déjà tiré reste à jouer : il peut être arbitré depuis la page de la session.
            </p>
            <div className={'PlayerProfile__LeaveActions'}>
                <button
                    type={'button'}
                    className={'PlayerProfile__LeaveButton confirm'}
                    disabled={state === 'pending'}
                    onClick={remove}>
                    {state === 'pending' ? 'En cours…' : 'Confirmer le retrait'}
                </button>
                <button
                    type={'button'}
                    className={'PlayerProfile__LeaveButton'}
                    disabled={state === 'pending'}
                    onClick={() => setState('idle')}>
                    Annuler
                </button>
            </div>
        </div>
    );
}

const REMOVE_ERRORS = {
    ...ADMIN_ERRORS,
    notFound: "Ce joueur n'est pas membre de la ligue cette saison.",
    invalid: 'Ce joueur ne peut pas être retiré : identifiant manquant.',
    error: 'Le retrait a échoué. Réessayez plus tard.',
};

/**
 * What the member wants for next season. Only during the break, and only on one's own profile.
 *
 * The three intentions are the whole of `house_members.pending_action`'s vocabulary. Nothing is applied on the spot —
 * the season transition reads them back on 1 September — so a choice can be changed as often as one likes all
 * summer, the last one recorded being the one that counts.
 *
 * ⚠ `CHANGE` carries a destination now: the draw that used to pick one is gone from the server, which answers 400 to a
 * `CHANGE` with no slug and 400 again to one naming the house the player is already in. So the button opens a picker
 * of the three others instead of posting, and only the pick posts.
 */
const CHOICES = [
    { action: 'STAY', label: 'Rester', hint: 'Rien ne change.' },
    { action: 'CHANGE', label: 'Changer', hint: 'Désignez la maison que vous rejoindrez.' },
    { action: 'LEAVE', label: 'Quitter', hint: 'Les points déjà gagnés restent à la maison.' },
];

function HouseChoice({player, houses, reload}) {
    const [state, setState] = useState('idle');
    const [picking, setPicking] = useState(false);

    /*
     * ⚠ Null means "has not chosen", not "chose to stay". The two have the same effect on 1 September, but claiming
     * a choice nobody made would be a lie about the one thing this block exists to record — so nothing is
     * pre-selected.
     */
    const chosen = player.house.pendingAction;
    /** The house a recorded `CHANGE` points at — a crest, so it can be named back rather than only counted. */
    const destination = player.house.pendingHouse;

    /*
     * The three others. Naming one's own house is a 400, so offering it would be offering that error.
     *
     * `houses` is loaded whenever this block renders: it rides on the same /api/houses response as the `period` that
     * decides whether the block appears at all. The `?? []` is for the reader, not for a case that happens.
     */
    const others = (houses ?? []).filter(house => house.slug !== player.house.slug);

    // `slug` is left out of the body on STAY and LEAVE rather than sent empty — JSON.stringify drops an undefined
    // value, and the server ignores the field on those two anyway.
    const choose = (action, slug) => {
        setState('pending');
        post('/api/house/choice', { discordId: player.discordId, action, slug })
            .then(() => {
                setState('idle');
                setPicking(false);
                reload();
            })
            .catch(status => setState(status === 403 ? 'forbidden' : 'error'));
    };

    /** A `CHANGE` has nowhere to go until a house is picked, so its button opens the picker rather than posting. */
    const press = action => {
        if (action === 'CHANGE') {
            setPicking(!picking);
            return;
        }
        setPicking(false);
        choose(action);
    };

    const hint = () => {
        if (chosen == null) { return "Sans choix de votre part, vous resterez dans cette maison."; }
        if (chosen !== 'CHANGE') { return CHOICES.find(choice => choice.action === chosen)?.hint; }
        // A `CHANGE` without a destination is what the rows recorded before the server asked for one look like.
        return destination
            ? 'Vous rejoindrez cette maison à la rentrée.'
            : CHOICES.find(choice => choice.action === 'CHANGE').hint;
    };

    return (
        <div className={'PlayerProfile__Choice'}>
            <p className={'PlayerProfile__ChoiceIntro'}>À la rentrée, je souhaite :</p>

            <div className={'PlayerProfile__ChoiceButtons'}>
                {CHOICES.map(choice => (
                    <button
                        key={choice.action}
                        type={'button'}
                        className={`PlayerProfile__ChoiceButton ${chosen === choice.action ? 'chosen' : ''}`}
                        aria-pressed={chosen === choice.action}
                        aria-expanded={choice.action === 'CHANGE' ? picking : undefined}
                        disabled={state === 'pending'}
                        onClick={() => press(choice.action)}>
                        {choice.label}
                    </button>
                ))}
            </div>

            {picking && (
                <ul className={'PlayerProfile__Destinations NoBulletList'}>
                    {others.map(house => (
                        <li key={house.slug}>
                            <button
                                type={'button'}
                                className={`PlayerProfile__Destination ${destination?.slug === house.slug ? 'chosen' : ''}`}
                                style={{'--house-color': house.color}}
                                aria-pressed={destination?.slug === house.slug}
                                disabled={state === 'pending'}
                                onClick={() => choose('CHANGE', house.slug)}>
                                {/* The name is in the span beside it, so the crest carries no alt of its own. */}
                                <Crest slug={house.slug} size={32} small={true} />
                                <span>{house.name}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            {!picking && chosen === 'CHANGE' && destination && (
                <p className={'PlayerProfile__Pending'} style={{'--house-color': destination.color}}>
                    <Crest slug={destination.slug} size={32} small={true} />
                    <span>{destination.name}</span>
                </p>
            )}

            <p className={'PlayerProfile__ActionHint'}>{hint()}</p>

            {state === 'forbidden' && <p className={'Error'}>Les choix ne sont ouverts que pendant l'intersaison.</p>}
            {state === 'error' && <p className={'Error'}>Le choix n'a pas pu être enregistré.</p>}
        </div>
    );
}

/**
 * The way into a house: ten questions, then the four houses ranked by how close the answers came to each.
 *
 * ⚠ The questionnaire **guides, it does not decide**. `POST /api/house/join` takes a slug and checks that it names a
 * house, so something on this side has to name one — but a bare list of four would make the choice a shrug, and a
 * single verdict would make the quiz a gate. So the answers are tallied into an affinity per house, the strongest
 * first, and every one of them carries a button: the player is told where their play points, and joins whom they want.
 *
 * The answers are held in state rather than the verdict, since there is no verdict to hold any more — no lottery
 * either, which is what used to make the result something that could not be recomputed under the accepting click.
 *
 * The questionnaire and its scoring live in `src/houseQuiz.js`; nothing here knows a question. The lore of each house
 * comes from /api/houses, never from a copy kept here. Only the slug is this side's.
 */
function JoinHouse({player, period, houses, reload}) {
    const isSelf = useIsSelf(player.discordId);
    const [answers, setAnswers] = useState(null);

    if (!isSelf) {
        return <p className={'PlayerProfile__Empty'}>Ce joueur n'appartient à aucune maison.</p>;
    }

    if (period === 'VACATION') {
        return (
            <p className={'PlayerProfile__Empty'}>
                Vous pourrez rejoindre une maison à partir du 1<sup>er</sup> septembre.
            </p>
        );
    }

    if (answers == null) {
        return (
            <div className={'PlayerProfile__Join'}>
                <p className={'PlayerProfile__JoinIntro'}>
                    Dix questions, et votre façon de jouer vous dira quelle maison vous ressemble.
                </p>
                <HouseQuiz onCompleted={setAnswers} />
            </div>
        );
    }

    // Ex æquo at the top are all marked as such: nothing here breaks a tie, the player does.
    const strongest = leaders(answers);

    return (
        <div className={'PlayerProfile__Join'}>
            <p className={'PlayerProfile__JoinVerdict'}>Vos affinités :</p>

            <ul className={'PlayerProfile__Affinities NoBulletList'}>
                {affinities(answers).map(affinity => {
                    const house = houses?.find(candidate => candidate.slug === affinity.slug);
                    const name = house?.name ?? affinity.slug;

                    return (
                        <li
                            key={affinity.slug}
                            className={`PlayerProfile__Affinity PlayerProfile__Affinity--${affinity.slug}`}
                            style={house ? {'--house-color': house.color} : undefined}>
                            {/* The name is in the text beside it, so the crest carries no alt of its own. */}
                            <Crest slug={affinity.slug} size={64} />

                            <div className={'PlayerProfile__AffinityText'}>
                                <p className={'PlayerProfile__AffinityName'}>{name}</p>
                                {house?.tagline && <p className={'PlayerProfile__AffinityTagline'}>{house.tagline}</p>}
                                <p className={'PlayerProfile__AffinityScore'}>
                                    {affinity.percent} % d'affinité
                                    {strongest.includes(affinity.slug) && (
                                        <span className={'PlayerProfile__AffinityLead'}>la plus forte</span>
                                    )}
                                </p>
                                {/* The figure is written above; the bar only makes it comparable at a glance. */}
                                <div
                                    className={'PlayerProfile__AffinityGauge'}
                                    style={{'--affinity': `${affinity.percent}%`}}
                                    aria-hidden={true} />
                            </div>

                            <Action
                                path={'/api/house/join'}
                                body={{ discordId: player.discordId, slug: affinity.slug }}
                                label={`Rejoindre ${name}`}
                                className={'PlayerProfile__AffinityJoin'}
                                reload={reload} />
                        </li>
                    );
                })}
            </ul>

            <p className={'PlayerProfile__ActionHint'}>
                Le questionnaire ne fait que vous orienter : la maison reste votre choix. Une appartenance est figée
                jusqu'à la fin de la saison.
            </p>
        </div>
    );
}

/**
 * The league block, the way into it, or why the way is closed.
 *
 * The server refuses a join with 404 when any of its three conditions fails — known, in a house, OGS account linked —
 * without saying which. The site knows two of them from the profile it already has, so it says so before letting
 * anyone click.
 *
 * ⚠ The way in belongs to **both** branches, and that is the whole point of the second `Action` below. A member who
 * left keeps their `league` block — the server keeps the row with `active: false` rather than deleting it, so the
 * renown they earned stays theirs — so they land in the first branch, where the join button used to be unreachable.
 * The API has always taken them back: `joinLeague` treats only an *active* membership as a 409, and answers 200 on an
 * inactive one. It was the site that offered no button.
 */
function LeagueSection({player, period, reload}) {
    const isSelf = useIsSelf(player.discordId);
    const league = player.league;

    if (league != null) {
        return (
            <div className={'PlayerProfile__League'}>
                <dl className={'PlayerProfile__Figures'}>
                    <div>
                        <dt>Rang</dt>
                        <dd>{league.rank}</dd>
                    </div>
                    <div>
                        <dt>Renommée</dt>
                        <dd>{league.renown.total}</dd>
                    </div>
                </dl>
                <p className={'PlayerProfile__LeagueRecord'}>
                    Saison {league.season} · {league.played} joué{league.played > 1 ? 's' : ''}
                    {' '}· {league.won} gagné{league.won > 1 ? 's' : ''}
                    {' '}· {league.lost} perdu{league.lost > 1 ? 's' : ''}
                    {' '}· {league.exempted} exempté{league.exempted > 1 ? 's' : ''}
                </p>
                <LeagueMatches matches={league.matches ?? []} />
                {!league.active && <p className={'PlayerProfile__Empty'}>Inactif : plus tiré au sort cette saison.</p>}
                {/* Same label and same hint as the first-time button: a return is a join, and the OGS account it
                    needs can have gone away since — losing it is one of the two things that deactivates a member. */}
                {!league.active && isSelf && period !== 'VACATION' && (
                    <Action
                        path={'/api/league/join'}
                        body={{ discordId: player.discordId }}
                        label={'Rejoindre la ligue'}
                        hint={"Un compte OGS lié est nécessaire."}
                        reload={reload} />
                )}
                {league.active && isSelf && <LeaveLeague player={player} reload={reload} />}
                {league.active && !isSelf && <RemoveFromLeague player={player} reload={reload} />}
            </div>
        );
    }

    if (player.house == null) {
        return <p className={'PlayerProfile__Empty'}>Il faut appartenir à une maison pour rejoindre la ligue.</p>;
    }

    if (!isSelf) {
        return <p className={'PlayerProfile__Empty'}>Ce joueur n'a pas rejoint la ligue.</p>;
    }

    if (period === 'VACATION') {
        return (
            <p className={'PlayerProfile__Empty'}>
                Les académies se forment à la rentrée : rendez-vous le 1<sup>er</sup> septembre.
            </p>
        );
    }

    return (
        <Action
            path={'/api/league/join'}
            body={{ discordId: player.discordId }}
            label={'Rejoindre la ligue'}
            hint={"Un compte OGS lié est nécessaire."}
            reload={reload} />
    );
}

/**
 * The player's matches this season, from their own side, latest session first.
 *
 * ⚠ `won` has three states and null is not a defeat: it is a match still to play, one the settlement closed unplayed,
 * or a game with no winner. An administrator's ruling (`award`) is named as such, since it is what decided the match.
 */
function LeagueMatches({matches}) {
    if (matches.length === 0) { return null; }

    const sorted = [...matches].sort((a, b) => b.session - a.session);

    return (
        <ol className={'PlayerProfile__Matches NoBulletList'} aria-label={'Matchs de la saison'}>
            {sorted.map(match => {
                const outcome = matchOutcome(match);
                const opponent = match.opponent;
                return (
                    <li key={match.session} className={'PlayerProfile__Match'}>
                        <Link to={`/league/session/${match.session}`} className={'PlayerProfile__MatchSession'}
                              aria-label={`Session ${match.session}`}>
                            S{match.session}
                        </Link>
                        <Avatar size={28} src={opponent.discordAvatar} alt={''} />
                        <span className={'PlayerProfile__MatchOpponent'}>
                            <Link to={`/player/${opponent.discordId}`}>{opponent.discordName ?? opponent.discordId}</Link>
                            {opponent.house && <Crest slug={opponent.house.slug} name={opponent.house.name} size={18} small={true} />}
                            <span className={'PlayerProfile__MatchColor'}>
                                {match.color === 'black' ? 'Noir' : 'Blanc'}
                            </span>
                        </span>
                        <span className={`PlayerProfile__MatchOutcome PlayerProfile__MatchOutcome--${outcome.modifier}`}>
                            {outcome.label}
                        </span>
                        {match.spectatorLink && (
                            <a href={match.spectatorLink} target={'_blank'} rel={'noopener noreferrer'}
                               className={'PlayerProfile__MatchLink'}
                               aria-label={`Voir la partie de la session ${match.session} sur OGS`}>↗</a>
                        )}
                    </li>
                );
            })}
        </ol>
    );
}

/** The label of a match as this player lived it. Never a defeat unless the server says `won: false`. */
function matchOutcome(match) {
    // A ruling is named for what it was, and coloured by what it did: `won` follows the ruling on the server.
    if (match.award != null) {
        const modifier = match.won === true ? 'won' : match.won === false ? 'lost' : 'ruled';
        return { label: awardLabel(match.award), modifier };
    }
    if (match.won === true) { return { label: 'Victoire', modifier: 'won' }; }
    if (match.won === false) { return { label: 'Défaite', modifier: 'lost' }; }
    if (match.result === 'unplayed') { return { label: 'Non jouée', modifier: 'none' }; }
    if (match.result == null) { return { label: 'À jouer', modifier: 'pending' }; }
    return { label: 'Sans vainqueur', modifier: 'none' };
}
