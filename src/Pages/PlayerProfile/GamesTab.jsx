import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FaCircleQuestion } from 'react-icons/fa6';

import Avatar, { Silhouette } from '../../Components/Avatar.jsx';
import Crest from '../../Components/Crest.jsx';
import Modal from '../../Components/Modal.jsx';
import TableElement from '../../Components/Table/TableElement.jsx';
import RowGroupElement from '../../Components/Table/RowGroupElement.jsx';
import RowElement from '../../Components/Table/RowElement.jsx';
import ColHeaderElement from '../../Components/Table/ColHeaderElement.jsx';
import CellElement from '../../Components/Table/CellElement.jsx';

import './GamesTab.css';

/**
 * How many games the list shows before it asks. A busy player has a hundred in the 32 days the server keeps. Ten now
 * that the list has a tab to itself; it was five when it shared a column with four other cards.
 */
export const GAMES_SHOWN = 10;

/** The "Parties" tab: the recent games card, with the ? in its header that opens the legend of the tags and the points. */
export default function GamesTab({player}) {
    const [legendVisible, setLegendVisible] = useState(false);

    return (
        <section className={'Card PlayerProfile__GamesCard'}>
            <h2 className={'CardHeader'}>
                <span>Parties récentes</span>
                <button type={'button'} className={'IconButton PlayerProfile__LegendButton'} aria-label={'Légende des parties'}
                        onClick={() => setLegendVisible(true)}>
                    <FaCircleQuestion aria-hidden={'true'} />
                </button>
            </h2>
            <GameList player={player} />
            {legendVisible && (
                <Modal label={'Légende des parties'} onClose={() => setLegendVisible(false)}>
                    <GameLegend />
                </Modal>
            )}
        </section>
    );
}

function GameLegend() {
    return (
        <>
            <h2>Légende</h2>
            <ul>
                <li><span>FGC</span> : partie qui compte pour la validation FGC.</li>
                <li><strong>+N</strong> : points rapportés à sa maison par la partie.</li>
                <li>Un adversaire <em>hors communauté</em> n&apos;est pas inscrit sur l&apos;échelle</li>
            </ul>
        </>
    );
}

/**
 * Every finished game the server keeps for the player, GOLD or not, from `recentGames`.
 *
 * Each row carries what the server decided about it, and nothing here re-derives any of it: `fgc` (counts towards the validation, from the same view as the counters), `replayable` (the game page can show
 * it — not every GOLD game, FOX ones are not on it) and `housePoints` (the stored, already scaled total).
 *
 * ⚠ The server's JSON omits null fields, so an outsider's opponent has no `discordId` key at all and an unscored game
 * no `housePoints`: test them with `== null`, never `=== null`.
 */
function GameList({player}) {
    const [expanded, setExpanded] = useState(false);
    const games = player.recentGames ?? [];

    if (games.length === 0) {
        return <p className={'NoGame'}>Aucune partie récente</p>;
    }

    const shown = expanded ? games : games.slice(0, GAMES_SHOWN);

    return (
        <>
            <TableElement className={'PlayerProfile__GameList'}>
                <RowGroupElement className={'ReaderOnly'}>
                    <RowElement>
                        <ColHeaderElement>Date</ColHeaderElement>
                        <ColHeaderElement>Résultat</ColHeaderElement>
                        <ColHeaderElement>Avatar adversaire</ColHeaderElement>
                        <ColHeaderElement>Nom adversaire</ColHeaderElement>
                        <ColHeaderElement>Maison adversaire</ColHeaderElement>
                        <ColHeaderElement>Niveau adversaire</ColHeaderElement>
                        <ColHeaderElement>Validation</ColHeaderElement>
                        <ColHeaderElement>Points de maison</ColHeaderElement>
                    </RowElement>
                </RowGroupElement>
                <RowGroupElement className={'PlayerProfile__GameListContent'}>
                    {shown.map(game => <GameRow key={game.goldId} game={game} />)}
                </RowGroupElement>
            </TableElement>
            {games.length > GAMES_SHOWN && (
                <button type="button" className={'PlayerProfile__GameMore'} onClick={() => setExpanded(!expanded)}>
                    {expanded ? 'Afficher moins' : `Afficher les ${games.length} parties`}
                </button>
            )}
        </>
    );
}

const RESULT_LABELS = { victory: 'Victoire', defeat: 'Défaite', draw: 'Partie nulle' };

function GameRow({game}) {
    const {opponent} = game;
    const mainIsBlack = game.color === 'black';
    const mainResult = game.result === "jigo" ? 'draw' :
                    (mainIsBlack && game.result === "black") || (!mainIsBlack && game.result === "white") ? 'victory' :
                    'defeat';
    const member = opponent.discordId != null;
    const name = member ? opponent.discordName : opponent.name;
    // The site's own replay page first; failing that, the game's page on OGS. KGS and FOX have neither: no link.
    const external = !game.replayable && game.link != null;

    return (
        <RowElement className={`PlayerProfile__GameItem ${game.replayable || external ? 'PlayerProfile__GameItem--linked' : ''}`}>
            <CellElement className={'PlayerProfile__GameDate'}>{game.date}</CellElement>
            <CellElement className={'PlayerProfile__GameResult'}>
                <span className={mainResult} />
                <span className={'ReaderOnly'}>{RESULT_LABELS[mainResult]}</span>
            </CellElement>
            <CellElement className={'PlayerProfile__GameAvatar'}>
                {member
                    ? <Avatar size={36} src={opponent.discordAvatar} alt={`avatar ${name}`} className={'PlayerProfile__GameAvatarPicture'}/>
                    : <Silhouette size={36} />}
            </CellElement>
            <CellElement className={'PlayerProfile__GameName'}>
                <span>{name}</span>
                <span className={'PlayerProfile__GamePlatform'}>
                    {game.platform}
                    {!member && <> · <em>hors communauté</em></>}
                </span>
            </CellElement>
            <CellElement className={'PlayerProfile__GameHouse'}>
                {/* The house they are in today, as on the players list — not necessarily the one they played for. */}
                {opponent.crest != null && (
                    <Crest slug={opponent.crest.slug} name={opponent.crest.name} size={20} small={true} />
                )}
            </CellElement>
            <CellElement className={'PlayerProfile__GameTier'}>
                {opponent.tierRank != null
                    ? <>
                        <img width="32" height="32" src={`/shields/shield-${opponent.tierRank}.svg`} alt={opponent.tierName}/>
                        <p className={'PlayerProfile__GameTierName'}>{opponent.tierName}</p>
                    </>
                    // An outsider, or a member the ladder has not rated yet: the rank their server gave them.
                    : <p className={'PlayerProfile__GameRank'}>{opponent.rank}</p>}
            </CellElement>
            <CellElement className={'PlayerProfile__GameTags'}>
                {game.fgc && <span className={'PlayerProfile__GameTag'} title={'Compte pour la validation FGC'}>FGC</span>}
                {game.fgc && <span className={'ReaderOnly'}>compte pour la validation FGC</span>}
            </CellElement>
            <CellElement className={'PlayerProfile__GamePoints'}>
                <HousePoints points={game.housePoints} />
            </CellElement>
            {game.replayable && <Link to={`/game/${game.goldId}`} aria-label={'Voir la partie'} />}
            {external && (
                <a href={game.link} target={'_blank'} rel={'noopener noreferrer'}
                   aria-label={`Voir la partie sur ${game.platform}`} />
            )}
        </RowElement>
    );
}

/**
 * The house points a game earned, printed as the server stored them: never recomputed, and never added up here —
 * `total` already holds the board-size division. Null is a game that was never scored, which is not the same as zero.
 */
function HousePoints({points}) {
    if (points == null) {
        return (
            <>
                <span className={'PlayerProfile__GamePointsNone'} aria-hidden={'true'}>—</span>
                <span className={'ReaderOnly'}>aucun point de maison</span>
            </>
        );
    }
    const text = points > 0 ? `+${points}` : points < 0 ? `−${Math.abs(points)}` : '0';
    const tone = points > 0 ? 'positive' : points < 0 ? 'negative' : 'zero';
    return (
        <>
            <span className={`PlayerProfile__GamePointsValue ${tone}`}>{text}</span>
            <span className={'PlayerProfile__GamePointsUnit'} aria-hidden={'true'}>pts</span>
            <span className={'ReaderOnly'}>points de maison</span>
        </>
    );
}
