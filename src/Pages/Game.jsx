import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";

import Avatar from "../Components/Avatar.jsx";
import Loader from "../Components/Loader.jsx";
import useApi from "../hooks/useApi.js";
import useGoReplay from "../hooks/useGoReplay.js";
import { BOARD_STYLES, DEFAULT_BOARD_STYLE } from "../goBoardStyles.js";

import './Game.css';

/**
 * A game, replayed. The board is WGo's (see hooks/useGoReplay.js); everything around it is the site's own: the
 * scoreboard, one control bar with a scrubber, what was said at the current move, and the full chat and the game's
 * details. On a phone those two are behind a switch; from 1024px they sit in a column beside the board.
 */
export default function Game() {
    const params = useParams();
    const { status, data: game } = useApi(`/api/game/${params.gameId}`);

    // Following a game link from halfway down a profile would otherwise land on the goban already scrolled past.
    useEffect(() => { window.scrollTo(0, 0); }, [params.gameId]);

    return (
        <div className={'Game Container'}>
            {status === 'pending' && <div className={'FlexContainer'}><Loader/></div>}
            {status === 'error' && <p className={'Error'}>Erreur lors de la récupération de la partie</p>}
            {status === 'success' && <Replay game={game} />}
        </div>
    );
}

/** The chosen board look is a per-browser preference: remembered when storage allows it, never required. */
const STYLE_KEY = 'gold_board_style';

function readStoredStyle() {
    try {
        const stored = localStorage.getItem(STYLE_KEY);
        return stored && BOARD_STYLES[stored] ? stored : DEFAULT_BOARD_STYLE;
    } catch {
        return DEFAULT_BOARD_STYLE;
    }
}

function Replay({game}) {
    const [boardStyle, setBoardStyle] = useState(readStoredStyle);
    const { boardRef, state, controls } = useGoReplay(game.sgf, boardStyle);

    const chooseStyle = key => {
        setBoardStyle(key);
        try { localStorage.setItem(STYLE_KEY, key); } catch { /* private window: the choice lasts the visit */ }
    };
    const [panel, setPanel] = useState('chat');

    useReplayKeys(controls);

    const record = state?.record;
    const atEnd = record != null && state.move >= record.length;
    const here = record?.comments.filter(comment => comment.move === state.move) ?? [];

    return (
        <>
            <h2 className={'ReaderOnly'}>{game.black.discordName} contre {game.white.discordName}</h2>

            <div className={'Game__Layout'}>
                <div className={'Game__Score'}>
                    <Side player={game.black} colour={'black'} won={game.result === 'black'}
                          captures={state?.captures?.black} toPlay={!atEnd && state?.turn === 'black'} />
                    <Side player={game.white} colour={'white'} won={game.result === 'white'}
                          captures={state?.captures?.white} toPlay={!atEnd && state?.turn === 'white'} />
                </div>

                {/* The board and its controls are one column: beside the panels from 1024px, it must not stretch to
                    their height. */}
                <div className={'Game__Stage'}>
                    <div className={'Game__Board'} ref={boardRef} aria-label={'Goban'} role={'img'} />

                    {state?.error
                        ? <p className={'Error Game__BoardError'}>Le fichier de cette partie n'a pas pu être lu.</p>
                        : record && <Controls state={state} length={record.length} controls={controls} atEnd={atEnd} />}
                </div>

                {record && (
                    <div className={'Game__Now'} aria-live={'polite'}>
                        {atEnd && record.info.result && <p className={'Game__Result'}>{record.info.result}</p>}
                        {state.lastMove?.pass && (
                            <p className={'Game__Pass'}>{state.lastMove.colour === 'black' ? 'Noir' : 'Blanc'} passe.</p>
                        )}
                        {here.length > 0
                            ? here.map((line, index) => <ChatLine key={index} line={line} />)
                            : !atEnd && !state.lastMove?.pass && <p className={'Game__Quiet'}>Aucun message à ce coup.</p>}
                    </div>
                )}

                {record && (
                    <div className={'Game__Panels'}>
                        <div className={'Game__Switch'} role={'group'} aria-label={'Afficher'}>
                            <button type={'button'} aria-pressed={panel === 'chat'} aria-controls={'game-chat'}
                                    onClick={() => setPanel('chat')}>
                                Discussion <span className={'Game__Count Numeric'}>{record.comments.length}</span>
                            </button>
                            <button type={'button'} aria-pressed={panel === 'info'} aria-controls={'game-info'}
                                    onClick={() => setPanel('info')}>
                                Infos
                            </button>
                        </div>

                        <section id={'game-chat'} className={`Card Game__Panel${panel === 'chat' ? ' is-active' : ''}`}
                                 aria-labelledby={'game-chat-title'}>
                            <h3 id={'game-chat-title'} className={'CardHeader'}><span>Discussion</span></h3>
                            <Chat comments={record.comments} move={state.move} goTo={controls.goTo} />
                        </section>

                        <section id={'game-info'} className={`Card Game__Panel${panel === 'info' ? ' is-active' : ''}`}
                                 aria-labelledby={'game-info-title'}>
                            <h3 id={'game-info-title'} className={'CardHeader'}><span>Infos</span></h3>
                            <Info info={record.info} />
                            <StylePicker value={boardStyle} onChange={chooseStyle} />
                        </section>
                    </div>
                )}
            </div>
        </>
    );
}

/** Arrow keys step, Home and End jump — except while typing, or on the scrubber, which handles its own arrows. */
function useReplayKeys(controls) {
    useEffect(() => {
        const onKeyDown = event => {
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) { return; }
            if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) { return; }
            const action = { ArrowLeft: 'previous', ArrowRight: 'next', Home: 'first', End: 'last' }[event.key];
            if (!action) { return; }
            event.preventDefault();
            controls[action]();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [controls]);
}

function Side({player, colour, won, captures, toPlay}) {
    return (
        <div className={`Game__Side Game__Side--${colour}${toPlay ? ' to-play' : ''}`}>
            <Avatar src={player.discordAvatar} size={36} alt={''}/>
            <Link to={`/player/${player.discordId}`} className={'Game__SideName'}>
                <span className={`Game__Stone ${colour}`} aria-hidden={'true'} />
                <span className={'Game__SideNameText'}>{player.discordName}</span>
                {won && <span className={'Game__Won'}><span aria-hidden={'true'}>✓</span><span className={'ReaderOnly'}> vainqueur</span></span>}
            </Link>
            <span className={'Game__SideTier'}>{player.tierName}</span>
            <span className={'Game__Captures Numeric'}>
                {captures ?? 0}
                <small>prise{(captures ?? 0) > 1 ? 's' : ''}</small>
            </span>
            {toPlay && <span className={'ReaderOnly'}>, au trait</span>}
        </div>
    );
}

const ICONS = {
    first: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2v14H6zM20 5v14L9 12z" fill="currentColor"/></svg>,
    previous: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 5v14L6 12z" fill="currentColor"/></svg>,
    next: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14l11-7z" fill="currentColor"/></svg>,
    last: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 5h2v14h-2zM4 5v14l11-7z" fill="currentColor"/></svg>,
};

function Controls({state, length, controls, atEnd}) {
    const atStart = state.move <= 0;

    return (
        <div className={'Game__Controls'}>
            <button type={'button'} className={'Game__Control'} aria-label={'Début de la partie'}
                    disabled={atStart} onClick={controls.first}>{ICONS.first}</button>
            <button type={'button'} className={'Game__Control'} aria-label={'Coup précédent'}
                    disabled={atStart} onClick={controls.previous}>{ICONS.previous}</button>

            <div className={'Game__Scrub'}>
                <input type={'range'} min={0} max={length} value={state.move} aria-label={'Coup'}
                       aria-valuetext={`Coup ${state.move} sur ${length}`}
                       onChange={event => controls.goTo(Number(event.target.value))} />
                <p className={'Game__Position Numeric'}>
                    <span>Coup <b>{state.move}</b> / {length}</span>
                    <span>{atEnd ? 'Fin de partie' : state.turn === 'black' ? 'Noir joue' : 'Blanc joue'}</span>
                </p>
            </div>

            <button type={'button'} className={'Game__Control Game__Control--main'} aria-label={'Coup suivant'}
                    disabled={atEnd} onClick={controls.next}>{ICONS.next}</button>
            <button type={'button'} className={'Game__Control'} aria-label={'Fin de la partie'}
                    disabled={atEnd} onClick={controls.last}>{ICONS.last}</button>
        </div>
    );
}

function ChatLine({line}) {
    return (
        <p className={'Game__Line'}>
            {line.author && <span className={'Game__Author'}>{line.author}</span>}
            {line.text}
        </p>
    );
}

/** The whole chat, each message a way to its move. The current move's messages are marked. */
function Chat({comments, move, goTo}) {
    if (comments.length === 0) {
        return <p className={'Game__Empty'}>Aucun message dans cette partie.</p>;
    }

    return (
        <ol className={'Game__Chat NoBulletList'}>
            {comments.map((line, index) => (
                <li key={index}>
                    <button type={'button'} className={`Game__ChatItem${line.move === move ? ' current' : ''}`}
                            aria-current={line.move === move ? 'step' : undefined}
                            aria-label={`Coup ${line.move} : ${line.author ? `${line.author}, ` : ''}${line.text}`}
                            onClick={() => goTo(line.move)}>
                        <span className={'Game__ChatMove Numeric'} aria-hidden={'true'}>{line.move}</span>
                        <span aria-hidden={'true'}>
                            {line.author && <span className={'Game__Author'}>{line.author}</span>}
                            {line.text}
                        </span>
                    </button>
                </li>
            ))}
        </ol>
    );
}

function Info({info}) {
    const rows = [
        ['Résultat', info.result],
        ['Partie', info.name],
        ['Date', info.date],
        ['Règles', info.rules && (info.komi ? `${info.rules} · komi ${info.komi}` : info.rules)],
        ['Komi', !info.rules && info.komi],
        ['Handicap', info.handicap && `${info.handicap} pierres`],
        ['Cadence', info.time && (info.overtime ? `${info.time} + ${info.overtime}` : info.time)],
        ['Goban', info.size && `${info.size}×${info.size}`],
    ].filter(([, value]) => value);

    return (
        <>
            <dl className={'Game__Info'}>
                {rows.map(([label, value]) => (
                    <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                    </div>
                ))}
            </dl>
            {info.link && (
                <a className={'Button Button--secondary Game__External'} href={info.link} target={'_blank'} rel={'noopener noreferrer'}>
                    {info.link.includes('online-go.com') ? 'Voir sur OGS' : 'Voir la partie en ligne'} ↗
                </a>
            )}
        </>
    );
}

/** One button per entry of BOARD_STYLES: a new style appears here without touching this page. */
function StylePicker({value, onChange}) {
    return (
        <div className={'Game__Style'} role={'group'} aria-labelledby={'game-style-label'}>
            <span id={'game-style-label'} className={'Game__StyleLabel'}>Goban</span>
            <div className={'Game__StyleOptions'}>
                {Object.entries(BOARD_STYLES).map(([key, style]) => (
                    <button key={key} type={'button'} aria-pressed={value === key} onClick={() => onChange(key)}
                            className={`Game__StyleOption Game__StyleOption--${key}`}>
                        <span className={'Game__StyleSwatch'} aria-hidden={'true'} />
                        {style.label}
                    </button>
                ))}
            </div>
        </div>
    );
}
