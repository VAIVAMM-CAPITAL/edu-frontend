const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const ts=require('typescript');
test('pause and end saves stay ordered and announce the server unlock once',async()=>{
 let release;const first=new Promise(resolve=>release=resolve);const calls=[];const notices=[];const api={};
 const mutateAsync=async request=>{calls.push(request);if(calls.length===1)await first;return {nextUnlocked:{lessonId:'next',title:'Next video',type:'VIDEO'}};};
 const source=fs.readFileSync('src/features/lessons/hooks/use-lesson-progress.ts','utf8');
 vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:api,Date,Set,Promise,Math,require:name=>name==='react'?{useRef:value=>({current:value}),useCallback:fn=>fn,useEffect:fn=>fn()}:{useUpdateProgress:()=>({mutateAsync})}});
 const hook=api.useSaveVideoProgress({lessonId:'current',courseId:'course',onUnlocked:value=>notices.push(value)});
 hook.saveProgress(0);hook.saveProgress(1);hook.saveNow();
 await new Promise(resolve=>setImmediate(resolve));hook.saveProgress(2);hook.saveNow();
 assert.equal(calls.length,1);release();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls.length,2);assert.equal(calls[0].dto.lastPosition,1);assert.equal(calls[1].dto.lastPosition,2);assert.equal(notices.length,1);
});
