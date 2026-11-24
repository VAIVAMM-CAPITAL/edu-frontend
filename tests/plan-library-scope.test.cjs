const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
function load(name) { const exports = {}; vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/features/courses/', name), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports }); return exports; }
const { scopeLibraryToPlan } = load('plan-library-scope.ts');
const video = (lessonId, duration) => ({ lessonId, duration, title: lessonId });
const modules = [
    { courseId: 'forex', sections: [{ sectionId: 'foundation', videos: [video('v1', 60)] }, { sectionId: 'advanced', videos: [video('v2', 120)] }], videoCount: 2, duration: 180 },
    { courseId: 'gold', sections: [{ sectionId: 'gold-1', videos: [video('v3', 90)] }] },
    { courseId: 'empty', sections: [{ sectionId: 'empty-1', videos: [] }] },
];
test('plan filter keeps exactly assigned submodules, with correct card totals', () => {
    const filtered = scopeLibraryToPlan(modules, { includesAllModules: false, modules: [{ courseId: 'forex', complete: false, sectionIds: ['foundation'] }] });
    assert.equal(filtered.length, 1); assert.equal(filtered[0].courseId, 'forex');
    assert.equal(filtered[0].sections.length, 1); assert.equal(filtered[0].sections[0].sectionId, 'foundation');
    assert.equal(filtered[0].videoCount, 1); assert.equal(filtered[0].duration, 60);
    assert.equal(modules[0].sections.length, 2);
});
test('Elite includes every populated module; All plans also hides zero-video cards', () => {
    for (const plan of [undefined, { includesAllModules: true, modules: [] }]) {
        const result = scopeLibraryToPlan(modules, plan);
        assert.equal(result.length, 2); assert.equal(result.reduce((sum, item) => sum + item.videoCount, 0), 3);
    }
});
test('partial plans without assignments fail closed, and unknown assignments add nothing', () => {
    for (const assignment of [{ courseId: 'forex', complete: false }, { courseId: 'forex', sectionIds: ['missing'] }]) assert.equal(scopeLibraryToPlan(modules, { includesAllModules: false, modules: [assignment] }).length, 0);
});
test('archived and zero-video enrolments are hidden without removing their history', () => {
    const { isVisibleLearningCourse } = load('catalogue-visibility.ts');
    assert.equal(isVisibleLearningCourse({ courseId: 'empty', course: { availableVideoCount: 0 } }), false);
    assert.equal(isVisibleLearningCourse({ courseId: 'old', status: 'ARCHIVED' }), false);
    assert.equal(isVisibleLearningCourse({ courseId: 'ready', videoCount: 2 }), true);
});
