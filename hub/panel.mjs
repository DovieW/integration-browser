import {labels} from './health.mjs';
const reports=document.querySelector('#reports');
const status=document.querySelector('#status');
const refresh=document.querySelector('#refresh');
const advice={
  auth:'Open the integration and sign in again.',
  unpaired:'Open the integration to finish pairing.',
  unreachable:'Check that the extension is enabled and installed in this profile.',
  incompatible:'Check the extension version and reporting configuration.',
  error:'Open the integration for details about the failed check.',
  stale:'The worker responded, but its last verified result is overdue.',
  overdue:'The worker responded, but its scheduled check is overdue.',
  coverage:'A longer scan is overdue. Check the individual dates before relying on them.'
};
function el(tag,text){
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  return node;
}
const stamp=t=>t?new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'No record';
async function render(){
  const {reports:data={},checked}=await chrome.storage.local.get(['reports','checked']);
  const opened=new Set([...reports.querySelectorAll('details[open]')].map(d=>d.dataset.key));
  reports.replaceChildren();
  const delayed=!checked||Date.now()-checked>150000;
  status.textContent=(!checked?'Waiting for first check':delayed?'Hub check overdue · Last checked '+stamp(checked):'Checked '+stamp(checked));
  for(const [name,r] of Object.entries(data)){
    const card=el('article'), heading=el('div'), badge=el('b',delayed?'Check overdue':labels[r.state]);
    heading.className='row';
    badge.className=delayed||r.failures?'warn':r.state==='healthy'?'':'neutral';
    heading.append(el('h2',name[0].toUpperCase()+name.slice(1)),badge);
    card.append(heading);
    if(advice[r.state])card.append(el('p',advice[r.state]));
    const list=el('dl');
    function line(label,value){list.append(el('dt',label),el('dd',value))}
    line('Last response',stamp(r.heartbeat));
    line('Last attempt',stamp(r.attempt));
    line('Last verified',stamp(r.verified));
    if(r.empty)line('Confirmed empty',stamp(r.empty));
    if('week' in r)line('7-day scan',stamp(r.week));
    if('range' in r)line('6-week scan',stamp(r.range));
    if(r.failures)line('Checks with issues',r.failures);
    const details=el('details'),history=el('ol');
    details.dataset.key=name;
    details.open=opened.has(name);
    for(const item of r.history){
      const row=el('li');
      row.append(el('span',labels[item.state]),el('small',stamp(item.at)));
      history.append(row);
    }
    details.append(el('summary','Status history'+(r.version?' · v'+r.version:'')),history);
    card.append(list,details);
    reports.append(card);
  }
}
refresh.onclick=async()=>{
  refresh.disabled=true;
  try{
    if(!await chrome.runtime.sendMessage({type:'refresh'}))throw Error();
    await render();
  }catch{status.textContent='Unable to check. Try again in a minute.'}
  finally{refresh.disabled=false}
};
chrome.storage.onChanged.addListener(()=>void render());
setInterval(render,30000);
void render();
