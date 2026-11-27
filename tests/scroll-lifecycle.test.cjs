const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

test('repeated homepage mounts release the animation ticker and scroll listener', () => {
    const tickers = new Set();
    const listeners = new Set();
    let rafTime;
    const api = {};
    const scrollTrigger = { update() {} };
    const source = fs.readFileSync(path.join(__dirname, '../src/features/prime-landing/lib/scroll.ts'), 'utf8');
    vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
        exports: api,
        require(name) {
            if (name === 'gsap/ScrollTrigger') return { ScrollTrigger: scrollTrigger };
            if (name === 'gsap') return { gsap: { ticker: { add: fn => tickers.add(fn), remove: fn => tickers.delete(fn), lagSmoothing() {} } } };
            throw new Error(`Unexpected dependency: ${name}`);
        },
    });
    const lenis = { on: (_event, fn) => listeners.add(fn), off: (_event, fn) => listeners.delete(fn), raf: time => { rafTime = time; } };
    for (let i = 0; i < 20; i++) {
        const cleanup = api.bindLenisToScrollTrigger(lenis);
        assert.equal(tickers.size, 1);
        assert.equal(listeners.size, 1);
        [...tickers][0](1.25);
        assert.equal(rafTime, 1250);
        cleanup();
        assert.equal(tickers.size, 0);
        assert.equal(listeners.size, 0);
    }
});
