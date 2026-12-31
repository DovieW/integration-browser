// Run from a checkout with Playwright and its bundled Chromium installed.
import {createRequire} from 'node:module';
import {mkdtemp, mkdir, copyFile, writeFile, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const {chromium}=createRequire(join(process.cwd(),'package.json'))('@playwright/test');
const temp=await mkdtemp(join(tmpdir(),'temporary-tabs-'));
const dir=join(temp,'extension');
let context;
try {
  await mkdir(dir);
  await copyFile(new URL('../temporary-tabs.mjs',import.meta.url),join(dir,'tabs.mjs'));
  await copyFile(new URL('../pinned-tabs.mjs',import.meta.url),join(dir,'pinned.mjs'));
  await writeFile(join(dir,'manifest.json'),JSON.stringify({
    manifest_version:3,name:'Test tabs',version:'1',permissions:['storage','tabGroups'],
    host_permissions:['https://example.org/*'],background:{service_worker:'worker.js',type:'module'}
  }));
  await writeFile(join(dir,'worker.js'),"import {temporaryTabs} from './tabs.mjs'; import {ensurePinned} from './pinned.mjs'; Object.assign(globalThis,{temporaryTabs,ensurePinned});");
  context=await chromium.launchPersistentContext(join(temp,'profile'),{channel:'chromium',headless:true,
    args:['--disable-extensions-except='+dir,'--load-extension='+dir]});
  await context.route('https://example.org/**',r=>r.fulfill({contentType:'text/html',body:'<main></main>'}));
  const worker=context.serviceWorkers()[0]??await context.waitForEvent('serviceworker');
  const result=await worker.evaluate(async()=>{
    const title='Orders · Check stock';
    const tabs=temporaryTabs(title);
    const windowId=(await chrome.windows.getCurrent()).id;
    function role(name){
      const url='https://example.org/'+name;
      return {name,url,matches:value=>value===url,idle:async()=>true};
    }
    const home=role('home');
    const anchors=await Promise.all(Array.from({length:10},()=>ensurePinned(home,windowId)));
    if (new Set(anchors.map(t=>t.id)).size!==1 || !anchors[0].pinned) throw Error('Duplicate or unpinned anchor');
    await chrome.tabs.update(anchors[0].id,{pinned:false});
    await chrome.storage.session.clear();
    const restored=await ensurePinned(home,windowId);
    if (!restored.pinned || restored.id!==anchors[0].id) throw Error('Lost restored anchor');
    const a=role('first'),b=role('second');
    const copies=await Promise.all(Array.from({length:10},()=>tabs.open(a,windowId)));
    const second=await tabs.open(b,windowId);
    const group=await chrome.tabGroups.get(second.groupId);
    const grouped=await chrome.tabs.query({groupId:group.id});
    const restarted=temporaryTabs(title);
    const reused=await restarted.open(a,windowId);
    for(let i=0;i<100 && (await chrome.tabs.get(reused.id)).status!=="complete";i++) await new Promise(r=>setTimeout(r,20));
    const protectedTab=await restarted.close({...a,idle:async()=>false});
    await chrome.tabs.update(second.id,{active:true});
    const active=await restarted.close(b);
    const closed=await restarted.close(a);
    await chrome.storage.session.clear();
    const refused=await restarted.open(b,windowId).then(()=>false,()=>true);
    return [new Set(copies.map(t=>t.id)).size,group.title,grouped.length,grouped.every(t=>!t.pinned),
      reused.id===copies[0].id,protectedTab,active,closed,refused];
  });
  assert.deepEqual(result,[1,'Orders · Check stock',2,true,true,false,false,true,true]);
  console.log('Temporary tab reuse, grouping, cleanup and ownership checks passed');
} finally {
  await context?.close();
  await rm(temp,{recursive:true,force:true});
}
