const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
function harness(native = true) {
    const slots = [], effects = [], cleanups = [], documentEvents = new Map(), windowEvents = new Map(), sent = [], times = [];
    let cursor = 0, playbackAllowed = true;
    const document = { fullscreenEnabled: native, fullscreenElement: null, body: { style: { overflow: 'auto' } }, addEventListener: (name, fn) => documentEvents.set(name, fn), removeEventListener: name => documentEvents.delete(name) };
    const wrapper = { requestFullscreen: async () => { document.fullscreenElement = wrapper; documentEvents.get('fullscreenchange')(); } };
    document.exitFullscreen = async () => { document.fullscreenElement = null; documentEvents.get('fullscreenchange')(); };
    const frameWindow = { postMessage: (...args) => sent.push(args) };
    const window = { addEventListener: (name, fn) => windowEvents.set(name, fn), removeEventListener: name => windowEvents.delete(name) };
    const react = {
        useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
        useCallback(fn, deps) { const i = cursor++; if (!slots[i] || deps.some((v, j) => v !== slots[i].deps[j])) slots[i] = { fn, deps }; return slots[i].fn; },
        useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], value => { slots[i] = value; }]; },
        useId() { const i = cursor++; if (!(i in slots)) slots[i] = `pk-test-id-${i}`; return slots[i]; },
        useEffect(fn, deps) { const i = cursor++; if (!slots[i] || deps.some((v, j) => v !== slots[i][j])) { slots[i] = deps; effects.push(() => { cleanups[i]?.(); cleanups[i] = fn(); }); } },
    };
    const exports = {};
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/components/ui/bunny-embed-player.tsx'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports, window, document, URL, require(name) {
        if (name === 'react') return react;
        // Session lock integration: an active session that never locks during these tests.
        if (name === '@/lib/session-security') return { reportVideoFrame() {}, stopSessionVideo() {}, securitySnapshot: () => ({ status: 'active' }) };
        if (name === './use-protected-video-watermark') return { useProtectedVideoWatermark: () => ({ blocked: false, canPlay: () => playbackAllowed, recover() {} }), WatermarkRecovery: 'WatermarkRecovery' };
        if (name === '@/lib/protected-video-deterrents') {
            const exports = {};
            vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/lib/protected-video-deterrents.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports });
            return exports;
        }
        if (name === 'react/jsx-runtime') return require(name);
        if (name === '@/lib/utils') return { cn: (...values) => values.filter(Boolean).join(' ') };
        if (name.endsWith('.module.css')) return { default: { player: 'player', expanded: 'expanded', watermark: 'watermark', fullscreen: 'fullscreen' }, __esModule: true };
        if (name === 'next/image') return { default: 'Image', __esModule: true };
        return new Proxy({}, { get: (_, key) => String(key) });
    } });
    const src = 'https://iframe.mediadelivery.net/embed/1/video?token=secret-test-token&expires=123&autoplay=false';
    function find(tree, predicate) { if (Array.isArray(tree)) { for (const child of tree) { const found = find(child, predicate); if (found) return found; } } else if (tree && typeof tree === 'object') { if (predicate(tree)) return tree; return find(tree.props?.children, predicate); } }
    function render() { cursor = 0; const tree = exports.BunnyEmbedPlayer({ src, title: 'Test lesson', onTimeUpdate: (...args) => times.push(args) }); find(tree, el => el.props?.className === 'player' || el.props?.className === 'player expanded').props.ref.current = wrapper; find(tree, el => el.type === 'iframe').props.ref.current = { contentWindow: frameWindow }; effects.splice(0).forEach(fn => fn()); return tree; }
    return { render, find, document, windowEvents, frameWindow, sent, times, wrapper, src, inlineUrl: exports.inlineBunnyEmbedUrl, setPlaybackAllowed: value => { playbackAllowed = value; }, cleanup: () => cleanups.forEach(fn => fn?.()) };
}
test('uses the existing logo and preserves signed credentials, PiP and inline playback', () => {
    const h = harness(), tree = h.render();
    assert.equal(h.find(tree, el => el.type === 'Image').props.src, '/brand/phantom-king-crown.png');
    const iframe = h.find(tree, el => el.type === 'iframe');
    const original = new URL(h.src), branded = new URL(iframe.props.src);
    for (const [key, value] of original.searchParams) assert.equal(branded.searchParams.get(key), value);
    assert.equal(branded.searchParams.get('playsinline'), 'true');
    assert.match(iframe.props.allow, /picture-in-picture/);
    assert.match(iframe.props.allow, /fullscreen 'none'/);
    h.cleanup();
});
test('fullscreen targets the shared logo container and keeps the iframe source intact', async () => {
    const h = harness(), before = h.render();
    await h.find(before, el => el.type === 'button').props.onClick();
    assert.equal(h.document.fullscreenElement, h.wrapper);
    const after = h.render();
    assert.equal(h.find(after, el => el.type === 'button').props['aria-label'], 'Exit fullscreen');
    assert.equal(h.find(before, el => el.type === 'iframe').props.src, h.find(after, el => el.type === 'iframe').props.src);
    assert.ok(h.find(after, el => el.type === 'Image'));
    await h.find(after, el => el.type === 'button').props.onClick();
    assert.equal(h.document.fullscreenElement, null);
    h.cleanup();
});
test('mobile fallback expands the container, exits on Escape and restores page scrolling', async () => {
    const h = harness(false);
    await h.find(h.render(), el => el.type === 'button').props.onClick();
    const tree = h.render();
    assert.ok(h.find(tree, el => el.props?.className === 'player expanded'));
    assert.equal(h.document.body.style.overflow, 'hidden');
    h.windowEvents.get('keydown')({ key: 'Escape' }); h.render();
    assert.equal(h.document.body.style.overflow, 'auto');
    h.cleanup();
});
test('Bunny progress messages still require the exact origin and iframe window', () => {
    const h = harness(); h.render();
    const event = { origin: 'https://iframe.mediadelivery.net', source: h.frameWindow, data: { context: 'player.js', event: 'timeupdate', value: { seconds: 5, duration: 100 } } };
    const message = h.windowEvents.get('message');
    message({ ...event, origin: 'https://untrusted.example' }); message({ ...event, source: {} });
    assert.equal(h.times.length, 0);
    message(event); assert.equal(h.times.length, 1);
    h.cleanup(); assert.equal(h.windowEvents.has('message'), false);
});

test('deterrents stay on the player and preserve editing and unrelated shortcuts', () => {
    const h = harness(), tree = h.render();
    const player = h.find(tree, el => el.props?.role === 'group');
    assert.equal(player.props.tabIndex, 0);
    assert.equal(tree.props.onKeyDownCapture, undefined);
    let prevented = 0;
    const event = { key: 's', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, cancelable: true, target: { closest: () => null }, preventDefault: () => prevented++ };
    player.props.onKeyDownCapture(event);
    player.props.onKeyDownCapture({ ...event, key: 'P', ctrlKey: false, metaKey: true });
    assert.equal(prevented, 2);
    for (const update of [{ ctrlKey: false }, { shiftKey: true }, { altKey: true }, { cancelable: false }, { key: 'Escape' }, { key: 'Tab' }, { key: 'f' }, { key: 'ArrowRight' }, { target: { closest: () => ({}) } }]) player.props.onKeyDownCapture({ ...event, ...update });
    assert.equal(prevented, 2);
    player.props.onContextMenu(event);
    assert.equal(prevented, 3);
    player.props.onContextMenu({ ...event, cancelable: false });
    assert.equal(prevented, 3);
    h.cleanup();
});

test('trusted Bunny playback is paused while the watermark guard is blocked and does not earn progress', () => {
    const h = harness(); h.render(); h.setPlaybackAllowed(false);
    const message = h.windowEvents.get('message');
    const event = { origin: 'https://iframe.mediadelivery.net', source: h.frameWindow, data: { context: 'player.js', event: 'play' } };
    message(event);
    assert.equal(JSON.parse(h.sent.at(-1)[0]).method, 'pause');
    message({ ...event, data: { context: 'player.js', event: 'timeupdate', value: { seconds: 50, duration: 100 } } });
    assert.equal(h.times.length, 0);
    h.setPlaybackAllowed(true);
    message({ ...event, data: { context: 'player.js', event: 'timeupdate', value: { seconds: 51, duration: 100 } } });
    assert.equal(h.times.length, 1);
    h.cleanup();
});
