import {createRequire} from 'node:module';
import {mkdtemp, mkdir, writeFile, symlink, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const {chromium}=createRequire(join(process.cwd(),'package.json'))('@playwright/test');
const temp=await mkdtemp(join(tmpdir(),'hub-test-'));
const root=fileURLToPath(new URL('../',import.meta.url));
const base=join(temp,'.local/share/integration-browser');
const hub=join(base,'hub'), client=join(temp,'client');
function install(...args){
  return execFileSync(join(root,'install'),['hub',...args],{env:{...process.env,HOME:temp},encoding:'utf8'}).trim();
}
let context;
try{
  const id=install('--id');
  await mkdir(join(base,'extensions'),{recursive:true});
  await mkdir(client);
  await symlink(client,join(base,'extensions','inventory'));
  await writeFile(join(client,'manifest.json'),JSON.stringify({name:'Fixture',version:'1',manifest_version:3,
    externally_connectable:{ids:[id]},background:{service_worker:'fixture.js'}}));
  await writeFile(join(client,'fixture.js'),`
    globalThis.state='ready';
    chrome.runtime.onMessageExternal.addListener((msg,sender,send)=>{
      if(sender.id==='${id}'&&msg.type==='integration-health'&&!sender.tab)
        send({protocol:1,state:state,attempt:Date.now(),verified:Date.now(),version:'1.2',
          week:Date.now(),range:Date.now(),privateField:'do not store'});
    });`);
  install('inventory');
  const dirs=[hub,client].join(',');
  context=await chromium.launchPersistentContext(join(temp,'profile'),{channel:'chromium',headless:true,
    args:['--disable-extensions-except='+dirs,'--load-extension='+dirs]});
  const page=await context.newPage();
  await page.setViewportSize({width:380,height:520});
  await page.goto('chrome-extension://'+id+'/index.html');
  const check=page.getByText('Check now');
  await check.click();
  await page.getByText('Healthy',{exact:true}).first().waitFor({state:'attached',timeout:5000});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.ok(!JSON.stringify(await page.evaluate(()=>chrome.storage.local.get())).includes('do not store'));
  const worker=context.serviceWorkers().find(w=>w.url().endsWith('fixture.js'));
  await worker.evaluate(()=>{globalThis.state='auth'});
  await check.click();
  await page.locator('b',{hasText:'Sign in required'}).waitFor({timeout:5000});
  assert.equal(await page.evaluate(()=>chrome.action.getBadgeText({})),'1');
  await worker.evaluate(()=>{globalThis.state='ready'});
  await check.click();
  await page.locator('b',{hasText:'Healthy'}).waitFor({timeout:5000});
  assert.equal(await page.evaluate(()=>chrome.action.getBadgeText({})),'');
  await page.locator('summary').click();
  assert.ok(await page.locator('li').count()>=3);
  if(process.env.HUB_SCREENSHOT)await page.screenshot({path:process.env.HUB_SCREENSHOT});
  console.log('Packaged hub, external queries, badge, privacy, dashboard and recovery passed');
}finally{await context?.close();await rm(temp,{recursive:true,force:true})}
