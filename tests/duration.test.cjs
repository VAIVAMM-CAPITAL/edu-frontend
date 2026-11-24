const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

// Exercise the shared TypeScript utility without a browser or extra test package.
const api = {};
const source = fs.readFileSync(path.join(__dirname, '../src/lib/duration.ts'), 'utf8');
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { exports: api });
const { formatDuration, getVideoDuration, getCourseVideoDuration } = api;
const video = duration => ({ type: 'VIDEO', duration });

test('keeps seconds at minute and hour boundaries', () => {
    for (const [seconds, label] of [[0, '0s'], [1, '1s'], [57, '57s'], [59, '59s'], [60, '1m'], [61, '1m 1s'], [87, '1m 27s'], [94, '1m 34s'], [238, '3m 58s'], [3599, '59m 59s'], [3600, '1h'], [3661, '1h 1m 1s']]) {
        assert.equal(formatDuration(seconds), label);
    }
});
test('does not present missing or invalid metadata as a zero-length video', () => {
    for (const value of [undefined, null, NaN, Infinity, -1]) assert.equal(formatDuration(value), '—');
    assert.equal(getVideoDuration([video(57), video(null)]), null);
    assert.equal(getVideoDuration([video(0)]), null);
    assert.equal(getCourseVideoDuration([{ lessons: [video(57)] }, {}]), null);
});
test('sums video seconds before formatting and excludes readings and quizzes', () => {
    const lessons = [video(57), video(87), video(94), { type: 'TEXT', duration: 300 }, { type: 'QUIZ', duration: 600 }];
    assert.equal(getVideoDuration(lessons), 238);
    assert.equal(formatDuration(getVideoDuration(lessons)), '3m 58s');
});
test('course totals equal the exact section totals', () => {
    const sections = [{ lessons: [video(57)] }, { lessons: [video(87)] }, { lessons: [video(94)] }];
    assert.equal(getCourseVideoDuration(sections), 238);
    assert.equal(getCourseVideoDuration(sections), sections.reduce((sum, section) => sum + getVideoDuration(section.lessons), 0));
    assert.equal(getCourseVideoDuration([]), 0);
    assert.equal(getCourseVideoDuration(undefined), null);
});
