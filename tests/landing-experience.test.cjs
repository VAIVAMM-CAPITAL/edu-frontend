const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const sample = [
    { courseId: 'risk-id', title: 'Basic Risk Management', price: '49', currency: 'AED', videoCount: 2, duration: 125, sections: [{ videos: [{ lessonId: 'real-video', title: 'The risk mindset', duration: 125 }] }] },
    { courseId: 'forex-id', title: 'Introduction to Forex', price: '99', currency: 'AED', videoCount: 1, duration: 100, sections: [] },
    { courseId: 'psychology-id', title: 'Psychology and Risk Deep Dive', price: null, currency: 'AED', videoCount: 1, duration: 100, sections: [] },
];
function mount(file, data = sample) {
    const slots = [];
    let cursor = 0;
    const exports = {};
    const react = { useState(initial) { const key = cursor++; if (!(key in slots)) slots[key] = initial; return [slots[key], next => { slots[key] = typeof next === 'function' ? next(slots[key]) : next; }]; } };
    const tags = new Proxy({}, { get: (_, key) => String(key) });
    const library = { useVideoLibrary: () => ({ data: { data }, isLoading: false, isError: false }) };
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports, require(name) {
        if (name === 'react') return react;
        if (name === 'react/jsx-runtime') return require(name);
        if (name === 'framer-motion') return { motion: tags, AnimatePresence: 'AnimatePresence', useReducedMotion: () => true };
        if (name.endsWith('.module.css')) return { default: tags };
        if (name === '@/features/courses/video-library.api') return library;
        if (name === '@/features/courses/module-story') return { moduleStory: () => ({ focus: 'Study the topic', outcome: 'Learn the reasoning' }) };
        if (name === '@/lib/duration') return { formatDuration: value => `${value}s` };
        if (name === 'next/link' || name === 'next/image') return { default: name };
        if (name === '@/components/commerce/course-price') return { CoursePrice: 'CoursePrice' };
        if (name === 'lucide-react') return tags;
        throw Error(`Unexpected dependency: ${name}`);
    } });
    return () => { cursor = 0; return Object.values(exports)[0](); };
}
function nodes(tree, predicate) {
    if (Array.isArray(tree)) return tree.flatMap(child => nodes(child, predicate));
    if (!tree || typeof tree !== 'object') return [];
    return [...(predicate(tree) ? [tree] : []), ...nodes(tree.props?.children, predicate)];
}
function text(tree) { return Array.isArray(tree) ? tree.map(text).join(' ') : tree && typeof tree === 'object' ? text(tree.props?.children) : tree == null ? '' : String(tree); }

test('public walkthrough uses real curriculum IDs without mounting a video or changing learning progress', () => {
    const render = mount('../src/features/prime-landing/components/experience/LearningExperience.tsx');
    const tree = render();
    assert.match(text(tree), /The risk mindset/);
    assert.ok(nodes(tree, node => node.props?.href === '/courses/risk-id').length);
    assert.equal(nodes(tree, node => ['video', 'iframe'].includes(node.type)).length, 0);
    assert.match(text(tree), /Full videos require paid access/);
});

test('example knowledge check provides feedback locally and keeps certification a preview', () => {
    const render = mount('../src/features/prime-landing/components/experience/LearningExperience.tsx');
    nodes(render(), node => node.type === 'button' && text(node).includes('Check'))[0].props.onClick();
    let tree = render();
    nodes(tree, node => node.type === 'button' && /\b100\s+units/.test(text(node)))[0].props.onClick();
    tree = render();
    assert.match(text(tree), /Correct/);
    assert.match(text(tree), /does not count towards your course quiz/);
    nodes(tree, node => node.type === 'button' && text(node).includes('Achieve'))[0].props.onClick();
    tree = render();
    assert.match(text(tree), /CERTIFICATE PREVIEW/);
    assert.match(text(tree), /Complete your purchased plan/);
});

test('path selection recommends only available catalogue records and preserves their country prices', () => {
    const render = mount('../src/features/prime-landing/components/experience/FindYourPath.tsx');
    nodes(render(), node => node.type === 'button' && text(node).includes('steadier process'))[0].props.onClick();
    const tree = render();
    const prices = nodes(tree, node => node.type === 'CoursePrice').map(node => node.props.course);
    assert.deepEqual(prices.map(item => item.courseId), ['risk-id', 'psychology-id']);
    assert.equal(prices[0].currency, 'AED');
    assert.equal(prices[1].price, null);
    assert.equal(nodes(tree, node => node.props?.href === '/courses/forex-id').length, 0);
});
