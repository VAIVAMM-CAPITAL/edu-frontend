const { test }=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');const ts=require('typescript');
const fixture=require('./fixtures/paid-invoice.json');
function load(){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src/features/payments/components/invoice-document.tsx'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require(name){if(name==='react/jsx-runtime')return require(name);if(name==='next/image')return {default:'img'};if(name.endsWith('.module.css'))return {default:new Proxy({},{get:(_,key)=>key})};if(name==='@/lib/market')return loadMarket();throw Error(name);}});return exports;}
function loadMarket(){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src/lib/market.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports,Intl,Number,Math,document:undefined});return exports;}
function text(t){return Array.isArray(t)?t.map(text).join(' '):t&&typeof t==='object'?text(t.props?.children):String(t??'');}
function nodes(t){return Array.isArray(t)?t.flatMap(nodes):t&&typeof t==='object'?[t,...nodes(t.props?.children)]:[];}
test('native invoice shows server amounts, plan credit, tax and payment identity without recomputing the charge',()=>{const {InvoiceDocument}=load();const tree=InvoiceDocument({invoice:fixture});const content=text(tree);assert.match(content,/King's Circle plan/);assert.match(content,/₹50,000\.00/);assert.match(content,/₹37,600\.00/);assert.match(content,/₹12,400\.00/);assert.match(content,/CGST @\s*9\s*%/);assert.match(content,/₹945\.77/);assert.doesNotMatch(content,/Total GST|GST 18%|₹1,891\.53/);assert.match(content,/PHNTM-QA/);assert.match(content,/pay_QAFixture/);assert.equal(nodes(tree).filter(n=>['iframe','object','embed','canvas'].includes(n.type)).length,0);});
test('submodule coupons and their server discounts are itemised with the original title',()=>{const {InvoiceDocument}=load();const invoice={...fixture,items:[{...fixture.items[0],name:'Forex — Currency pairs',kind:'SUBMODULE',modules:[],couponCode:'QA10',originalAmount:'499.00',discountAmount:'49.90',upgradeCredit:'0.00',amount:'449.10',gst:undefined}],originalAmount:'499.00',discountAmount:'49.90',upgradeCredit:'0.00',amount:'449.10',gst:undefined};const content=text(InvoiceDocument({invoice}));assert.match(content,/Submodule/);assert.match(content,/QA10/);assert.match(content,/₹49\.90/);assert.match(content,/₹449\.10/);assert.doesNotMatch(content,/Credit for earlier payments|CGST @/);});
test('non-Indian invoices retain their currency and omit GST rows',()=>{const {InvoiceDocument,invoiceMoney}=load();const tree=InvoiceDocument({invoice:{...fixture,currency:'USD',gst:{...fixture.gst,applies:false},items:fixture.items.map(item=>({...item,gst:undefined}))}});assert.doesNotMatch(text(tree),/CGST @|SGST @|Total GST @/);assert.match(text(tree),/\$12,400\.00/);assert.equal(invoiceMoney('not-a-number','USD'),'—');});

test('Billed To includes the full saved location, with IGST instead of CGST/SGST outside Telangana', () => {
    const { InvoiceDocument } = load();
    const gst = { ...fixture.gst, treatment: 'INTER_STATE', cgst: '0.00', sgst: '0.00', igst: fixture.gst.totalGst };
    const content = text(InvoiceDocument({ invoice: { ...fixture, billedToAddress: '12 Example Road, Bengaluru 560001', billedToState: 'Karnataka', billedToCountry: 'India', placeOfSupply: 'Karnataka', gst, items: fixture.items.map(item => ({ ...item, gst })) } }));
    assert.match(content, /12 Example Road, Bengaluru 560001/); assert.match(content, /Karnataka/); assert.match(content, /India/);
    assert.match(content, /IGST @\s*18\s*%/); assert.doesNotMatch(content, /CGST @|SGST @/);
});
test('qualifying exports show the foreign address/country and an explicit zero-rated GST row', () => {
    const { InvoiceDocument } = load();
    const gst = { ...fixture.gst, applies: false, ratePercent: 0, treatment: 'ZERO_RATED_EXPORT', totalGst: '0.00', cgst: '0.00', sgst: '0.00', igst: '0.00' };
    const content = text(InvoiceDocument({ invoice: { ...fixture, currency: 'GBP', billedToAddress: '34 Example Road, London', billedToCountry: 'United Kingdom', placeOfSupply: 'United Kingdom', gst, items: fixture.items.map(item => ({ ...item, gst })) } }));
    assert.match(content, /34 Example Road, London/); assert.match(content, /United Kingdom/); assert.match(content, /GST \(zero-rated export\)/);
    assert.doesNotMatch(content, /CGST @|SGST @|IGST @/);
});
