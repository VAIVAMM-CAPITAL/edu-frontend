const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const path = require('node:path');
function load(user = null) {
    const exports = {}, requests = [], destinations = [], remembered = [];
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/features/courses/components/section-purchase-actions.tsx'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports, require(name) {
        if (name === 'react') return { useRef: () => ({ current: false }), useState: initial => [initial, () => {}] };
        if (name === 'next/link') return { default: 'a', __esModule: true };
        if (name === '@/components/commerce/purchased-module-badge') return { PurchasedModuleBadge: 'access-badge' };
        if (name === 'lucide-react') return { CheckCircle2: 'svg' };
        if (name === 'react/jsx-runtime') return require(name);
        if (name === 'next/navigation') return { useRouter: () => ({ push: path => destinations.push(path) }) };
        if (name === '@/lib/store/auth-store') return { useAuthStore: select => select({ user }) };
        if (name === '@/features/cart/hooks/use-cart') return { useAddToCart: () => ({ isPending: false, mutateAsync: async dto => requests.push(dto) }) };
        if (name === '@/lib/auth-return') return { rememberAuthReturn: path => remembered.push(path), authReturnHref: (page, path) => `${page}?redirect=${encodeURIComponent(path)}` };
        if (name === '@/lib/market') return { isPurchasable: course => course.purchasable && course.price !== null, formatMoney: (price, currency) => `${currency} ${price}` };
        if (name === 'sonner') return { toast: { success() {}, error() {} } };
        throw Error(`Unexpected dependency: ${name}`);
    } });
    return { render: course => exports.SectionPurchaseActions({ course, section: course.sections[0] }), requests, destinations, remembered };
}
const section = { sectionId: 'section-456', sectionPrice: '5', sectionCurrency: 'USD', sectionPurchasable: true, lessons: [{ lessonId: 'video-789', type: 'VIDEO', status: 'READY' }] };
const course = { courseId: 'module-123', currency: 'USD', sections: [section] };
function nodes(tree, type) {
    if (Array.isArray(tree)) return tree.flatMap(child => nodes(child, type));
    if (!tree || typeof tree !== 'object') return [];
    return [...(tree.type === type ? [tree] : []), ...nodes(tree.props?.children, type)];
}
test('visitor sign-in retains the exact chosen submodule', async () => {
    const h = load();
    await nodes(h.render(course), 'button')[1].props.onClick();
    assert.equal(h.requests.length, 0);
    assert.equal(h.remembered[0], '/courses/module-123#submodule-section-456');
    assert.match(h.destinations[0], /^\/login\?redirect=/);
});
test('buying a submodule sends its identifiers and opens shared checkout', async () => {
    const h = load({ id: 'learner' });
    nodes(h.render(course), 'button')[1].props.onClick();
    await new Promise(setImmediate);
    assert.deepEqual(JSON.parse(JSON.stringify(h.requests)), [{ itemType: 'SECTION', courseId: 'module-123', sectionId: 'section-456' }]);
    assert.equal(h.destinations[0], '/learner/cart');
});
test('simultaneous clicks cannot add the same submodule twice', async () => {
    const h = load({ id: 'learner' });
    const buttons = nodes(h.render(course), 'button');
    buttons[0].props.onClick(); buttons[1].props.onClick();
    await new Promise(setImmediate);
    assert.equal(h.requests.length, 1);
});
test('full module and individual section ownership both show the first video instead of rebuy', () => {
    const h = load({ id: 'learner' });
    for (const ownership of [{ hasAccess: true }, { accessibleSectionIds: ['section-456'] }]) {
        const tree = h.render({ ...course, ...ownership });
        assert.equal(nodes(tree, 'button').length, 0);
        assert.equal(nodes(tree, 'a')[0].props.href, '/learner/courses/module-123/watch?watchId=video-789');
    }
});
test('unpriced or unready content never offers separate checkout', () => {
    const h = load({ id: 'learner' });
    for (const unavailable of [{ ...section, sectionPurchasable: false }, { ...section, sectionPrice: null }, { ...section, lessons: [{ type: 'VIDEO', status: 'DRAFT' }] }]) {
        assert.equal(nodes(h.render({ ...course, sections: [unavailable] }), 'button').length, 0);
    }
});
