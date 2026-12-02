const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const exportsObject={};
new Function('exports',ts.transpileModule(fs.readFileSync(require('node:path').join(__dirname,'../src/features/blogs/posted-time.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(exportsObject);
const {postedTime}=exportsObject;
const iso='2026-12-02T05:30:00Z';const start=Date.parse(iso);
test('posted age uses publication time with minute, hour and day boundaries',()=>{
 assert.equal(postedTime(iso,start),'Posted just now');
 assert.equal(postedTime(iso,start+5*60000),'Posted 5 min ago');
 assert.equal(postedTime(iso,start+60*60000),'Posted 1 hour ago');
 assert.equal(postedTime(iso,start+24*60*60000),'Posted 1 day ago');
 assert.equal(postedTime(iso,start-60000),'Posted just now');
});
