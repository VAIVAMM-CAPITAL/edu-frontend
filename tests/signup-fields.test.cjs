const { test } = require('node:test'); const assert = require('node:assert/strict'); const fs = require('node:fs'); const path = require('node:path'); const vm = require('node:vm'); const ts = require('typescript');
function load(file) { const exports = {}; vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/', file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports, require(name) { if (name === '@/features/account/password-rules') return load('features/account/password-rules.ts'); if (name === '@/lib/indian-states') return load('lib/indian-states.ts'); if (name === '@/lib/market') return load('lib/market.ts'); return require(name); } }); return exports; }
const { CONTACT_COUNTRIES, contactPhone, signupSchema } = load('features/auth/signup-fields.ts');
const valid = { fullName: 'QA Learner', email: 'QA@EXAMPLE.COM', password: 'StrongPass1!', phoneCountry: 'IN', phoneNumber: '9876543210', country: 'GB', state: '', address: ' 12 Example Road, London ' };
test('contact countries cover all system markets and normalise to international numbers', () => {
    assert.equal(CONTACT_COUNTRIES.length, load('lib/market.ts').MARKETS.length);
    for (const [country, national, expected] of [['US', '2025550123', '+12025550123'], ['GB', '07700900123', '+447700900123'], ['AE', '0501234567', '+971501234567'], ['IN', '98765 43210', '+919876543210'], ['SG', '81234567', '+6581234567'], ['MY', '0123456789', '+60123456789']]) assert.equal(contactPhone(country, national), expected);
    assert.equal(contactPhone('IN', '+91 98765 43210'), '+919876543210');
    for (const [country, input] of [['IN', '+447700900123'], ['XX', '9876543210'], ['US', 'abc'], ['IN', '123'], ['IN', '1'.repeat(16)]]) assert.equal(contactPhone(country, input), null);
});
test('signup retains billing country independently, normalises email/address, and preserves password rules', () => {
    const result = signupSchema.parse(valid);
    assert.equal(result.email, 'qa@example.com'); assert.equal(result.address, valid.address.trim()); assert.equal(result.country, 'GB'); assert.equal(result.phoneCountry, 'IN');
    for (const password of ['short', 'alllowercase1!', 'ALLUPPERCASE1!', 'NoDigitsHere!', 'NoSpecial123', 'StrongPass1!\n', 'Strong Pass1!', 'aA1!' + 'x'.repeat(125), 'Strong-Pass1!', 'StrongPass1! ', 'StrongPass1!#']) assert.equal(signupSchema.safeParse({ ...valid, password }).success, false);
});
test('signup rejects missing or invalid fields before submission', () => {
    for (const invalid of [{ fullName: 'A' }, { email: 'bad-email' }, { phoneNumber: '' }, { address: '' }, { address: 'x'.repeat(301) }, { country: 'XX' }]) assert.equal(signupSchema.safeParse({ ...valid, ...invalid }).success, false);
});

test('Indian signup requires one of all 36 canonical states and UTs; foreign signup does not', () => {
    const states = load('lib/indian-states.ts').INDIAN_STATES;
    assert.equal(states.length, 36); assert.equal(new Set(states).size, 36);
    for (const state of states) assert.equal(signupSchema.safeParse({ ...valid, country: 'IN', state }).success, true);
    for (const state of ['', 'Unknown', 'TG']) assert.equal(signupSchema.safeParse({ ...valid, country: 'IN', state }).success, false);
    assert.equal(signupSchema.safeParse(valid).success, true);
    // In the combined checkout the API's copy must match this one exactly. The
    // frontend repository on its own has no backend folder: the 36-entry checks above
    // still pin the list there.
    const backendPath = path.join(__dirname, '../../backend/src/markets/indian-states.ts');
    if (fs.existsSync(backendPath)) {
        assert.equal(fs.readFileSync(backendPath, 'utf8'), fs.readFileSync(path.join(__dirname, '../src/lib/indian-states.ts'), 'utf8'));
    }
});

test('names in any language are accepted; digits and symbols are not', () => {
    for (const fullName of ['José Álvarez', 'Zoë O\'Brien', 'Anne-Marie Dubois', 'Saanvi Rao', 'Müller Jr.']) assert.equal(signupSchema.safeParse({ ...valid, fullName }).success, true, fullName);
    for (const fullName of ['R2 D2', 'Ann <b>', '-Ann Lee']) assert.equal(signupSchema.safeParse({ ...valid, fullName }).success, false, fullName);
});
