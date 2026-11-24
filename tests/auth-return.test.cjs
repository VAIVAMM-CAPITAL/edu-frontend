const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const path = require('node:path');
function load(store = new Map(), denied = false) {
    const exports = {};
    const localStorage = { getItem: key => { if (denied) throw Error('denied'); return store.get(key) ?? null; }, setItem: (key, value) => { if (denied) throw Error('denied'); store.set(key, value); }, removeItem: key => store.delete(key) };
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/lib/auth-return.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, window: { localStorage } });
    return exports;
}
test('purchase destinations survive email verification in a new tab and are consumed after login', () => {
    const store = new Map(), tab = load(store);
    const destination = '/courses/module-1#module-purchase';
    tab.rememberAuthReturn(destination);
    const verificationTab = load(store);
    assert.equal(verificationTab.readAuthReturn(), destination);
    assert.equal(verificationTab.authReturnHref('/signup', destination), '/signup?redirect=%2Fcourses%2Fmodule-1%23module-purchase');
    verificationTab.clearAuthReturn();
    assert.equal(tab.readAuthReturn(), null);
});
test('external, malformed and expired destinations cannot redirect a buyer', () => {
    const store = new Map(), api = load(store);
    for (const value of ['https://evil.test', '//evil.test', '/\\evil.test', '/\nevil', '/ bad']) assert.equal(api.safeReturnPath(value), null);
    store.set('pk-auth-return', JSON.stringify({ path: '/learner/cart', at: Date.now() - 86400001 }));
    assert.equal(api.readAuthReturn(), null);
    store.set('pk-auth-return', '{broken');
    assert.equal(api.readAuthReturn(), null);
    assert.equal(api.authReturnHref('/login', '//evil.test'), '/login');
});
test('blocked browser storage does not break the explicit query-parameter flow', () => {
    const api = load(new Map(), true);
    assert.doesNotThrow(() => api.rememberAuthReturn('/learner/cart'));
    assert.equal(api.readAuthReturn(), null);
    assert.equal(api.authReturnHref('/login', '/learner/cart'), '/login?redirect=%2Flearner%2Fcart');
});
