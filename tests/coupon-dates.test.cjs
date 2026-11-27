const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const api = {};
const source = fs.readFileSync(path.join(__dirname, '../src/features/coupons/coupon-dates.ts'), 'utf8');
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: api });
test('coupon date fields round-trip local wall time without shifting the schedule', () => {
  const previous = process.env.TZ;
  try {
    for (const zone of ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'America/New_York', 'Europe/London']) {
      process.env.TZ = zone;
      for (const instant of ['2026-11-17T12:30:00.000Z', '2026-07-01T08:45:00.000Z']) {
        const local = api.toLocalDateTime(instant);
        assert.equal(new Date(local).toISOString(), instant, zone);
      }
    }
  } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous; }
});
