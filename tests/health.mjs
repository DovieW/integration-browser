import assert from 'node:assert/strict';
import {update,assess} from '../hub/health.mjs';
const now=Date.now(), old=now-660000;
const fresh={protocol:1,version:'1.2',state:'ready',attempt:now,verified:now,secret:'private'};
for(const [fields,state] of [
  [{},'healthy'],[{verified:old},'stale'],[{verified:old,empty:now},'healthy'],
  [{attempt:old},'overdue'],[{week:0},'coverage'],[{range:0},'coverage'],
  [{verified:now+120000},'incompatible'],[{version:'private'},'incompatible'],
  [{state:'auth'},'auth'],[{state:'standby'},'standby'],[{state:'paused'},'paused']
]) assert.equal(assess({...fresh,...fields},now).state,state);
let report=update(undefined,fresh,now);
report=update(report,null,now+1);
assert.equal(report.heartbeat,now);
assert.equal(report.state,'unreachable');
assert.equal(report.failures,1);
report=update(report,null,now+2);
assert.equal(report.history.length,2);
for(let i=3;i<=50;i++)report=update(report,i%2?null:fresh,now+i);
assert.equal(report.history.length,20);
assert.equal(report.failures,0);
assert.ok(!JSON.stringify(report).includes('private'));
console.log('Health validation, stale coverage, privacy, failure counts and history passed');
