const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const path = require('node:path');
function load(user = null) {
    const exports = {}, requests = [], destinations = [], remembered = [];
    vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/features/courses/components/module-purchase-actions.tsx'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports, require(name) {
        if (name === 'react/jsx-runtime') return require(name);
        if (name === 'next/navigation') return { useRouter: () => ({ push: path => destinations.push(path) }) };
        if (name === '@/lib/store/auth-store') return { useAuthStore: select => select({ user }) };
        if (name === '@/features/cart/hooks/use-cart') return { useAddToCart: () => ({ isPending: false, mutateAsync: async dto => requests.push(dto) }) };
        if (name === '@/lib/auth-return') return { rememberAuthReturn: path => remembered.push(path), authReturnHref: (page, path) => `${page}?redirect=${encodeURIComponent(path)}` };
        if (name === '@/lib/market') return { isPurchasable: course => course.purchasable && course.price !== null, formatMoney: (price, currency) => `${currency} ${price}` };
        if (name === 'sonner') return { toast: { success() {}, error() {} } };
        throw Error(`Unexpected dependency: ${name}`);
    } });
    return { render: course => exports.ModulePurchaseActions({ course }), requests, destinations, remembered };
}
const course = { courseId: 'module-123', title: 'Module', price: '49', currency: 'AED', purchasable: true, sections: [{ lessons: [{ type: 'VIDEO', status: 'READY' }] }] };
function find(tree, type) { if (Array.isArray(tree)) { for (const child of tree) { const found = find(child, type); if (found) return found; } } else if (tree && typeof tree === 'object') { if (tree.type === type) return tree; return find(tree.props?.children, type); } }
test('a visitor keeps the selected module through sign-in without creating a payment or cart item', async () => {
    const h = load();
    await find(h.render(course), 'button').props.onClick();
    assert.equal(h.requests.length, 0);
    assert.equal(h.remembered[0], '/courses/module-123#module-purchase');
    assert.equal(h.destinations[0], '/login?redirect=%2Fcourses%2Fmodule-123%23module-purchase');
});
test('signed-in purchase adds the exact module and opens shared order review before payment', async () => {
    const h = load({ id: 'learner' });
    await find(h.render(course), 'button').props.onClick();
    await new Promise(setImmediate); // Drain the async mutation continuation behind the click handler.
    assert.equal(h.requests[0].courseId, 'module-123');
    assert.equal(h.requests[0].itemType, 'COURSE');
    assert.equal(h.destinations[0], '/learner/cart');
});
test('owned, unpublished-video and unavailable-country modules do not offer purchase buttons', () => {
    const h = load({ id: 'learner' });
    const owned = h.render({ ...course, hasAccess: true });
    assert.equal(find(owned, 'button'), undefined);
    assert.match(find(owned, 'a').props.href, /module-123\/watch$/);
    for (const unavailable of [{ ...course, purchasable: false }, { ...course, sections: [{ lessons: [{ type: 'VIDEO', status: 'DRAFT' }] }] }]) {
        const tree = h.render(unavailable);
        assert.equal(find(tree, 'button'), undefined);
        assert.equal(find(tree, 'a').props.href, '/contact');
    }
});
