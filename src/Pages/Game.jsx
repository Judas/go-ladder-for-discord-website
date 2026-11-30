import { useEffect } from "react";
import { useParams, Link } from "react-router-dom";

import Avatar from "../Components/Avatar.jsx";
import Loader from "../Components/Loader.jsx";
import WGOPlayer from "../Components/WGOPlayer.jsx";
import useApi from "../hooks/useApi.js";

import './Game.css';

export default function Game() {
    const params = useParams();

    const { status: gameFetchStatus, data: game } = useApi(`/api/game/${params.gameId}`);

    // Following a game link from halfway down a profile would otherwise land on the goban already scrolled past.
    useEffect(() => { window.scrollTo(0, 0); }, [params.gameId]);

    return (
        <div className={'Game Container'}>
            {gameFetchStatus === 'pending' && <div className={'FlexContainer'}><Loader/></div>}
            {gameFetchStatus === 'error' && <p className={'Error'}>Erreur lors de la récupération de la partie</p>}
            {gameFetchStatus === 'success' && <>
                <h2 className={'ReaderOnly'}>{game.black.discordName} contre {game.white.discordName}</h2>
                <div className={'Game__header'}>
                    <PlayerHeader player={game.black} colour={'black'} />
                    <span className={'Game__Vs'} aria-hidden={'true'}>vs</span>
                    <PlayerHeader player={game.white} colour={'white'} />
                </div>

                <div className={'Game__Goban'}>
                    <WGOPlayer sgf={game.sgf} />
                </div>
            </>}
        </div>
    );
}

function PlayerHeader({player, colour}) {
    return (
        <Link to={`/player/${player.discordId}`} className={`Game__Player Game__Player--${colour}`}>
            <Avatar src={player.discordAvatar} size={40} alt={''}/>
            <span className={'Game__PlayerText'}>
                <span className={'Game__PlayerName'}>
                    <span className={`Game__Stone ${colour}`} aria-hidden={'true'} />
                    <span>{player.discordName}</span>
                </span>
                <span className={'Game__PlayerTier'}>
                    <img width="18" height="18" src={`/shields/shield-${player.tierRank}.svg`} alt={''}/>
                    {player.tierName}
                </span>
            </span>
            <span className={'ReaderOnly'}>{colour === 'black' ? ', noir' : ', blanc'}</span>
        </Link>
    );
}
