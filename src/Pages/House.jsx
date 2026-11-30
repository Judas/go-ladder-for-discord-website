import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FaCircleInfo } from "react-icons/fa6";

import Avatar from "../Components/Avatar.jsx";
import Crest from "../Components/Crest.jsx";
import Loader from "../Components/Loader.jsx";
import Modal from "../Components/Modal.jsx";
import SeasonBanner from "../Components/SeasonBanner.jsx";
import TableElement from "../Components/Table/TableElement.jsx";
import RowGroupElement from "../Components/Table/RowGroupElement.jsx";
import RowElement from "../Components/Table/RowElement.jsx";
import ColHeaderElement from "../Components/Table/ColHeaderElement.jsx";
import CellElement from "../Components/Table/CellElement.jsx";
import useApi from "../hooks/useApi.js";

import './House.css';

/**
 * The seven scoring columns, in the order `ApiHousePoints` declares them, with what each one is worth.
 *
 * The values are printed as a legend only. The figures themselves always come from the server, and so does `total` —
 * re-adding the seven here would make the site wrong the day the scale gains a column while the server stays right.
 * That day has come and the rule held: the scale is now divided by the board, so `total` is no longer the sum of the
 * seven and summing them here would print a figure nobody is ranked on. See BOARD_SCALING.
 */
const SCORING = [
    { key: 'played', emoji: '🎮', worth: 1, label: 'Partie jouée' },
    { key: 'goldOpponent', emoji: '🏅', worth: 2, label: 'Adversaire GOLD' },
    { key: 'rivalHouse', emoji: '⚔️', worth: 2, label: 'Adversaire dans une maison rivale' },
    { key: 'longGame', emoji: '⏳', worth: 2, label: 'Partie longue' },
    { key: 'victory', emoji: '🏆', worth: 2, label: 'Victoire' },
    { key: 'evenGame', emoji: '⚖️', worth: 1, label: 'Partie à égalité' },
    { key: 'ranked', emoji: '🎓', worth: 1, label: 'Partie classée' },
];

/**
 * The eighth column: what administrators added or took away by hand this season (`points.adjustment`), signed.
 *
 * Kept out of SCORING because it is worth nothing fixed — an event, a tournament, a penalty, each with its own amount
 * and announced on Discord with its reason. Like the seven, it is already inside `total` and is printed, never added.
 */
const ADJUSTMENT = { emoji: '✨', label: 'Bonus ou pénalité attribués par un administrateur' };

/** A signed figure: a bonus reads +5, a penalty −3, nothing 0. */
const signed = value => (value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '0');

/**
 * What the board does to the total, once the seven columns are added up.
 *
 * A legend, like SCORING, and for a sharper reason than usual: this is the only thing on the site that explains why a
 * ranking row shows seven figures adding up to more than its own Points column. The server divides and rounds up, the
 * site only says so — nothing here is ever applied to a figure.
 */
const BOARD_SCALING = [
    { size: 19, factor: '×1', label: '19×19 — le total du barème, inchangé' },
    { size: 13, factor: '÷2', label: '13×13 — la moitié, arrondie au supérieur' },
    { size: 9, factor: '÷4', label: '9×9 — le quart, arrondi au supérieur' },
];

export default function House() {
    const { slug } = useParams();
    const [scoringVisible, setScoringVisible] = useState(false);

    // acceptErrorStatus stays off: this API answers 404 with an empty body, so there is nothing to parse. The code
    // rides along with the failure instead — see useApi.
    const { status, data, httpStatus } = useApi(`/api/house/${slug}`);

    if (status === 'pending') {
        return <div className={'FlexContainer'}><Loader/></div>;
    }

    if (status === 'error') {
        return (
            <section className={'House Container'}>
                <h2 className={'PageTitle PageTitle--standalone'}>Maison introuvable</h2>
                <p className={'Error'}>
                    {httpStatus === 404
                        ? `Aucune maison ne porte le nom « ${slug} ».`
                        : 'Erreur lors de la récupération de la maison'}
                </p>
                <p className={'House__Back'}><Link to={'/houses'}>Retour aux maisons</Link></p>
            </section>
        );
    }

    const { house, members } = data;

    return (
        <section className={`House House--${house.slug} Container`} style={{'--house-color': house.color}}>
            <h2 className={'PageTitle PageTitle--standalone'}>{house.name}</h2>

            <SeasonBanner period={data.period} season={data.season} />

            <header className={'House__Identity'}>
                <Crest slug={house.slug} name={house.name} size={200} className={'House__Crest'} />
                <p className={'House__Tagline'}>{house.tagline}</p>
                <dl className={'House__Figures'}>
                    <div>
                        <dt>Points</dt>
                        <dd>{house.totalPoints}</dd>
                    </div>
                    <div>
                        <dt>Membres</dt>
                        <dd>{house.memberCount}</dd>
                    </div>
                </dl>
            </header>

            <p className={'House__Description'} lang={'fr-FR'}>{house.description}</p>

            <div className={'House__RankingHeader'}>
                <h3 className={'House__RankingTitle'}>Classement</h3>
                <button
                    type="button"
                    className={'IconButton House__ScoringButton'}
                    onClick={() => setScoringVisible(true)}
                    aria-label={'Comment les points sont comptés'}>
                    <FaCircleInfo aria-hidden={'true'} />
                </button>
            </div>

            <Ranking members={members} memberCount={house.memberCount} />

            {scoringVisible && (
                <Modal label={'Comment les points sont comptés'} onClose={() => setScoringVisible(false)}>
                    <Scoring />
                </Modal>
            )}
        </section>
    );
}

function Ranking({members, memberCount}) {
    // Below 1024px the ranking opens compact — rank, name, total — and the seven columns are one tap away. From
    // 1024px they are always shown and this button is hidden.
    const [detailed, setDetailed] = useState(false);

    if (members.length === 0) {
        return <p className={'House__NoMember'}>Aucun membre pour l'instant.</p>;
    }

    return (
        <>
            {/*
              * Everything on one line, as the old Exam Hunter ranking did: the seven scoring columns are narrow and
              * fixed, and their headers are an emoji with the real label kept for screen readers. Written out, the
              * seven names would need more width than the figures they label.
              */}
            <button type={'button'} className={'Button Button--secondary House__DetailToggle'}
                    aria-pressed={detailed} onClick={() => setDetailed(!detailed)}>
                {detailed ? 'Masquer le détail' : 'Détail des points'}
            </button>
            <div className={`House__RankingScroll${detailed ? ' House__RankingScroll--detailed' : ''}`}>
                <TableElement className={'House__Ranking'}>
                    <RowGroupElement className={'House__RankingHead'}>
                        <RowElement>
                            <ColHeaderElement className={'House__Rank'}><span className={'ReaderOnly'}>Rang</span></ColHeaderElement>
                            <ColHeaderElement className={'House__Avatar'}><span className={'ReaderOnly'}>Avatar</span></ColHeaderElement>
                            <ColHeaderElement className={'House__Name'}><span className={'ReaderOnly'}>Joueur</span></ColHeaderElement>
                            {SCORING.map(column => (
                                <ColHeaderElement key={column.key} className={'House__Point'} title={column.label}>
                                    <span className={'ReaderOnly'}>{column.label}</span>{column.emoji}
                                </ColHeaderElement>
                            ))}
                            <ColHeaderElement className={'House__Point House__Adjustment'} title={ADJUSTMENT.label}>
                                <span className={'ReaderOnly'}>{ADJUSTMENT.label}</span>{ADJUSTMENT.emoji}
                            </ColHeaderElement>
                            <ColHeaderElement className={'House__Total'}>Points</ColHeaderElement>
                        </RowElement>
                    </RowGroupElement>
                    <RowGroupElement className={'House__RankingBody'}>
                        {members.map(member => <MemberRow key={member.discordId} member={member} />)}
                    </RowGroupElement>
                </TableElement>
            </div>

            {/*
              * memberCount counts the house's members; this list only holds the ones with a Discord profile row, so
              * it can be the shorter of the two. Saying so beats letting the two numbers quietly disagree.
              */}
            {memberCount > members.length && (
                <p className={'House__Missing'}>
                    {memberCount - members.length} membre{memberCount - members.length > 1 ? 's' : ''} sans profil
                    Discord {memberCount - members.length > 1 ? 'ne sont pas affichés' : "n'est pas affiché"}.
                </p>
            )}
        </>
    );
}

/**
 * One line of the ranking.
 *
 * `rank` is a **competition** rank — equal totals share it and the next one skips, so two players on 17 points are
 * both 1st and the next is 3rd. It is printed as served, never counted off the row's position.
 */
function MemberRow({member}) {
    return (
        <RowElement className={'House__Row'}>
            <CellElement colIndex={1} className={'House__Rank'}>{member.rank}</CellElement>
            <CellElement colIndex={2} className={'House__Avatar'}>
                <Avatar src={member.discordAvatar} size={40} alt={''} hidden={true} />
            </CellElement>
            <CellElement colIndex={3} className={'House__Name'}>{member.discordName ?? member.discordId}</CellElement>
            {SCORING.map((column, index) => (
                <CellElement key={column.key} colIndex={4 + index} className={'House__Point'}>
                    {member.points[column.key]}
                </CellElement>
            ))}
            <CellElement colIndex={11} className={'House__Point House__Adjustment'}>
                {signed(member.points.adjustment ?? 0)}
            </CellElement>
            <CellElement colIndex={12} className={'House__Total'}>{member.points.total}</CellElement>
            <Link to={`/player/${member.discordId}`} />
        </RowElement>
    );
}

/**
 * What the overlay says. It is also the only place the header emoji are mapped back to what they count, and the only
 * place the board coefficient is explained at all, so it is load-bearing rather than decorative — see the SCORING and
 * BOARD_SCALING comments.
 *
 * The last paragraph is the one to keep: a player reading the ranking adds the seven columns of their row, finds more
 * than the Points column, and concludes the site is broken. It is not, and this is where it says so.
 */
function Scoring() {
    return (
        <>
            <ul className={'House__ScoringList NoBulletList'}>
                {SCORING.map(column => (
                    <li key={column.key}>
                        <span className={'House__ScoringEmoji'} aria-hidden={true}>{column.emoji}</span>
                        <span className={'House__ScoringWorth'}>+{column.worth}</span>
                        <span className={'House__ScoringLabel'}>{column.label}</span>
                    </li>
                ))}
            </ul>
            <p>Une partie cumule les lignes qu'elle vérifie : une victoire longue, classée et à égalité contre un
                membre d'une maison adverse compte pour onze points, le maximum.</p>

            <p>Ce total est ensuite divisé selon la taille du goban :</p>
            {/*
              * The same list layout minus the emoji column: the factor takes its place, and since `×1`, `÷2` and `÷4`
              * are all two characters wide the three labels line up on their own, with no rule of their own to add.
              */}
            <ul className={'House__ScoringList NoBulletList'}>
                {BOARD_SCALING.map(board => (
                    <li key={board.size}>
                        <span className={'House__ScoringWorth'}>{board.factor}</span>
                        <span className={'House__ScoringLabel'}>{board.label}</span>
                    </li>
                ))}
            </ul>
            <p>Les autres tailles de Goban ne sont pas prises en compte.</p>

            <p>Chaque colonne affiche le détail des points cumulés avant cette division alors que le total de « Points » final est celui après division.</p>

            <ul className={'House__ScoringList NoBulletList'}>
                <li>
                    <span className={'House__ScoringEmoji'} aria-hidden={true}>{ADJUSTMENT.emoji}</span>
                    <span className={'House__ScoringWorth'}>±</span>
                    <span className={'House__ScoringLabel'}>{ADJUSTMENT.label}</span>
                </li>
            </ul>
            <p>Un administrateur peut aussi donner ou retirer des points, pour un événement ou une pénalité ; chaque
                ajustement est annoncé sur Discord avec sa raison. Ces points ne dépendent d'aucune partie : ils sont
                ajoutés tels quels au total « Points ».</p>
        </>
    );
}
