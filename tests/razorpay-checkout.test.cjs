const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function harness() {
    const scripts = [], options = [], calls = [], locations = [], timers = new Map();
    let timerId = 0;
    const window = { location: { assign: url => locations.push(url) } };
    const exports = {};
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(require('node:path').join(__dirname, '../src/features/payments/continue-to-payment.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
        exports, window,
        document: { createElement: () => ({ remove() { this.removed = true; } }), body: { appendChild: script => scripts.push(script) } },
        setTimeout: fn => { timers.set(++timerId, fn); return timerId; }, clearTimeout: id => timers.delete(id),
        require: () => ({ axiosPost: async (route, data) => { calls.push({ route, data }); return { data: { success: true } }; } }),
    });
    const enable = () => { window.Razorpay = class { constructor(value) { options.push(value); } open() {} on() {} }; };
    return { ...exports, scripts, options, calls, locations, timers, enable };
}
const order = { gateway: 'RAZORPAY', paymentId: 'payment-fixture', razorpay: { keyId: 'rzp_test_fixture', orderId: 'order_fixture', amount: 5000000, currency: 'INR', name: 'Phantom King' } };
test('an interrupted SDK load times out and can be retried successfully', async () => {
    const h = harness();
    const first = h.continueToPayment(order);
    const rejection = assert.rejects(first, /Could not load the payment window/);
    [...h.timers.values()][0]();
    await rejection;
    assert.equal(h.scripts[0].removed, true);
    const retry = h.continueToPayment(order);
    assert.equal(h.scripts.length, 2);
    h.enable(); h.scripts[1].onload();
    await new Promise(setImmediate);
    assert.equal(h.options[0].order_id, 'order_fixture');
    h.options[0].modal.ondismiss();
    assert.equal(await retry, 'cancelled');
    assert.equal(h.locations.length, 0);
});
test('an SDK load without its constructor is retryable, not permanently cached', async () => {
    const h = harness();
    const first = h.continueToPayment(order);
    const rejected = assert.rejects(first, /Could not load the payment window/);
    h.scripts[0].onload(); await rejected;
    const retry = h.continueToPayment(order);
    h.enable(); h.scripts[1].onload();
    await new Promise(setImmediate);
    h.options[0].modal.ondismiss(); await retry;
});
test('captured callbacks send the signed gateway identifiers for server verification before returning', async () => {
    const h = harness(); h.enable();
    const pending = h.continueToPayment(order);
    await new Promise(setImmediate);
    await h.options[0].handler({ razorpay_order_id: 'order_fixture', razorpay_payment_id: 'pay_fixture', razorpay_signature: 'signature_fixture' });
    assert.deepEqual(JSON.parse(JSON.stringify(h.calls)), [{ route: 'payments/razorpay/verify', data: { razorpayOrderId: 'order_fixture', razorpayPaymentId: 'pay_fixture', razorpaySignature: 'signature_fixture' } }]);
    assert.equal(await pending, 'redirected');
    assert.equal(h.locations[0], '/learner/payment/success?paymentIds=payment-fixture');
});
