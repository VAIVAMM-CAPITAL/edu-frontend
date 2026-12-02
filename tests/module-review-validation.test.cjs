const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const moduleExports = {};
new Function('exports', 'require', ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/features/courses/review-validation.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(moduleExports, require);
const { reviewSchemaFor } = moduleExports;
test('approval accepts empty hidden rejection reason and optional notes', () => {
  assert.equal(reviewSchemaFor('approve').safeParse({ reviewNotes: '', rejectionReason: '' }).success, true);
});
test('reject validates only its visible reason and trims whitespace', () => {
  assert.equal(reviewSchemaFor('reject').safeParse({ reviewNotes: '', rejectionReason: '   ' }).success, false);
  assert.deepEqual(reviewSchemaFor('reject').parse({ rejectionReason: ' Fix the recording. ', reviewNotes: '' }).rejectionReason, 'Fix the recording.');
});
test('request changes requires visible notes, not hidden rejection reason', () => {
  assert.equal(reviewSchemaFor('changes').safeParse({ reviewNotes: ' ', rejectionReason: 'old reason' }).success, false);
  assert.equal(reviewSchemaFor('changes').safeParse({ reviewNotes: 'Add captions.', rejectionReason: '' }).success, true);
  assert.equal(reviewSchemaFor('approve').safeParse({ reviewNotes: '', rejectionReason: '' }).success, true);
});
