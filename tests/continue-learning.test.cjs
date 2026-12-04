const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, mocks = {}) {
    const exports = {};
    const tags = new Proxy({}, { get: (_, key) => String(key) });
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports, require(name) {
        if (mocks[name]) return mocks[name];
        if (name === "./catalogue-visibility") return load("../src/features/courses/catalogue-visibility.ts");
        if (name === 'react/jsx-runtime') return require(name);
        if (name === 'react') return { useState: initial => [initial, () => {}], useId: () => 'card-test' };
        if (name === 'lucide-react') return tags;
        if (name === 'next/link' || name === 'next/image') return { default: name };
        if (name.endsWith('.module.css')) return { default: tags };
        if (name === '@/lib/utils') return { cn: (...items) => items.filter(Boolean).join(' ') };
        if (name === '@/lib/duration') return { formatDuration: value => `${value}s` };
        if (name === '@/features/courses/module-story') return { moduleStory: () => ({ theme: 'crypto', focus: 'Topic', outcome: 'Outcome' }) };
        if (name === './module-artwork') return { ModuleArtwork: 'ModuleArtwork' };
        if (name === '@/components/commerce/purchased-module-badge') return { PurchasedModuleBadge: 'AccessBadge', PURCHASED_MODULE_MESSAGE: 'This content is already in your learning access' };
        if (name === '@/components/commerce/course-price') return { CoursePrice: 'CoursePrice' };
        throw Error(`Unexpected dependency: ${name}`);
    } });
    return exports;
}
function nodes(tree, predicate) {
    if (Array.isArray(tree)) return tree.flatMap(child => nodes(child, predicate));
    if (!tree || typeof tree !== 'object') return [];
    return [...(predicate(tree) ? [tree] : []), ...nodes(tree.props?.children, predicate)];
}
const { continueCandidates, isModuleComplete } = load('../src/features/courses/continue-learning.ts');
test('continue candidates exclude empty and revoked modules; current progress decides completion for old enrolments', () => {
    const courses = ['ready', 'empty', 'completed', 'revoked', 'dated'].map(courseId => ({ courseId }));
    const enrollments = courses.map(course => ({ ...course, status: 'ACTIVE' }));
    enrollments[2].status = 'COMPLETED'; enrollments[3].status = 'REVOKED'; enrollments[4].completedAt = '2026-11-20';
    const library = courses.filter(course => course.courseId !== 'empty').map(course => ({ ...course, videoCount: 2 }));
    assert.deepEqual(Array.from(continueCandidates(enrollments, courses, library), course => course.courseId), ['ready', 'completed', 'dated']);
    assert.equal(courses.length, 5);
});
test('saved completion removes an ACTIVE module; an unfinished quiz or empty progress is not completion', () => {
    assert.equal(isModuleComplete({ progress: '100.00', lessons: [], moduleCompleted: true }), true);
    assert.equal(isModuleComplete({ progress: '100.00', lessons: [], moduleCompleted: false }), false);
    assert.equal(isModuleComplete({ progress: '0', lessons: [{ completed: true }, { completed: true }] }), true);
    assert.equal(isModuleComplete({ progress: '95', lessons: [{ type: 'VIDEO', completed: true }, { type: 'QUIZ', completed: false }] }), false);
    assert.equal(isModuleComplete({ progress: '0', lessons: [] }), false);
    assert.equal(isModuleComplete({ progress: '26', lessons: [{ completed: false }] }), false);
});
test('available video metadata wins over a shallow course response; empty outlines are explicitly unavailable', () => {
    const { CourseCard } = load('../src/components/cards/course-card.tsx', { '@/features/courses/components/module-card': { ModuleCard: 'ModuleCard' } });
    const course = { courseId: 'blockchain', title: 'Blockchain Fundamentals', sections: [], hasAccess: true, isPurchased: true, price: '49', currency: 'AED' };
    const available = CourseCard({ course, libraryModule: { videoCount: 3, duration: 345, sections: [{ sectionId: 'section' }] } });
    assert.equal(available.props.playable, true); assert.equal(available.props.mediaLabel, 'Video module');
    assert.equal(available.props.module.videoCount, 3); assert.equal(available.props.module.duration, 345); assert.equal(available.props.module.isPurchased, true);
    const empty = CourseCard({ course, libraryModule: null });
    assert.equal(empty.props.playable, false); assert.equal(empty.props.mediaLabel, 'Videos coming soon');
});
test('paid videos remain watchable for replay; paid empty outlines show curriculum and keep ownership', () => {
    const { ModuleCard } = load('../src/features/courses/components/module-card.tsx');
    const module = { courseId: 'paid-module', title: 'Module', hasAccess: true, isPurchased: true, price: '49', currency: 'AED' };
    const ready = ModuleCard({ module, place: 'learner', playable: true });
    assert.ok(nodes(ready, node => node.props?.href === '/learner/courses/paid-module/watch').length);
    const empty = ModuleCard({ module, place: 'learner', playable: false });
    assert.equal(nodes(empty, node => node.props?.href?.endsWith('/watch')).length, 0);
    assert.ok(nodes(empty, node => node.props?.['aria-label'] === 'View curriculum: Module').length);
    assert.equal(nodes(empty, node => node.type === 'CoursePrice').length, 0);
    assert.equal(nodes(empty, node => node.props?.children === 'Bought').length, 1);
    assert.equal(nodes(empty, node => node.type === 'h3')[0].props.children, 'Module');
    const included = ModuleCard({ module: { ...module, isPurchased: false } });
    assert.equal(nodes(included, node => node.props?.children === 'Included').length, 1);
    const partial = ModuleCard({ module: { ...module, isPurchased: false, hasAccess: false, hasSectionAccess: true } });
    assert.equal(nodes(partial, node => node.props?.children === 'Partial access').length, 1);
});

test('withdrawn Blockchain Fundamentals is removed from learner visibility and continue candidates only', () => {
    const { isVisibleLearningCourse } = load('../src/features/courses/catalogue-visibility.ts');
    const course = { courseId: 'c120c807-3683-4fd7-b46c-0bb560786139', title: 'Blockchain Fundamentals' };
    assert.equal(isVisibleLearningCourse(course), false);
    assert.equal(isVisibleLearningCourse({ courseId: 'other-course' }), true);
    assert.equal(continueCandidates([{ ...course, status: 'ACTIVE' }], [course], [{ ...course, videoCount: 2 }]).length, 0);
});


test('My Learning and player percentages use the same rounding and backend completion flag', () => {
    const { learningProgressPercentage, presentLearningProgress } = load('../src/lib/learning-progress.ts');
    const current = { progress: '26.09', moduleCompleted: false };
    const card = presentLearningProgress('ACTIVE', current);
    assert.equal(card.percent, learningProgressPercentage(current.progress));
    assert.equal(card.percent, 26);
    assert.equal(card.label, 'In progress');
    assert.equal(presentLearningProgress('COMPLETED', current).label, 'In progress');
    assert.equal(presentLearningProgress('ACTIVE', { progress: '100', moduleCompleted: true }).label, 'Completed');
    assert.equal(presentLearningProgress('ACTIVE', { progress: '100', moduleCompleted: false }).label, 'In progress');
    assert.equal(presentLearningProgress('ACTIVE', undefined).percent, null);
    assert.equal(presentLearningProgress('ACTIVE', undefined, true).label, 'Progress unavailable');
    assert.equal(presentLearningProgress('REVOKED', undefined).percent, null);
    assert.equal(learningProgressPercentage('bad data'), 0);
});
