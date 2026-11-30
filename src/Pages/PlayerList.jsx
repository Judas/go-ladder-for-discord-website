import { useState } from 'react';
import { Link } from 'react-router-dom';

import useApi from '../hooks/useApi.js';
import { isFgcValid } from '../fgc.js';

import TableElement from "../Components/Table/TableElement.jsx";
import RowGroupElement from "../Components/Table/RowGroupElement.jsx";
import RowElement from "../Components/Table/RowElement.jsx";
import ColHeaderElement from "../Components/Table/ColHeaderElement.jsx";
import CellElement from "../Components/Table/CellElement.jsx";
import Loader from "../Components/Loader.jsx";
import Avatar from "../Components/Avatar.jsx";
import Crest from "../Components/Crest.jsx";

import './PlayerList.css'

export default function PlayerList() {
    const { status: playerFetchStatus, data } = useApi('/api/players');

    const [searchString, setSearchString] = useState('')
    const [validOnly, setValidOnly] = useState(false)

    // Valid filter toggle
    const toggleValidOnly = () => { setValidOnly(!validOnly); };

    // Unrated players are not on the ladder, so they are not on the list.
    const players = (data ?? []).filter(player => player.rating > 0);

    // Both filters are derived at render rather than mirrored into state by an effect. The effect version ran the
    // search against whatever `players` held when the search string changed, so a search typed while the list was
    // still loading returned nothing until the next keystroke.
    const basePlayers = validOnly ? players.filter(isFgcValid) : players;
    const visiblePlayers = searchString ? basePlayers.filter(player => matches(player, searchString)) : basePlayers;
    const noResults = searchString !== '' && visiblePlayers.length === 0;

    return (
        <section className={'PlayerList Container'}>
            <h2 className={'PageTitle'}>Joueurs</h2>
            <div className={'PlayerList__Filters'}>
                <div className={'SearchWidget'}>
                    <label className="ReaderOnly" htmlFor={'search'}>Recherchez un joueur</label>
                    <input
                        id={'search'}
                        type="search"
                        placeholder='Rechercher un joueur'
                        onChange={(event) => setSearchString(event.target.value)}
                        className={'SearchWidget__input'}/>
                </div>
                <label className={`ValidWidget${validOnly ? ' checked' : ''}`}>
                    <input type="checkbox" checked={validOnly} onChange={toggleValidOnly}/>
                    <span>Valide FGC</span>
                </label>
            </div>
            <TableElement className={'PlayerList__Table'}>
                <RowGroupElement className={'PlayerList__THead'}>
                    <RowElement>
                        <ColHeaderElement className={'PlayerList__Avatar'}><span className={'ReaderOnly'}>Avatar</span></ColHeaderElement>
                        <ColHeaderElement className={'PlayerList__Name'}>Joueur</ColHeaderElement>
                        <ColHeaderElement className={'PlayerList__House'}><span className={'ReaderOnly'}>Maison</span></ColHeaderElement>
                        <ColHeaderElement className={'PlayerList__Tier'}>Division</ColHeaderElement>
                        <ColHeaderElement className={'PlayerList__Rating'}>Cote</ColHeaderElement>
                        <ColHeaderElement className={'PlayerList__Fgc'}>FGC</ColHeaderElement>
                    </RowElement>
                </RowGroupElement>
                <RowGroupElement className={'PlayerList__TBody'}>
                    {playerFetchStatus === 'pending' && <Loader/>}
                    {playerFetchStatus === 'error' && <p className={'ErrorRow'}>Erreur lors de la récupération des joueurs</p>}
                    {playerFetchStatus === 'success' && (
                        noResults
                            ? <p className={'ErrorRow'}>Aucun résultat</p>
                            : visiblePlayers.map(player => <PlayerRow key={player.discordId} player={player} />)
                    )}
                </RowGroupElement>
            </TableElement>
        </section>
    );
}

/**
 * One player: two lines on a phone (name and house, then division; rating and FGC on the right), one line from
 * 640px. The row is a link to the profile through the stretched `<Link>` at its end.
 */
function PlayerRow({player}) {
    const valid = isFgcValid(player);

    return (
        <RowElement className={'PlayerList__Row'}>
            <CellElement colIndex={1} className={'PlayerList__Avatar'}>
                <Avatar size={40} src={player.discordAvatar} alt={''} />
            </CellElement>
            <CellElement colIndex={2} className={'PlayerList__Name'}>{player.discordName}</CellElement>
            {/*
              * `crest` is the list's own field — three fields for a badge. The profile route serves the full `house`
              * block instead, which is null here and would be far too heavy repeated down a roster.
              */}
            <CellElement colIndex={3} className={'PlayerList__House'}>
                {player.crest && <Crest slug={player.crest.slug} name={player.crest.name} size={24} small={true} />}
            </CellElement>
            <CellElement colIndex={4} className={'PlayerList__Tier'}>
                <img width="20" height="20" src={`/shields/shield-${player.tierRank}.svg`} alt={''}/>
                <span>{player.tierName}</span>
            </CellElement>
            <CellElement colIndex={5} className={'PlayerList__Rating Numeric'}>{Math.round(player.rating)}</CellElement>
            <CellElement colIndex={6} className={`PlayerList__Fgc ${valid ? 'valid' : 'invalid'}`}>
                <span aria-hidden={'true'}>{valid ? '✓' : '—'}</span>
                <span className={'ReaderOnly'}>{valid ? 'Valide FGC' : 'Non valide FGC'}</span>
            </CellElement>
            <Link to={`/player/${player.discordId}`} aria-label={`Profil de ${player.discordName}`} />
        </RowElement>
    );
}

/**
 * Matches on the Discord name or on any linked account's name.
 *
 * Every field of an account is nullable on the API side (ApiPlayerAccount), and `accounts` itself can be absent, so
 * the guards are not decoration: one account with no name used to take the whole search down.
 */
function matches(player, search) {
    const needle = search.toLowerCase();
    const names = [player.discordName, ...(player.accounts ?? []).map(account => account.name)];
    return names.some(name => name?.toLowerCase().includes(needle));
}
