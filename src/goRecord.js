/**
 * Reading a game record (a WGo kifu, parsed from the SGF the server sends) into what the game page shows: the length
 * of the main line, the chat, and the game's details in French. Pure — no WGo call, no DOM — so it is tested on its
 * own against kifus the real vendored parser produced.
 *
 * Only the main line is read (first child at every node). OGS records rarely branch, and the page has no way to show
 * a variation anyway.
 */

/** Index of a node on the main line, as WGo's KifuReader counts it in `path.m`: the root is 0. */
export function readRecord(kifu) {
    const comments = [];
    let node = kifu.root;
    let index = 0;
    collect(comments, node, index);

    while (node.children && node.children.length > 0) {
        node = node.children[0];
        index += 1;
        collect(comments, node, index);
    }

    return { length: index, comments, info: readInfo(kifu) };
}

function collect(comments, node, move) {
    if (!node.comment) { return; }
    for (const line of parseComment(node.comment)) {
        comments.push({ move, ...line });
    }
}

/**
 * OGS writes the chat into the SGF as `C[Name: message]`, one line per message, several per node when several
 * people spoke on the same move. A line without that shape is kept whole, with no author — a record from elsewhere
 * can carry a plain comment.
 */
export function parseComment(comment) {
    return comment
        .split('\n')
        .map(line => line.trim())
        .filter(line => line !== '')
        .map(line => {
            const match = /^([^:]{1,40}):\s(.*)$/.exec(line);
            return match ? { author: match[1], text: match[2] } : { author: null, text: line };
        });
}

const RULES = {
    japanese: 'japonaises',
    chinese: 'chinoises',
    korean: 'coréennes',
    aga: 'AGA',
    'new zealand': 'néo-zélandaises',
    ing: 'Ing',
};

/** The game's details, French, each one absent when the record does not carry it. */
export function readInfo(kifu) {
    const info = kifu.info ?? {};
    const komi = info.KM != null && info.KM !== '' ? Number(info.KM) : null;

    return {
        name: info.GN || null,
        date: info.DT || null,
        result: info.RE ? formatResult(info.RE) : null,
        rules: info.RU ? (RULES[info.RU.toLowerCase()] ?? info.RU) : null,
        komi: Number.isFinite(komi) ? formatNumber(komi) : null,
        handicap: info.HA && Number(info.HA) > 1 ? Number(info.HA) : null,
        time: info.TM ? formatTime(Number(info.TM)) : null,
        overtime: info.OT || null,
        size: kifu.size ?? null,
        link: info.PC ? (/https?:\/\/\S+/.exec(info.PC)?.[0] ?? null) : null,
    };
}

/**
 * The SGF result in words. `B+R` resignation, `B+T` time, `B+F` forfeit, `B+12.5` a count; `0`, `Draw` and `Jigo`
 * no winner; `Void` no result. Anything else is returned as written rather than guessed at.
 */
export function formatResult(re) {
    const value = re.trim();
    const lower = value.toLowerCase();
    if (lower === '0' || lower === 'draw' || lower === 'jigo') { return 'Partie nulle'; }
    if (lower === 'void' || lower === '?') { return 'Sans résultat'; }

    const match = /^([BW])\+(.*)$/i.exec(value);
    if (!match) { return value; }

    const winner = match[1].toUpperCase() === 'B' ? 'Noir' : 'Blanc';
    const how = match[2].trim();
    if (how === '') { return `${winner} gagne`; }
    if (/^r(esign)?$/i.test(how)) { return `${winner} gagne par abandon`; }
    if (/^t(ime)?$/i.test(how)) { return `${winner} gagne au temps`; }
    if (/^f(orfeit)?$/i.test(how)) { return `${winner} gagne par forfait`; }
    const points = Number(how);
    if (Number.isFinite(points)) {
        return `${winner} gagne de ${formatNumber(points)} point${points > 1 ? 's' : ''}`;
    }
    return `${winner} gagne (${how})`;
}

/** SGF `TM` is the main time in seconds. */
export function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) { return null; }
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const rest = seconds % 60;
    if (hours > 0) { return minutes > 0 ? `${hours} h ${minutes}` : `${hours} h`; }
    if (minutes > 0) { return rest > 0 ? `${minutes} min ${rest} s` : `${minutes} min`; }
    return `${rest} s`;
}

function formatNumber(value) {
    return String(value).replace('.', ',');
}
