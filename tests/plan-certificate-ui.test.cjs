const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const path = require('node:path');
function render({ certificates = [], plans = [] } = {}) {
 const exports = {};
 const source=fs.readFileSync(path.join(__dirname,'../src/app/(authenticated)/learner/(with-header)/certificates/page.tsx'),'utf8');
 vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,{exports,require(name){
  if(name==='react/jsx-runtime')return require(name);
  if(name==='next/link')return {__esModule:true,default:'a'};
  if(name==='@tanstack/react-query')return {useQuery:({queryKey})=>({data:queryKey.includes('plan-progress')?plans:certificates,isLoading:false,isError:false})};
  if(name.includes('certificates.api'))return {certificateKeys:{all:['certificates'],mine:()=>['certificates','mine']},certificatesApi:{},certificatePdfUrl:n=>`/api/certificates/${n}/pdf`};
  if(name.includes('auth-store'))return {useAuthStore:select=>select({user:{id:'qa',publicId:'PHNTM-QA'}})};
  if(name==='lucide-react')return {Award:'svg',Download:'svg',RefreshCw:'svg'};
  if(name.includes('module-suggestions'))return {ModuleSuggestions:'aside'};
  if(name.includes('learning-surface'))return {LearningSurface:'main',Panel:'section',LearningPageHeader:'header'};
  if(name.endsWith('/button'))return {Button:'button'};
  if(name.endsWith('/skeleton'))return {Skeleton:'span'};
  throw Error(name);
 }});
 return exports.default();
}
function nodes(tree){if(Array.isArray(tree))return tree.flatMap(nodes);if(!tree||typeof tree!=='object')return [];return [tree,...nodes(tree.props?.children)];}
function text(tree){if(Array.isArray(tree))return tree.map(text).join(' ');return tree&&typeof tree==='object'?text(tree.props?.children):String(tree??'');}
test('standalone purchases do not imply a certificate',()=>{
 const tree=render();assert.match(text(tree),/No certificates yet/);
 assert.match(nodes(tree).find(n=>n.type==='header').props.description,/Standalone modules and submodules do not issue certificates/);
 assert.equal(nodes(tree).filter(n=>n.type==='a'&&n.props.download).length,0);
});
test('partial plan shows real completion and the next required module',()=>{
 const tree=render({plans:[{planId:'elite',planName:'Elite Circle',modulesCompleted:1,modulesTotal:3,progress:35,nextModule:{courseId:'risk',title:'Risk'}}]});
 assert.match(text(tree),/Elite Circle/);assert.match(text(tree),/1 \/ 3\s+modules complete/);
 assert.equal(nodes(tree).find(n=>n.props?.role==='progressbar').props['aria-valuenow'],35);
 assert.equal(nodes(tree).find(n=>n.type==='a'&&text(n).includes('Continue:')).props.href,'/learner/courses/risk/watch');
});
test('earned certificates show the plan title and owner-protected PDF URL',()=>{
 const tree=render({certificates:[{certificateNumber:'PKP-000001',planId:'elite',planName:'Elite Circle',issuedAt:'2026-11-23T00:00:00Z',finalQuizScore:90,currentCurriculumComplete:true}]});
 assert.match(text(tree),/Elite Circle/);
 assert.equal(nodes(tree).find(n=>n.type==='a'&&n.props.download).props.href,'/api/certificates/PKP-000001/pdf');
});
