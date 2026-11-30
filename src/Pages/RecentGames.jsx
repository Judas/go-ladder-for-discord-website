import { Link } from "react-router-dom";

import Loader from "../Components/Loader.jsx";
import Avatar from "../Components/Avatar.jsx";
import GoPreview from "../Components/GoPreview.jsx";
import useApi from "../hooks/useApi.js";

import './RecentGames.css';

/** The last games played between ladder members, from `/api/games`. A section of the games page, under the live games. */
export default function RecentGames() {
    const { status, data } = useApi("/api/games");

    return (
        <section className={'RecentGames Container'} aria-label={'Parties récentes'}>
            <h3 className={'SectionTitle'}>Parties récentes</h3>
            <RecentGamesBody status={status} games={data ?? []} />
        </section>
    );
}

function RecentGamesBody({ status, games }) {
    switch (status) {
        case 'success': return (
            <ul className={'RecentGames__list NoBulletList'}>
                {games.map(game => (
                    <li key={game.goldId}><GameCard game={game}/></li>
                ))}
            </ul>
        );
        case 'pending': return <div className={'FlexContainer'}><Loader/></div>;
        case 'error':
        default:
            return <p className={'Error'}>Erreur lors de la récupération des parties</p>;
    }
}

/**
 * One game, as a compact card: the two players, their tier, who won, and a thumbnail of the board at move 40. The whole card leads to the game page.
 *
 * Before the UI rework each card embedded a full WGo player, controls included, which made the page about 9 000px
 * tall on a phone. The thumbnail is a fixed small board with nothing to operate (see Components/GoPreview.jsx);
 * replaying stays on the game page.
 */
function GameCard({game}) {
    return (
        <article className={'GameCard'}>
            <Side player={game.black} colour={'black'} won={game.result === 'black'} />
            <Side player={game.white} colour={'white'} won={game.result === 'white'} />
            <GoPreview sgf={game.sgf} className={'GameCard__board'} />
            <Link to={`/game/${game.goldId}`} className={'GameCard__link'}>
                <span className={'ReaderOnly'}>Voir la partie {game.black.discordName} contre {game.white.discordName}</span>
            </Link>
        </article>
    );
}

function Side({player, colour, won}) {
    return (
        <div className={`GameCard__side GameCard__side--${colour}${won ? ' winner' : ''}`}>
            <Avatar src={player.discordAvatar} size={36} alt={''} className={'GameCard__avatar'}/>
            <p className={'GameCard__player'}>
                <span className={`GameCard__stone ${colour}`} aria-hidden={'true'} />
                <span className={'GameCard__name'}>{player.discordName}</span>
                {won && <span className={'GameCard__won'}><span aria-hidden={'true'}>✓</span><span className={'ReaderOnly'}> vainqueur</span></span>}
            </p>
            <p className={'GameCard__tier'}>{player.tierName}</p>
        </div>
    );
}
