import { useState } from 'react';

import { post } from './post.js';

/**
 * A button that POSTs and then makes the page read itself again.
 *
 * The refetch is the point: the profile is what says whether the player is in a house, so nothing else would show
 * the result of a join. `useApi` cannot serve this — it is a GET hook — so the request is written out here.
 *
 * `className` is what lets the house buttons of the affinity bilan be dressed in their house's colour without a second
 * copy of the POST-and-refetch dance; `hint` is optional because that bilan carries one hint for the four of them.
 */
export function Action({path, body, label, hint, reload, className}) {
    const [state, setState] = useState('idle');

    const submit = () => {
        setState('pending');
        post(path, body)
            .then(() => {
                setState('idle');
                reload();
            })
            .catch(status => setState(status === 403 ? 'forbidden' : status === 409 ? 'conflict' : 'error'));
    };

    return (
        <div className={`PlayerProfile__Action ${className ?? ''}`}>
            <button type={'button'} className={'Button PlayerProfile__ActionButton'} onClick={submit} disabled={state === 'pending'}>
                {state === 'pending' ? 'En cours…' : label}
            </button>
            {hint && <p className={'PlayerProfile__ActionHint'}>{hint}</p>}
            {state === 'forbidden' && <p className={'Error'}>Ce n'est pas la période pour ça.</p>}
            {state === 'conflict' && <p className={'Error'}>C'est déjà fait.</p>}
            {state === 'error' && <p className={'Error'}>L'inscription a échoué. Vérifiez qu'un compte est bien lié.</p>}
        </div>
    );
}
