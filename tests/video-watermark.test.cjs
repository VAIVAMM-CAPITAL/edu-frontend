const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/lib/video-watermark.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
function harness() {
    const exports = {}, mutations = [], resizes = [], timers = new Map(), intervals = new Map(), frames = new Map(), positions = [], texts = [], documentEvents = new Map(), windowEvents = new Map();
    let paused = 0, blocked = 0, timerId = 0, now = 1700000000000, motionTime = 0, focused = true;
    class Style {
        values = new Map(); priorities = new Map();
        setProperty(key, value, priority = '') { this.values.set(key, value); this.priorities.set(key, priority); }
        getPropertyValue(key) { return this.values.get(key) ?? ''; }
        getPropertyPriority(key) { return this.priorities.get(key) ?? ''; }
        removeProperty(key) { this.values.delete(key); this.priorities.delete(key); }
    }
    class Element {
        constructor(kind = 'div') { this.kind = kind; this.style = new Style(); this.dataset = {}; this.children = []; this.hidden = false; this.parentElement = null; this.width = 300; this.height = 150; this.box = { left: 10, top: 20, width: 640, height: 360 }; }
        get parentNode() { return this.parentElement; }
        get isConnected() { return this.root || !!this.parentElement?.isConnected; }
        get nextSibling() { const siblings = this.parentElement?.children ?? []; return siblings[siblings.indexOf(this) + 1] ?? null; }
        appendChild(node) { node.remove(); this.children.push(node); node.parentElement = this; }
        insertBefore(node, sibling) { node.remove(); const at = this.children.indexOf(sibling); this.children.splice(at < 0 ? this.children.length : at, 0, node); node.parentElement = this; }
        remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(child => child !== this); this.parentElement = null; }
        setAttribute(name, value) { this[name] = value; }
        getBoundingClientRect() { return this.kind === 'canvas' && this.parentElement ? this.parentElement.box : this.box; }
        getContext() { return { setTransform() {}, clearRect() {}, measureText: text => ({ width: text.length * 7 }), save() {}, translate: (x, y) => positions.push({ x, y }), rotate() {}, scale() {}, strokeText() {}, fillText: text => texts.push(text), restore() {} }; }
    }
    class Observer { constructor(callback) { this.callback = callback; this.targets = new Map(); mutations.push(this); } observe(target, options) { this.targets.set(target, options); } disconnect() { this.targets.clear(); } trigger(records) { this.callback(records); } }
    class Resize { constructor(callback) { this.callback = callback; resizes.push(this); } observe() {} disconnect() { this.disconnected = true; } }
    const parent = new Element(); parent.root = true;
    const wrapper = new Element(); parent.appendChild(wrapper);
    const document = { visibilityState: 'visible', createElement: type => new Element(type), hasFocus: () => focused, addEventListener: (name, fn) => documentEvents.set(name, fn), removeEventListener: name => documentEvents.delete(name) };
    const window = { devicePixelRatio: 2, addEventListener: (name, fn) => windowEvents.set(name, fn), removeEventListener: name => windowEvents.delete(name) };
    const getComputedStyle = element => ({ display: element.style.getPropertyValue('display') || 'block', visibility: element.style.getPropertyValue('visibility') || 'visible', opacity: element.style.getPropertyValue('opacity') || '1', contentVisibility: 'visible' });
    vm.runInNewContext(code, { exports, window, document, getComputedStyle, MutationObserver: Observer, ResizeObserver: Resize,
        performance: { now: () => motionTime }, requestAnimationFrame: fn => { frames.set(++timerId, fn); return timerId; }, cancelAnimationFrame: id => frames.delete(id),
        Date: class extends Date { constructor(...args) { super(...(args.length ? args : [now])); } },
        setTimeout: (fn, delay) => { timers.set(++timerId, { fn, delay }); return timerId; }, clearTimeout: id => timers.delete(id),
        setInterval: fn => { intervals.set(++timerId, fn); return timerId; }, clearInterval: id => intervals.delete(id),
    });
    const controller = exports.attachVideoWatermark(wrapper, { identity: { id: 'PHNTM-TEST', email: 'learner@example.test' }, pause: () => paused++, onBlocked: () => blocked++ });
    return { exports, controller, wrapper, parent, mutations, resizes, timers, intervals, frames, positions, document, documentEvents, windowEvents, texts, canvas: () => wrapper.children.find(child => child.kind === 'canvas'), paused: () => paused, blocked: () => blocked, advanceClock: () => { now += 1000; motionTime += 1000; }, frame: () => { const current = [...frames]; frames.clear(); current.forEach(([, fn]) => fn()); }, setFocused: value => focused = value };
}
test('the entire scrolling identity stays inside the 10% inset, including at every loop boundary', () => {
    const h = harness();
    for (const [width, height, blockWidth] of [[320, 180, 500], [640, 360, 300], [3840, 2160, 300]]) {
        for (let time = 0; time < 150000; time += 97) {
            const p = h.exports.watermarkScrollPlacement(width, height, blockWidth, 70, time);
            assert.ok(p.x - p.halfWidth >= width * .1 - 1e-8 && p.x + p.halfWidth <= width * .9 + 1e-8);
            assert.ok(p.y - p.halfHeight >= height * .1 - 1e-8 && p.y + p.halfHeight <= height * .9 + 1e-8);
            assert.equal(p.opacity, .35);
        }
        const start = h.exports.watermarkScrollPlacement(width, height, blockWidth, 70, 0);
        const speed = Math.min(24, Math.max(5, width * .012));
        const loop = (width * .8 - start.halfWidth * 2) / speed * 1000;
        for (const time of [loop - .001, loop, loop + .001, loop * 2]) {
            const p = h.exports.watermarkScrollPlacement(width, height, blockWidth, 70, time);
            assert.ok(p.x - p.halfWidth >= width * .1 - 1e-8 && p.x + p.halfWidth <= width * .9 + 1e-8);
        }
        assert.ok(h.exports.watermarkScrollPlacement(width, height, blockWidth, 70, 1000).x < start.x);
    }
    h.controller.destroy();
});
test('identity scrolls without video playback events and the live UTC clock remains present', () => {
    const h = harness();
    assert.equal(h.blocked(), 0);
    assert.equal(h.canvas().style.getPropertyValue('pointer-events'), 'none');
    // Even if a caller passes an email, only the public ID is drawn.
    assert.ok(!h.texts.some(text => text.includes('learner@example.test')));
    assert.ok(h.texts.some(text => text.includes('PHNTM-TEST')));
    const timestamp = h.texts.at(-1), position = h.positions.at(-1).x;
    // No media play/timeupdate event: scrolling must continue over a paused video.
    h.advanceClock(); h.frame();
    assert.ok(h.positions.at(-1).x < position);
    assert.notEqual(h.texts.at(-1), timestamp);
    assert.ok(h.frames.size > 0);
    h.controller.destroy();
    assert.equal(h.frames.size, 0);
});
test('deleted, hidden and resized canvases pause, black out and recover without autoplay', () => {
    for (const tamper of [canvas => canvas.remove(), canvas => canvas.style.setProperty('display', 'none'), canvas => { canvas.width = 7; }]) {
        const h = harness(), original = h.canvas(); tamper(original);
        h.mutations[0].trigger([{ target: original, attributeName: 'style' }]);
        assert.ok(h.paused() > 0); assert.equal(h.controller.canPlay(), false);
        assert.notEqual(h.canvas(), original);
        assert.equal(h.canvas().style.getPropertyValue('background-color'), '#000');
        const pauses = h.paused();
        assert.equal(h.controller.recover(), true);
        assert.equal(h.controller.canPlay(), true);
        assert.equal(h.paused(), pauses);
        h.controller.destroy();
    }
});
test('removed or inline-resized wrappers are restored, while responsive/fullscreen resizing is allowed', () => {
    const h = harness(); h.wrapper.remove(); h.mutations[0].trigger([{ target: h.parent }]);
    assert.equal(h.wrapper.parentElement, h.parent);
    assert.equal(h.controller.recover(), true);
    h.wrapper.style.setProperty('width', '10px'); h.mutations[0].trigger([{ target: h.wrapper, attributeName: 'style' }]);
    assert.equal(h.wrapper.style.getPropertyValue('width'), '');
    assert.equal(h.controller.recover(), true);
    const paused = h.paused();
    h.wrapper.box = { left: 0, top: 0, width: 1920, height: 1080 }; h.resizes[0].callback();
    assert.equal(h.paused(), paused); assert.equal(h.controller.canPlay(), true);
    assert.equal(h.canvas().width, 3840); assert.equal(h.canvas().height, 2160);
    h.controller.destroy();
});
test('tab hiding and real window blur pause; moving focus into the iframe does not; cleanup removes every resource', () => {
    const h = harness(); h.document.visibilityState = 'hidden'; h.documentEvents.get('visibilitychange')();
    assert.equal(h.paused(), 1); assert.equal(h.controller.canPlay(), false);
    h.document.visibilityState = 'visible'; h.documentEvents.get('visibilitychange')();
    assert.equal(h.paused(), 1);
    h.windowEvents.get('blur')(); [...h.timers.values()].find(timer => timer.delay === 0).fn();
    assert.equal(h.paused(), 1);
    h.setFocused(false); h.windowEvents.get('blur')(); [...h.timers.values()].find(timer => timer.delay === 0).fn();
    assert.equal(h.paused(), 2);
    h.controller.destroy();
    assert.equal(h.canvas(), undefined); assert.equal(h.timers.size, 0); assert.equal(h.intervals.size, 0); assert.equal(h.frames.size, 0);
    assert.equal(h.documentEvents.size, 0); assert.equal(h.windowEvents.size, 0); assert.equal(h.mutations[0].targets.size, 0);
    h.wrapper.remove(); h.mutations[0].trigger([{ target: h.parent }]);
    assert.equal(h.wrapper.parentElement, null);
});
