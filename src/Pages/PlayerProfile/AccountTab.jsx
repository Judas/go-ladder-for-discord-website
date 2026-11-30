import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { useAuth, useIsSelf } from '../../auth.js';
import { ensureUserId } from '../../AuthProfile.js';
import TableElement from '../../Components/Table/TableElement.jsx';
import RowGroupElement from '../../Components/Table/RowGroupElement.jsx';
import RowElement from '../../Components/Table/RowElement.jsx';
import ColHeaderElement from '../../Components/Table/ColHeaderElement.jsx';
import CellElement from '../../Components/Table/CellElement.jsx';
import { FGC_RULES } from '../../fgc.js';

import './AccountTab.css';

/**
 * The "Compte" tab: the linked accounts, the FGC validation with its rules on the page rather than behind an icon, and
 * — for an administrator — the purge, set apart in a card of its own because it is the one control with no undo.
 */
export default function AccountTab({player, reload}) {
    const { profile } = useAuth();

    return (
        <div className={'PlayerProfile__Panel'}>
            <section className={'Card'}>
                <h2 className={'CardHeader'}><span>Comptes</span></h2>
                <AccountList player={player} reload={reload} />
            </section>

            <section className={'Card'}>
                <h2 className={'CardHeader'}><span>Validation FGC</span></h2>
                <Stability player={player} />
                <details className={'PlayerProfile__Rules'}>
                    <summary>Quelles parties comptent ?</summary>
                    <FgcRules />
                </details>
            </section>

            {profile?.admin === true && (
                <section className={'Card PlayerProfile__AdminCard'}>
                    <h2 className={'CardHeader'}><span>Administration</span></h2>
                    <PurgePlayer player={player} />
                </section>
            )}
        </div>
    );
}

function AccountList({player, reload}) {
    const { profile, refresh } = useAuth();
    const [accountToUnlink, setAccountToUnlink] = useState(null);
    const [unlinkStatus, setUnlinkStatus] = useState('idle');

    const openUnlinkConfirmation = account => {
        setUnlinkStatus('idle');
        setAccountToUnlink(account);
    };

    const closeUnlinkConfirmation = () => {
        if (unlinkStatus !== 'pending') { setAccountToUnlink(null); }
    };

    const unlinkAccount = async () => {
        if (accountToUnlink == null) { return; }
        setUnlinkStatus('pending');
        try {
            const response = await fetch('/api/admin/unlink', {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json',
                    'X-Gold-Id': ensureUserId(),
                },
                body: JSON.stringify({
                    discordId: player.discordId,
                    account: accountToUnlink.server,
                    accountId: accountToUnlink.id,
                }),
            });

            if (response.ok) {
                setAccountToUnlink(null);
                setUnlinkStatus('idle');
                reload();
                return;
            }

            const status = response.status === 401
                ? 'unauthorized'
                : response.status === 403
                    ? 'forbidden'
                    : response.status === 404
                        ? 'missing'
                        : response.status === 503
                            ? 'unavailable'
                            : 'error';
            setUnlinkStatus(status);
            if (response.status === 403) { await refresh(); }
        } catch {
            setUnlinkStatus('error');
        }
    };

    let accountList;
    if (player.accounts.length === 0) {
        accountList = (<p className={'NoAccount'}>Aucun compte lié</p>);
    } else {
        accountList = (
            <RowGroupElement className={'PlayerProfile__AccountListContent'}>
                {player.accounts.map(account => (
                    <AccountRow
                        key={`${account.server}-${account.id}`}
                        account={account}
                        canUnlink={profile?.admin === true}
                        onUnlink={() => openUnlinkConfirmation(account)}
                    />
                ))}
            </RowGroupElement>
        );
    }

    let addAccount;
    if (useIsSelf(player.discordId)) {
        addAccount = (<Link to={'/link'} className={'Button AddAccount'}>Lier un compte</Link>);
    } else {
        addAccount = (<></>);
    }

    return (
        <>
            <TableElement className={'PlayerProfile__AccountList'}>
                <RowGroupElement className={'ReaderOnly'}>
                    <RowElement>
                        <ColHeaderElement>Serveur</ColHeaderElement>
                        <ColHeaderElement>Pseudo</ColHeaderElement>
                        <ColHeaderElement>Rang</ColHeaderElement>
                        {profile?.admin === true && <ColHeaderElement>Administration</ColHeaderElement>}
                    </RowElement>
                </RowGroupElement>
                {accountList}
                {addAccount}
            </TableElement>
            {accountToUnlink && (
                <UnlinkAccountDialog
                    player={player}
                    account={accountToUnlink}
                    status={unlinkStatus}
                    onCancel={closeUnlinkConfirmation}
                    onConfirm={unlinkAccount}
                />
            )}
        </>
    );
}

function AccountRow({account, canUnlink, onUnlink}) {
    return (
        <RowElement className={'PlayerProfile__AccountItem'}>
            <CellElement className={'PlayerProfile__AccountServer'}>{account.server}</CellElement>
            <CellElement className={'PlayerProfile__AccountPseudo'}>{account.name}</CellElement>
            <CellElement className={'PlayerProfile__AccountRank'}>{account.rank}</CellElement>
            {canUnlink && (
                <CellElement className={'PlayerProfile__AccountAdmin'}>
                    <button type="button" className={'Button Button--danger PlayerProfile__AccountUnlink'} onClick={onUnlink}>
                        Délier
                    </button>
                </CellElement>
            )}
            {account.link && (
                <a href={account.link} target='_blank' rel='noreferrer'
                   aria-label={`Voir le compte ${account.server} ${account.name ?? ''}`.trim()} />
            )}
        </RowElement>
    );
}

const UNLINK_ERRORS = {
    unauthorized: 'Votre session a expiré. Reconnectez-vous avec Discord.',
    forbidden: 'Votre accès administrateur a été retiré.',
    missing: 'Ce compte est déjà délié ou a été remplacé.',
    unavailable: 'Le service Discord est temporairement indisponible.',
    error: 'Impossible de délier ce compte. Réessayez plus tard.',
};

function UnlinkAccountDialog({player, account, status, onCancel, onConfirm}) {
    const pending = status === 'pending';
    const confirmButton = useRef(null);

    useEffect(() => {
        confirmButton.current?.focus();
        const closeOnEscape = event => {
            if (event.key === 'Escape' && !pending) { onCancel(); }
        };
        window.addEventListener('keydown', closeOnEscape);
        return () => window.removeEventListener('keydown', closeOnEscape);
    }, [onCancel, pending]);

    return (
        <div className={'PlayerProfile__UnlinkOverlay'}>
            <div
                className={'PlayerProfile__UnlinkDialog'}
                role="dialog"
                aria-modal="true"
                aria-labelledby="unlink-account-title">
                <h3 id="unlink-account-title">Délier un compte</h3>
                <p>
                    Délier le compte <strong>{account.server}</strong> de <strong>{player.discordName}</strong> ?
                </p>
                <dl>
                    <div><dt>Pseudo</dt><dd>{account.name ?? 'Inconnu'}</dd></div>
                    <div><dt>Identifiant</dt><dd>{account.id}</dd></div>
                </dl>
                {UNLINK_ERRORS[status] && <p className={'Error'} role="alert">{UNLINK_ERRORS[status]}</p>}
                <div className={'PlayerProfile__UnlinkActions'}>
                    <button type="button" onClick={onCancel} disabled={pending}>Annuler</button>
                    <button type="button" onClick={onConfirm} disabled={pending} ref={confirmButton}>
                        {pending ? 'Déliaison…' : 'Confirmer la déliaison'}
                    </button>
                </div>
            </div>
        </div>
    );
}

/**
 * The purge button, at the foot of the ranking card, and the dialog that guards it.
 *
 * Admin-only, read off `profile.admin` exactly as the unlink button is — the server gates the route on the same Discord
 * roles, so this hides a control the visitor could not use anyway rather than being the protection itself.
 *
 * ⚠ It is the one destructive control on the site and there is no undo: it deletes the player's Discord row, their
 * platform links, their rating, their FGC validity, their house membership and points, and their academy. Hence the
 * confirmation step — a misclick here cannot be walked back.
 *
 * What it does NOT delete is worth saying on screen, because the admin's first question is always whether it hurts the
 * opponents: the games and the league matches stay, so anyone this player met keeps the points and the renown they
 * earned against them.
 */
function PurgePlayer({player}) {
    const { profile, refresh } = useAuth();
    const navigate = useNavigate();
    const [confirming, setConfirming] = useState(false);
    const [status, setStatus] = useState('idle');
    const [report, setReport] = useState(null);

    if (profile?.admin !== true) { return null; }

    const open = () => {
        setStatus('idle');
        setReport(null);
        setConfirming(true);
    };

    // A purge in flight must not be dismissed: the request is already gone and closing would hide its outcome.
    const close = () => {
        if (status !== 'pending') { setConfirming(false); }
    };

    // The player no longer exists once this returns, so there is nothing to reload — the profile route would 404.
    // The admin reads the count, then leaves for the roster.
    const done = () => {
        setConfirming(false);
        navigate('/');
    };

    const purge = async () => {
        setStatus('pending');
        try {
            const response = await fetch('/api/admin/purge', {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json',
                    'X-Gold-Id': ensureUserId(),
                },
                body: JSON.stringify({ discordId: player.discordId }),
            });

            if (response.ok) {
                // `deleted` is a table -> row count map; the server exposes no total, so it is summed here.
                const body = await response.json().catch(() => null);
                setReport(body?.deleted ?? {});
                setStatus('done');
                return;
            }

            const failure = response.status === 401
                ? 'unauthorized'
                : response.status === 403
                    ? 'forbidden'
                    : response.status === 400
                        ? 'invalid'
                        : response.status === 503
                            ? 'unavailable'
                            : 'error';
            setStatus(failure);
            if (response.status === 403) { await refresh(); }
        } catch {
            setStatus('error');
        }
    };

    return (
        <div className={'PlayerProfile__PurgeZone'}>
            <p className={'PlayerProfile__PurgeIntro'}>
                Supprime le joueur du classement, définitivement. Ses parties et ses matchs de ligue restent.
            </p>
            <button type={'button'} className={'Button Button--danger PlayerProfile__PurgeButton'} onClick={open}>
                Purger
            </button>
            {confirming && (
                <PurgePlayerDialog
                    player={player}
                    status={status}
                    report={report}
                    onCancel={close}
                    onConfirm={purge}
                    onDone={done}
                />
            )}
        </div>
    );
}

const PURGE_ERRORS = {
    unauthorized: 'Votre session a expiré. Reconnectez-vous avec Discord.',
    forbidden: 'Votre accès administrateur a été retiré.',
    invalid: 'Ce joueur ne peut pas être purgé : identifiant manquant.',
    unavailable: 'Le service Discord est temporairement indisponible.',
    error: 'Impossible de purger ce joueur. Réessayez plus tard.',
};

function PurgePlayerDialog({player, status, report, onCancel, onConfirm, onDone}) {
    const pending = status === 'pending';
    const succeeded = status === 'done';
    const confirmButton = useRef(null);

    useEffect(() => {
        confirmButton.current?.focus();
        const closeOnEscape = event => {
            if (event.key !== 'Escape' || pending) { return; }
            // Escape on the success panel leaves for the roster, like its button: the player is already gone and
            // staying on a profile that no longer exists would only show a fetch error.
            if (succeeded) { onDone(); } else { onCancel(); }
        };
        window.addEventListener('keydown', closeOnEscape);
        return () => window.removeEventListener('keydown', closeOnEscape);
    }, [onCancel, onDone, pending, succeeded]);

    const removed = report ? Object.values(report).reduce((sum, count) => sum + count, 0) : 0;

    return (
        <div className={'PlayerProfile__PurgeOverlay'}>
            <div
                className={'PlayerProfile__PurgeDialog'}
                role="dialog"
                aria-modal="true"
                aria-labelledby="purge-player-title">
                <h3 id="purge-player-title">Purger un joueur</h3>
                {succeeded ? (
                    <>
                        <p className={'Success'} role="status">
                            <strong>{player.discordName}</strong> a été purgé : {removed} ligne(s) supprimée(s).
                        </p>
                        <div className={'PlayerProfile__PurgeActions'}>
                            <button type="button" onClick={onDone} ref={confirmButton}>
                                Retour à la liste
                            </button>
                        </div>
                    </>
                ) : (
                    <>
                        <p>
                            Purger définitivement <strong>{player.discordName}</strong> du classement ?
                        </p>
                        <p className={'PlayerProfile__PurgeWarning'}>
                            Cette action est <strong>irréversible</strong>.
                        </p>
                        <dl>
                            <div>
                                <dt>Supprimé</dt>
                                <dd>Compte Discord, comptes liés, classement, validité FGC, maison et points de
                                    maison, académie de ligue.</dd>
                            </div>
                            <div>
                                <dt>Conservé</dt>
                                <dd>Ses parties et ses matchs de ligue : ses adversaires gardent les points et la
                                    renommée qu&apos;ils ont gagnés contre lui.</dd>
                            </div>
                        </dl>
                        {PURGE_ERRORS[status] && <p className={'Error'} role="alert">{PURGE_ERRORS[status]}</p>}
                        <div className={'PlayerProfile__PurgeActions'}>
                            <button type="button" onClick={onCancel} disabled={pending}>Annuler</button>
                            <button type="button" onClick={onConfirm} disabled={pending} ref={confirmButton}>
                                {pending ? 'Purge…' : 'Confirmer la purge'}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}

/**
 * The two FGC counters, each with a bar towards its threshold.
 *
 * The threshold is only worth printing while it is still a target: "2/4" says what is missing, but once the count is
 * met "5/4" reads like a cap that has been exceeded rather than a condition that is satisfied.
 *
 * The thresholds live in `src/fgc.js` and nowhere else — the server counts the games but applies no rule.
 */
function Stability({player}) {
    return (
        <ul className={'PlayerProfile__Stability NoBulletList'}>
            {FGC_RULES.map(rule => (
                <StabilityItem
                    key={rule.key}
                    count={player[rule.key]}
                    threshold={rule.threshold}
                    gold={rule.gold} />
            ))}
        </ul>
    );
}

function StabilityItem({count, threshold, gold}) {
    const valid = count >= threshold;
    const progress = Math.min(100, Math.round((count / threshold) * 100));

    return (
        <li className={`PlayerProfile__StabilityItem ${valid ? 'valid' : 'invalid'}`}>
            <span className={'PlayerProfile__StabilityText'}>
                Parties{gold && <> <span className={'PlayerProfile__GoldTag'}>GOLD</span></>}
                <span className={'ReaderOnly'}>{valid ? ' : condition remplie' : ' : condition non remplie'}</span>
            </span>
            <span className={'PlayerProfile__StabilityHighlight Numeric'}>{valid ? count : `${count}/${threshold}`}</span>
            <span className={'PlayerProfile__StabilityBar'} style={{'--progress': `${progress}%`}} aria-hidden={'true'} />
        </li>
    );
}

function FgcRules() {
    return (
        <div className={'PlayerProfile__RulesBody'}>
            <p>Pour être valide une partie doit respecter tous ces paramètres :</p>
            <ul>
                <li>Partie classée</li>
                <li>Jouée sur OGS ou KGS</li>
                <li>Datant de moins de 30 jours</li>
                <li>Goban 19x19</li>
                <li>Pas de handicap</li>
                <li>Komi compris entre 6 et 9</li>
            </ul>
            <p>Une partie <span className={'PlayerProfile__GoldTag'}>GOLD</span> est une partie jouée entre 2 joueurs inscrits sur l'échelle.</p>
        </div>
    );
}
