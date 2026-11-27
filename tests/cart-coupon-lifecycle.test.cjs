const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
function loadErrorMessage() { const exports = {}; vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/lib/api/error-message.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports }); return exports; }

function harness(count = 2) {
    const slots = [], effects = [], requests = [], messages = [];
    let cursor = 0;
    let cart = Array.from({ length: count }, (_, index) => index + 1).map(id => ({ cartItemId: String(id), courseId: String(id), itemType: 'COURSE', price: '50', currency: 'USD', course: { title: `Module ${id}` } }));
    const mutation = () => ({ isPending: false, mutateAsync: payload => new Promise((resolve, reject) => requests.push({ payload, resolve, reject })) });
    const react = {
        useState(initial) { const i = cursor++; if (!(i in slots)) slots[i] = typeof initial === 'function' ? initial() : initial; return [slots[i], value => { slots[i] = typeof value === 'function' ? value(slots[i]) : value; }]; },
        useRef(initial) { const i = cursor++; if (!(i in slots)) slots[i] = { current: initial }; return slots[i]; },
        useCallback(fn, deps) { const i = cursor++; if (!slots[i] || deps.some((value, j) => !Object.is(value, slots[i].deps[j]))) slots[i] = { fn, deps }; return slots[i].fn; },
        useMemo(make, deps) { const i = cursor++; if (!slots[i] || deps.some((value, j) => !Object.is(value, slots[i].deps[j]))) slots[i] = { value: make(), deps }; return slots[i].value; },
        useEffect(fn, deps) { const i = cursor++; if (!slots[i] || deps.some((value, j) => !Object.is(value, slots[i][j]))) { slots[i] = deps; effects.push(fn); } },
    };
    const exported = {};
    const source = fs.readFileSync(path.join(__dirname, '../src/app/(authenticated)/learner/(with-header)/cart/page.tsx'), 'utf8');
    vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, {
        exports: exported,
        window: { location: { origin: "http://localhost:3210" }, addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout },
        require(name) {
            if (name === 'react') return react;
            if (name === 'react/jsx-runtime') return require(name);
            if (name === 'next/navigation') return { useRouter: () => ({ push() {}, replace() {} }), useSearchParams: () => new URLSearchParams(), usePathname: () => '/learner/cart' };
            if (name === 'sonner') return { toast: new Proxy({}, { get: () => message => messages.push(message) }) };
            if (name.includes('cart/hooks')) return { useCart: () => ({ data: cart, isLoading: false }), useRemoveFromCart: mutation, useClearCart: mutation };
            if (name === '@/features/payments/continue-to-payment') return { continueToPayment: async () => 'cancelled' };
            if (name.includes('payments/hooks')) return { useCreatePayment: mutation, useCreateBulkPayment: mutation };
            if (name.includes('coupons/api')) return { couponsApi: { validateBulk: mutation().mutateAsync, validate: mutation().mutateAsync } };
            if (name.includes('coupons/hooks')) return { useValidateCoupon: mutation, useValidateBulkCoupon: mutation };
            if (name.includes('use-debounce')) return { useDebounce: value => value };
            if (name === '@/lib/gst') return { isGstMarket: () => false };
            if (name === '@/lib/api/error-message') return loadErrorMessage();
            if (name.includes('lib/market')) return { formatMoney: value => String(value) };
            if (name.includes('lib/utils')) return { cn: (...values) => values.filter(Boolean).join(' ') };
            return new Proxy({}, { get: (_, key) => key === '__esModule' ? true : String(key) });
        },
    });
    function render() { cursor = 0; const tree = exported.default(); effects.splice(0).forEach(fn => fn()); return tree; }
    function find(tree, predicate) {
        if (Array.isArray(tree)) { for (const child of tree) { const found = find(child, predicate); if (found) return found; } }
        else if (tree && typeof tree === 'object') { if (predicate(tree)) return tree; return find(tree.props?.children, predicate); }
    }
    render(); render();
    return { render, find, requests, messages, changeCart: () => { cart = cart.map((item, i) => i ? item : { ...item, cartItemId: 'replacement' }); } };
}
const result = { valid: true, couponCode: 'PHNTM10', discountType: 'PERCENTAGE', discountValue: '10.00', appliedCount: 2, totalItems: 2, totals: { originalAmount: '100.00', discountAmount: '10.00', finalAmount: '90.00', currency: 'USD' }, message: 'Coupon applied' };
function enterCoupon(h) {
    h.find(h.render(), node => node.props?.id === 'bulk-coupon').props.onChange({ target: { value: 'PHNTM10' } });
    return h.find(h.render(), node => node.type === 'Button' && node.props?.children === 'Apply');
}
test('typing and rerendering do not validate; double Apply sends one request and shows the server discount', async () => {
    const h = harness();
    const apply = enterCoupon(h);
    for (let i = 0; i < 8; i++) h.render();
    assert.equal(h.requests.length, 0);
    const first = apply.props.onClick();
    await apply.props.onClick();
    assert.equal(h.requests.length, 1);
    h.requests[0].resolve(result);
    await first;
    const badge = h.find(h.render(), node => node.type === 'CouponApplied');
    assert.equal(badge.props.code, 'PHNTM10');
    assert.equal(badge.props.discountValue, '10.00');
    assert.equal(badge.props.savings, 10);
    for (let i = 0; i < 8; i++) h.render();
    assert.equal(h.requests.length, 1);
});
test('a response for a replaced cart item cannot apply a stale discount', async () => {
    const h = harness();
    const applying = enterCoupon(h).props.onClick();
    h.changeCart(); h.render();
    h.requests[0].resolve(result);
    await applying;
    assert.equal(h.find(h.render(), node => node.type === 'CouponApplied'), undefined);
    assert.ok(h.messages.some(message => message.includes('cart changed')));
});
test('timeout leaves the coupon unapplied and permits a manual retry', async () => {
    const h = harness();
    const applying = enterCoupon(h).props.onClick();
    h.requests[0].reject(Object.assign(new Error('timeout'), { code: 'ECONNABORTED' }));
    await applying;
    assert.equal(h.find(h.render(), node => node.type === 'CouponApplied'), undefined);
    assert.ok(h.messages.some(message => message.includes('Please try again')));
    const retry = h.find(h.render(), node => node.type === 'Button' && node.props?.children === 'Apply').props.onClick();
    assert.equal(h.requests.length, 2);
    h.requests[1].resolve(result); await retry;
    assert.ok(h.find(h.render(), node => node.type === 'CouponApplied'));
});

function content(tree) { return Array.isArray(tree) ? tree.map(content).join(' ') : tree && typeof tree === 'object' ? content(tree.props?.children) : tree == null ? '' : String(tree); }
test('one-module orders use the same coupon and checkout path, and double checkout creates one request', async () => {
    const h = harness(1);
    const input = h.find(h.render(), node => node.props?.id === 'bulk-coupon');
    assert.ok(input);
    input.props.onChange({ target: { value: 'PHNTM10' } });
    const apply = h.find(h.render(), node => node.type === 'Button' && node.props?.children === 'Apply').props.onClick();
    h.requests[0].resolve({ ...result, appliedCount: 1, totalItems: 1, totals: { discountAmount: '5.00' } });
    await apply;
    const checkout = h.find(h.render(), node => node.type === 'Button' && /Continue to payment/.test(content(node)));
    const first = checkout.props.onClick();
    await checkout.props.onClick();
    assert.equal(h.requests.length, 2);
    assert.equal(h.requests[1].payload.couponCode, 'PHNTM10');
    assert.deepEqual(Array.from(h.requests[1].payload.cartItemIds), ['1']);
    h.requests[1].resolve({ gateway: 'STRIPE' });
    await first;
});
