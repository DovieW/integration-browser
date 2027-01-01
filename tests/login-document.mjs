import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const origin='https://example.org',url=origin+'/login';
const tab={id:1,url,status:'complete'},frame={frameId:0,documentId:'current',result:url};
const context=vm.createContext({URL,chrome:{runtime:{id:'test'},tabs:{get:async()=>tab},scripting:{executeScript:async()=>[frame]}}});
vm.runInContext(await readFile(new URL('../login-document.js',import.meta.url),'utf8'),context);
const request={id:1,documentId:'current'};
const sender={id:'test',frameId:0,tab,origin,url:origin+'/old',documentId:'current'};
assert.ok(context.sameLoginSender(sender,request,origin));
for(const patch of [{frameId:1},{id:'other'},{origin:'https://other.example.org'},{documentId:'past'},{tab:{id:2}},{documentLifecycle:'cached'}]){
  assert.ok(!context.sameLoginSender({...sender,...patch},request,origin));
}
const check=()=>context.loginDocument(1,url,origin,v=>v===url,'current');
assert.equal(await check(),'current');
for(const [target,key,value] of [[tab,'pendingUrl',url],[tab,'url',origin],[frame,'result',origin],[frame,'documentId','replacement'],[frame,'frameId',1]]){
  const saved=target[key];target[key]=value;
  assert.equal(await check(),undefined);
  target[key]=saved;
}
console.log('Live route and sender checks passed');
