// The Razorpay window follows the server's own count of seconds left, never the device clock.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const exports_ = {};
const source = fs.readFileSync(path.join(__dirname, '../src/features/payments/continue-to-payment.ts'), 'utf8');
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: exports_, Date, Math, require: () => ({}) });
const { razorpayTimeoutSeconds } = exports_;

test('uses the server seconds, whatever the device clock says', () => {
    assert.equal(razorpayTimeoutSeconds({ payWithinSeconds: 240, payBy: '1999-01-01T00:00:00Z' }), 237);
    assert.equal(razorpayTimeoutSeconds({ payWithinSeconds: 5 }), 15);
    assert.equal(razorpayTimeoutSeconds({ payWithinSeconds: 9999 }), 295);
});

test('older answers without server seconds fall back to payBy', () => {
    const payBy = new Date(Date.now() + 120_000).toISOString();
    const timeout = razorpayTimeoutSeconds({ payBy });
    assert.ok(timeout >= 115 && timeout <= 117, String(timeout));
    assert.equal(razorpayTimeoutSeconds({}), 295);
});
