// Adds the jest-dom matchers (toBeInTheDocument, toHaveAttribute, …) to Vitest's expect.
import '@testing-library/jest-dom/vitest';
import { readFileSync } from 'node:fs';

/**
 * Node 24+ ships its own `localStorage` global, which is **undefined** unless the process was started with
 * `--localstorage-file`. Under Vitest the jsdom window *is* globalThis, so that accessor shadows the storage jsdom
 * would otherwise install: `window.localStorage` and a bare `localStorage` are both undefined, and only in tests.
 *
 * src/AuthProfile.js reads and writes a bare `localStorage` on every page load, so without this the whole app throws
 * on render here while working perfectly in a browser. The descriptor is configurable, so redefine it with a plain
 * in-memory Storage — per worker, cleared by whoever needs it clean.
 */
/**
 * WGo is vendored under public/ and loaded by classic <script> tags in index.html, so `window.WGo` does not exist under
 * jsdom unless it is loaded here. It is the **real** library — the same two minified files the site serves — so the
 * game page's tests run WGo's own SGF parser, kifu reader and move logic. Only the board is replaced: it draws on a
 * canvas, which jsdom does not have, and nothing here asserts on pixels.
 *
 * `wgo.min.js` finds its own directory from the last <script> on the page (WGo.DIR), hence the tag added first.
 */
const wgoScript = document.createElement('script');
wgoScript.src = '/wgo/wgo.min.js';
document.head.appendChild(wgoScript);
for (const file of ['wgo.min.js', 'wgo.player.min.js']) {
    (0, eval)(readFileSync(`public/wgo/${file}`, 'utf8'));
}

/** Draws nothing; keeps the markers placed on it (not the stones, which go through `update`) for the tests to read. */
class CanvasFreeBoard {
    constructor(element, config = {}) { this.element = element; this.config = config; this.width = 0; this.objects = []; }
    setSize() {}
    setWidth(width) { this.width = width; }
    removeAllObjects() { this.objects = []; }
    update() {}
    addObject(obj) { for (const one of [].concat(obj)) { this.objects.push(one); } }
    removeObject(obj) {
        for (const one of [].concat(obj)) {
            this.objects = this.objects.filter(o => !(o.x === one.x && o.y === one.y && o.type === one.type));
        }
    }
    addEventListener() {}
}
CanvasFreeBoard.drawHandlers = globalThis.WGo.Board.drawHandlers;
CanvasFreeBoard.themes = globalThis.WGo.Board.themes;
globalThis.WGo.Board = CanvasFreeBoard;

const store = new Map();
Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
        get length() { return store.size; },
        key: index => Array.from(store.keys())[index] ?? null,
        getItem: key => (store.has(String(key)) ? store.get(String(key)) : null),
        setItem: (key, value) => { store.set(String(key), String(value)); },
        removeItem: key => { store.delete(String(key)); },
        clear: () => { store.clear(); },
    },
});
