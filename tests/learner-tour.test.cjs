const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const path = require('node:path');
function loadState(store = new Map(), denied = false) {
    const exports = {};
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/features/onboarding/learner-tour-state.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, window: { localStorage: { getItem: key => { if (denied) throw Error('blocked'); return store.get(key) ?? null; }, setItem: (key, value) => { if (denied) throw Error('blocked'); store.set(key, value); } } } });
    return exports;
}
test('automatic tour waits for a hydrated learner dashboard and never interrupts checkout or playback', () => {
    const api = loadState();
    const context = { hydrated: true, userId: 'alice', role: 'LEARNER', pathname: '/learner/dashboard', seen: false };
    assert.equal(api.shouldOfferLearnerTour(context), true);
    for (const override of [{ hydrated: false }, { userId: undefined }, { role: 'PLATFORM_ADMIN' }, { seen: true }, { pathname: '/learner/cart' }, { pathname: '/learner/payment/success' }, { pathname: '/learner/courses/id/watch' }]) assert.equal(api.shouldOfferLearnerTour({ ...context, ...override }), false);
});
test('skip and completion persist per account across page loads without marking other accounts', () => {
    const store = new Map(), api = loadState(store);
    assert.equal(api.hasSeenLearnerTour('alice'), false);
    api.finishLearnerTour('alice', 'skipped');
    const nextPage = loadState(store);
    assert.equal(nextPage.hasSeenLearnerTour('alice'), true);
    assert.equal(nextPage.hasSeenLearnerTour('bob'), false);
    nextPage.finishLearnerTour('bob', 'completed');
    assert.equal(loadState(store).hasSeenLearnerTour('bob'), true);
});
test('blocked storage still remembers dismissal during the current app visit', () => {
    const api = loadState(new Map(), true);
    assert.doesNotThrow(() => api.finishLearnerTour('alice', 'skipped'));
    assert.equal(api.hasSeenLearnerTour('alice'), true);
    assert.equal(api.hasSeenLearnerTour('bob'), false);
});

function tourHarness() {
    const slots = [], effects = [], cleanups = [], frames = new Map(), events = new Map(), finished = [];
    let cursor = 0, frameId = 0;
    const user = { id: 'alice', role: 'LEARNER' };
    const account = { focus() {} };
    const document = { body: { dataset: {} }, querySelector: selector => selector.includes('account') ? { ...account, getBoundingClientRect: () => ({ top: 16, left: 900, width: 44, height: 44 }) } : { getBoundingClientRect: () => ({ top: 16, left: 180, width: 140, height: 44 }) } };
    const window = { innerWidth: 1200, addEventListener: (name, fn) => events.set(name, fn), removeEventListener: name => events.delete(name) };
    const react = {
        useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = initial; return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
        useEffect(fn, deps) { const i = cursor++; if (!slots[i] || deps.some((v, j) => v !== slots[i][j])) { slots[i] = deps; effects.push(() => { cleanups[i]?.(); cleanups[i] = fn(); }); } },
    };
    const exports = {};
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/features/onboarding/learner-tour.tsx'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports, window, document, requestAnimationFrame: fn => { frames.set(++frameId, fn); return frameId; }, cancelAnimationFrame: id => frames.delete(id), require(name) {
        if (name === 'react') return react;
        if (name === 'react/jsx-runtime') return require(name);
        if (name === 'next/navigation') return { usePathname: () => '/learner/dashboard' };
        if (name === '@/lib/store/auth-store') return { useAuthStore: () => ({ user, isHydrated: true }) };
        if (name === './learner-tour-state') return { LEARNER_TOUR_EVENT: 'replay', hasSeenLearnerTour: () => finished.length > 0, finishLearnerTour: (...args) => finished.push(args), shouldOfferLearnerTour: context => !context.seen };
        if (name.endsWith('.module.css')) return { default: new Proxy({}, { get: (_, key) => String(key) }), __esModule: true };
        return new Proxy({}, { get: (_, key) => String(key) });
    } });
    function render() { cursor = 0; const tree = exports.LearnerTour(); effects.splice(0).forEach(fn => fn()); return tree; }
    function tick() { for (const [id, fn] of [...frames]) { frames.delete(id); fn(); } return render(); }
    return { render, tick, document, events, finished, cleanup: () => cleanups.forEach(fn => fn?.()) };
}
function find(tree, predicate) { if (Array.isArray(tree)) { for (const child of tree) { const found = find(child, predicate); if (found) return found; } } else if (tree && typeof tree === 'object') { if (predicate(tree)) return tree; return find(tree.props?.children, predicate); } }
function text(tree) { return Array.isArray(tree) ? tree.map(text).join(' ') : tree && typeof tree === 'object' ? text(tree.props?.children) : tree == null || typeof tree === 'boolean' ? '' : String(tree); }
test('five steps advance and go back without navigation, then completion cleans up the spotlight', () => {
    const h = tourHarness(); h.render(); let tree = h.tick();
    assert.equal(tree.props.open, true);
    assert.equal(h.document.body.dataset.learnerTour, 'open');
    // The spotlight follows the page while the tour is open (resize and scroll).
    assert.equal(h.events.has('resize'), true);
    assert.equal(h.events.has('scroll'), true);
    for (const title of ['Choose a module', 'Review, then pay', 'Start in My learning', 'Your account and invoices']) {
        find(tree, node => node.type === 'Button' && /^Next/.test(text(node))).props.onClick();
        tree = h.render(); assert.match(text(tree), new RegExp(title));
    }
    find(tree, node => node.type === 'Button' && /Back$/.test(text(node))).props.onClick();
    tree = h.render(); assert.match(text(tree), /Start in My learning/);
    find(tree, node => node.type === 'Button' && /^Next/.test(text(node))).props.onClick();
    tree = h.render();
    find(tree, node => node.type === 'Button' && text(node).trim() === 'Got it').props.onClick();
    tree = h.render();
    assert.equal(tree.props.open, false);
    assert.equal(h.finished[0][1], 'completed');
    assert.equal(h.document.body.dataset.learnerTour, undefined);
    assert.equal(h.events.has('resize'), false);
    assert.equal(h.events.has('scroll'), false);
    h.cleanup();
});
test('closing marks the tour skipped and explicit replay works after dismissal', () => {
    const h = tourHarness(); h.render(); let tree = h.tick();
    tree.props.onOpenChange(false);
    tree = h.render();
    assert.equal(h.finished[0][1], 'skipped');
    assert.equal(tree.props.open, false);
    h.events.get('replay')();
    tree = h.tick();
    assert.equal(tree.props.open, true);
    assert.match(text(tree), /Your dashboard/);
    h.cleanup();
    assert.equal(h.document.body.dataset.learnerTour, undefined);
    assert.equal(h.events.has('replay'), false);
});
