const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const upgrade = { planId: 'elite', name: 'Elite Circle', tier: 3, price: '1000.00', upgradeCredit: '500.00', amountDue: '500.00', currency: 'AED', canBuy: true, purchasable: true, owned: false, features: [], modules: [], videoCount: 0 };
function load(file, modules = {}, globals = {}) {
    const exports = {};
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports, ...globals, require(name) {
        if (modules[name]) return modules[name];
        if (name === '@/features/courses/catalogue-visibility') return load('../src/features/courses/catalogue-visibility.ts');
        if (name === '@/lib/store/auth-store') return { useAuthStore: select => select({ user: { role: 'LEARNER' } }) };
        if (name === 'react/jsx-runtime') return require(name);
        if (name === '@/features/courses/module-story') return load('../src/features/courses/module-story.ts');
        if (name.endsWith('.module.css')) return { default: new Proxy({}, { get: (_, key) => String(key) }) };
        if (name === '@/lib/market') return { MARKETS: [{ code: 'AE', currency: 'AED', name: 'United Arab Emirates' }], formatMoney: (amount, currency) => `${currency} ${Number(amount).toFixed(2)}` };
        if (name === '@/lib/utils') return { cn: (...values) => values.filter(Boolean).join(' ') };
        return new Proxy({}, { get: (_, key) => key === '__esModule' ? true : String(key) });
    } });
    return exports;
}
function text(tree) { return Array.isArray(tree) ? tree.map(text).join(' ') : tree && typeof tree === 'object' ? text(tree.props?.children) : tree == null ? '' : String(tree); }
function find(tree, predicate) { if (Array.isArray(tree)) { for (const child of tree) { const found = find(child, predicate); if (found) return found; } } else if (tree && typeof tree === 'object') { if (predicate(tree)) return tree; return find(tree.props?.children, predicate); } }
test('plan card itemises actual prior credit and the remaining one-time balance', () => {
    const { PlanCard } = load('../src/features/plans/components/plan-card.tsx', { react: { useState: value => [value, () => {}] } });
    const tree = PlanCard({ plan: upgrade, highlighted: true, busy: false, error: null, onBuy() {} });
    const content = text(tree);
    assert.match(content, /Full plan price/);
    assert.match(content, /Already paid/);
    assert.match(content, /Remaining to pay/);
    assert.match(content, /AED 500\.00/);
    assert.match(content, /No monthly or recurring payments/);
    assert.match(content, /Upgrade now/);
});
test('a plan without a price for the market explains pricing is coming soon', () => {
    const { PlanCard } = load('../src/features/plans/components/plan-card.tsx', { react: { useState: value => [value, () => {}] } });
    const content = text(PlanCard({ plan: { ...upgrade, price: null, amountDue: null, upgradeCredit: null, purchasable: false }, highlighted: false, busy: false, error: null, onBuy() {} }));
    assert.match(content, /Pricing for your country is coming soon\./);
    assert.doesNotMatch(content, /One-time payment/);
});
test("King's Circle still gets an Elite upgrade action when no module cards remain", async () => {
    const requested = [], continued = [];
    const { ModuleSuggestions } = load('../src/features/plans/components/module-suggestions.tsx', {
        react: { useState: value => [value, () => {}] },
        '@/features/plans/plans.api': { useModuleSuggestions: () => ({ data: { allAccess: false, data: [], suggestedUpgrade: upgrade } }), startPlanCheckout: async id => { requested.push(id); return { amount: '500.00', gateway: 'STRIPE' }; }, planPaymentHref: (planId, couponCode) => `/learner/plan-payment/${encodeURIComponent(planId)}${couponCode ? `?coupon=${encodeURIComponent(couponCode)}` : ''}` },
        '@/features/payments/continue-to-payment': { continueToPayment: async payment => continued.push(payment) },
    });
    const tree = ModuleSuggestions({});
    assert.ok(tree);
    assert.match(text(tree), /Upgrade to Elite Circle/);
    assert.match(text(tree), /AED 500\.00/);
    // The upgrade opens the plan payment page (price, coupon and time limit), which starts the checkout.
    const upgradeLink = find(tree, node => typeof node.props?.href === 'string' && node.props.href.startsWith('/learner/plan-payment/'));
    assert.ok(upgradeLink, 'an upgrade link to the plan payment page');
    assert.equal(upgradeLink.props.href, '/learner/plan-payment/elite');
    assert.deepEqual(requested, [], 'no payment starts before the learner reviews it');
    assert.deepEqual(continued, []);
});
test('a fully credited upgrade redirects to verification without loading a payment SDK', async () => {
    const destinations = [];
    const { continueToPayment } = load('../src/features/payments/continue-to-payment.ts', { '@/lib/api/client': { axiosPost() { throw Error('No payment request expected'); } } }, {
        window: { location: { assign: url => destinations.push(url) } },
        document: { createElement() { throw Error('No checkout SDK should be loaded'); } },
    });
    assert.equal(await continueToPayment({ gateway: 'CREDIT', completed: true, paymentId: 'credited-upgrade', amount: '0.00' }), 'redirected');
    assert.equal(destinations[0], '/learner/payment/success?paymentIds=credited-upgrade');
});


test('suggestions show real available modules independently of certificates and exclude the current and withdrawn modules', () => {
    const suggestion = (courseId, title) => ({ courseId, title, videoCount: 4, videos: [{ title: 'Real video title', duration: 95 }], price: '49', currency: 'AED', purchasable: true, includedIn: null });
    const response = { data: { allAccess: false, data: [suggestion('current', 'Current module'), suggestion('next', 'Order Blocks and Gold Today'), suggestion('c120c807-3683-4fd7-b46c-0bb560786139', 'Blockchain Fundamentals')] } };
    const { ModuleSuggestions } = load('../src/features/plans/components/module-suggestions.tsx', {
        react: { useState: value => [value, () => {}] },
        '@/features/plans/plans.api': { useModuleSuggestions: () => response, planPaymentHref: (planId, couponCode) => `/learner/plan-payment/${encodeURIComponent(planId)}${couponCode ? `?coupon=${encodeURIComponent(couponCode)}` : ''}` },
    });
    const tree = ModuleSuggestions({ afterCourseId: 'current' });
    assert.match(text(tree), /Order Blocks and Gold Today/);
    assert.match(text(tree), /Real video title/);
    assert.match(text(tree), /AED 49/);
    assert.doesNotMatch(text(tree), /Current module|Blockchain Fundamentals/);
    assert.ok(find(tree, node => node.props?.href === '/learner/courses/next'));
    assert.equal(find(tree, node => node.type === 'video' || node.type === 'iframe'), undefined);
    response.data.allAccess = true;
    assert.equal(ModuleSuggestions({ afterCourseId: 'current' }), null);
});
