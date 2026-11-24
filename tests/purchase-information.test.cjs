const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, mocks = {}) {
  const exports = {};
  const tags = new Proxy({}, { get: (_, key) => String(key) });
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, file), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, { exports, require(name) {
    if (mocks[name]) return mocks[name];
    if (name === 'react/jsx-runtime') return require(name);
    if (name === 'lucide-react') return tags;
    if (name === 'next/link') return { default: 'Link' };
    if (name === '@/components/ui/button') return { Button: 'button' };
    if (name === '@/lib/market') return { formatMoney: (value, currency) => `${currency} ${Number(value).toFixed(2)}` };
    if (name === './plan-card') return { planButtonLabel: plan => plan.owned ? 'Your current plan' : !plan.canBuy ? 'Included in your plan' : !plan.purchasable ? 'Not available in your country' : 'Buy lifetime access' };
    throw Error(`Unexpected dependency: ${name}`);
  } });
  return exports;
}
function text(tree) { return Array.isArray(tree) ? tree.map(text).join(' ') : tree && typeof tree === 'object' ? text(tree.props?.children) : tree == null ? '' : String(tree); }
function nodes(tree, predicate) { if (Array.isArray(tree)) return tree.flatMap(child => nodes(child, predicate)); if (!tree || typeof tree !== 'object') return []; return [...(predicate(tree) ? [tree] : []), ...nodes(tree.props?.children, predicate)]; }

const base = { courseId: 'real-course', title: 'Module', learningOutcomes: [], requirements: [], targetAudience: [], sections: [{ title: 'Published topic', lessons: [{ lessonId: 'video', type: 'VIDEO', status: 'READY', resources: [{ label: 'Paid notes.pdf', url: 'https://private.example/signed-secret', locked: true }] }, { lessonId: 'draft', type: 'VIDEO', status: 'DRAFT', resources: [{ label: 'Hidden draft notes' }] }] }] };

test('module overview distinguishes missing prerequisites and never exposes resource download URLs', () => {
  const { CourseOverview } = load('../src/features/courses/components/course-overview.tsx');
  const tree = CourseOverview({ course: base });
  assert.match(text(tree), /Topics you’ll study/);
  assert.match(text(tree), /Published topic/);
  assert.match(text(tree), /Prerequisites have not been specified/);
  assert.match(text(tree), /Paid notes.pdf/);
  assert.doesNotMatch(text(tree), /Hidden draft notes/);
  assert.equal(nodes(tree, node => String(node.props?.href).includes('private.example')).length, 0);
});

test('admin-authored outcomes, requirements and audience replace generic fallbacks', () => {
  const { CourseOverview } = load('../src/features/courses/components/course-overview.tsx');
  const content = text(CourseOverview({ course: { ...base, learningOutcomes: ['Understand risk', 'Understand risk', ' '], requirements: ['Know currency pairs'], targetAudience: ['Intermediate learners'] } }));
  assert.match(content, /What you’ll learn/);
  assert.equal(content.match(/Understand risk/g).length, 1);
  assert.match(content, /Know currency pairs/);
  assert.match(content, /Intermediate learners/);
  assert.doesNotMatch(content, /have not been specified/);
});

test('comparison uses module IDs and all-access flags, itemises upgrade credit and blocks unavailable purchases', () => {
  const { PlanComparison } = load('../src/features/plans/components/plan-comparison.tsx');
  const common = { currency: 'AED', price: '100.00', amountDue: '75.00', upgradeCredit: '25.00', purchasable: true, canBuy: true, owned: false, tier: 1, videoCount: 5 };
  const plans = [{ ...common, planId: 'a', name: 'First', modules: [{ courseId: 'one', title: 'Same title' }], includesAllModules: false }, { ...common, planId: 'b', name: 'Second', modules: [{ courseId: 'two', title: 'Same title' }], includesAllModules: true }, { ...common, planId: 'c', name: 'Unavailable', modules: [], includesAllModules: false, price: null, purchasable: false }];
  const clicked = [];
  const tree = PlanComparison({ plans, busyPlan: null, errors: {}, onBuy: plan => clicked.push(plan.planId) });
  const rows = nodes(tree, node => node.type === 'tr' && nodes(node, child => child.type === 'th' && text(child) === 'Same title').length);
  assert.equal(rows.length, 2);
  assert.match(text(rows[0]).replace(/\s+/g, " "), /Included Included Not included/);
  assert.match(text(rows[1]).replace(/\s+/g, " "), /Not included Included Not included/);
  assert.match(text(tree), /Eligible credit/);
  assert.match(text(tree), /AED 75.00/);
  const buttons = nodes(tree, node => node.type === 'button');
  assert.equal(buttons[2].props.disabled, true);
  buttons[0].props.onClick();
  assert.deepEqual(clicked, ['a']);
});

test('admin expectations save only the three metadata fields and retain edits after a failed save', async () => {
  const slots = []; let cursor = 0; const requests = [];
  const { CourseExpectationsEditor } = load('../src/features/courses/components/course-expectations-editor.tsx', {
    react: { useState(initial) { const key = cursor++; if (!(key in slots)) slots[key] = typeof initial === 'function' ? initial() : initial; return [slots[key], value => { slots[key] = typeof value === 'function' ? value(slots[key]) : value; }]; } },
    '@/components/ui/textarea': { Textarea: 'textarea' },
    '@/components/learning/learning-surface': { Panel: 'Panel' },
    '@/features/courses/hooks/use-courses': { useUpdateCourse: () => ({ isLoading: false, mutateAsync: async request => { requests.push(request); throw Error('Connection lost'); } }) },
  });
  const render = () => { cursor = 0; return CourseExpectationsEditor({ course: base }); };
  nodes(render(), node => node.type === 'textarea' && node.props.id === 'expectations-learningOutcomes')[0].props.onChange({ target: { value: ' Understand risk\nUnderstand risk\nRead a chart' } });
  await nodes(render(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} });
  assert.equal(requests[0].id, base.courseId);
  assert.equal(JSON.stringify(requests[0].dto), JSON.stringify({ learningOutcomes: ['Understand risk', 'Read a chart'], targetAudience: [], requirements: [] }));
  assert.match(text(render()), /Your edits are still here/);
  assert.match(nodes(render(), node => node.type === 'textarea')[0].props.value, /Understand risk/);
});
