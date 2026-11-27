const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const path = require('node:path');

function load() {
    const exports = {};
    const source = fs.readFileSync(path.join(__dirname, '../src/lib/api/error-message.ts'), 'utf8');
    vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports });
    return exports;
}
const http = (status, message) => ({ response: { status, data: { message } } });

test('raw class-validator messages never reach the learner verbatim', () => {
    const { apiErrorMessage } = load();
    assert.equal(apiErrorMessage(http(400, ['phoneNumber must match /^\\+[1-9]\\d{7,14}$/ regular expression']), 'x'), 'Please check the phone number field and try again.');
    assert.equal(apiErrorMessage(http(400, 'address must be a string'), 'x'), 'Please check the address field and try again.');
    assert.equal(apiErrorMessage(http(400, ['billing.0.postalCode should not be empty']), 'x'), 'Please check the postal code field and try again.');
});

test('our own sentence-style messages and fallbacks are unchanged', () => {
    const { apiErrorMessage } = load();
    assert.equal(apiErrorMessage(http(400, 'Password must include an uppercase letter.'), 'x'), 'Password must include an uppercase letter.');
    assert.equal(apiErrorMessage(http(409, 'This coupon has expired.'), 'x'), 'This coupon has expired.');
    assert.equal(apiErrorMessage(http(500, 'database exploded'), 'Something went wrong.'), 'Something went wrong.');
    assert.equal(apiErrorMessage(http(400, []), 'Fallback'), 'Fallback');
    assert.equal(apiErrorMessage(new Error('offline'), 'Fallback'), 'Fallback');
});
