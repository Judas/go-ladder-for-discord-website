/**
 * POSTs `body` to `path`, and rejects with the status code so a caller can tell 403 from 409.
 *
 * No response is parsed: these routes answer 204 with nothing, or a body the site does not need — the profile
 * refetch is what shows the result.
 */
export function post(path, body) {
    return fetch(path, {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    }).then(res => {
        if (!res.ok) { throw res.status; }
    });
}

