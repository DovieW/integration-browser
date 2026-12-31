// Only this projection reaches storage. Ignore text, identifiers and payloads.
export const labels = {
  healthy:'Healthy', paused:'Paused', standby:'Standby', auth:'Sign in required',
  unpaired:'Pairing required', error:'Check integration', stale:'Verification overdue',
  coverage:'Coverage overdue', unreachable:'No response', incompatible:'Invalid health report',
  overdue:'Check overdue', empty:'Verified empty', success:'Verified', missing:'No result yet'
};
const minute = 60000;
export function assess(raw, now) {
  if (raw == null) return {state:'unreachable'};
  const invalid={state:'incompatible'};
  if (raw.protocol !== 1 || !['ready','paused','standby','auth','unpaired','error'].includes(raw.state)
    || typeof raw.version !== 'string' || !/^\d{1,5}(\.\d{1,5}){0,3}$/.test(raw.version)) return invalid;
  const record={version:raw.version, state:raw.state, heartbeat:now};
  for (const key of ['attempt','verified','empty','week','range']) {
    const t=raw[key];
    if (t == null) continue;
    if (!Number.isSafeInteger(t) || t<0 || t>now+minute) return invalid;
    record[key]=t;
  }
  const latest=Math.max(record.verified||0,record.empty||0);
  record.result=latest===0?'missing':latest===record.empty?'empty':'success';
  if (raw.state==='ready') {
    if (!record.attempt || now-record.attempt>10*minute) record.state='overdue';
    else if (!latest || now-latest>10*minute) record.state='stale';
    else if (('week' in record && now-record.week>25*minute) ||
             ('range' in record && now-record.range>390*minute)) record.state='coverage';
    else record.state='healthy';
  }
  return record;
}

export function update(previous, raw, now) {
  const report=assess(raw,now);
  const offline=['unreachable','incompatible'].includes(report.state);
  const changed=previous?.state!==report.state;
  const ok=['healthy','paused','standby'].includes(report.state);
  const history=previous?.history || [];
  return {
    ...(offline ? previous : {}), ...report, checked:now,
    failures:ok?0:(previous?.failures||0)+1,
    since:changed?now:previous.since,
    history:changed?[{at:now,state:report.state},...history].slice(0,20):history
  };
}
