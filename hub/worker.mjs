import roster from './registry.mjs';
import {update} from './health.mjs';

let pending;
async function request(id) {
  let timer;
  try {
    return await Promise.race([
      chrome.runtime.sendMessage(id,{type:'integration-health',protocol:1}),
      new Promise(resolve=>{ timer=setTimeout(()=>resolve(null),4000); })
    ]);
  } catch { return null; }
  finally { clearTimeout(timer); }
}

async function poll() {
  const {reports={}}=await chrome.storage.local.get('reports');
  const next={};
  for (const [id,name] of Object.entries(roster)) {
    const raw=await request(id);
    next[name]=update(reports[name],raw,Date.now());
  }
  const issues=Object.values(next).filter(r=>r.failures>0).length;
  await chrome.storage.local.set({reports:next,checked:Date.now()});
  await chrome.action.setBadgeBackgroundColor({color:'#B74324'});
  await chrome.action.setBadgeText({text:issues?String(issues):''});
  await chrome.action.setTitle({title:issues?'Integration Hub · '+issues+' need attention':'Integration Hub'});
}
function refresh() {
  return pending??=poll().finally(()=>{pending=undefined});
}
async function start(){
  if (!await chrome.alarms.get('health')) await chrome.alarms.create('health',{periodInMinutes:1});
  await refresh();
}
chrome.runtime.onInstalled.addListener(start);
chrome.runtime.onStartup.addListener(start);
chrome.alarms.onAlarm.addListener(alarm=>{if(alarm.name==='health')void refresh()});
chrome.runtime.onMessage.addListener((msg,sender,respond)=>{
  if(sender.url!==chrome.runtime.getURL('index.html')||msg?.type!=='refresh')return;
  refresh().then(()=>respond(true),()=>respond(false));
  return true;
});
