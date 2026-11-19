import {test} from 'node:test';
import assert from 'node:assert/strict';
import {journalLine,journalResult,finishJournal} from './work-journal';
test('journal summaries remove markdown noise and keep three short unique lines',()=>{
  const result=journalResult('# 완료\n- **화면 수정**\n- [검증 통과](https://example.com)\n- 화면 수정\n```ts\nsecret code\n```\n추가 설명');
  assert.deepEqual(result,['완료','화면 수정','검증 통과']);
  assert.equal(journalLine('x'.repeat(400)).length,150);
});

test('compact journals retain at most two short result lines',()=>{
  const log: import('./types').WorkLog={id:'erin',request:'요약',startedAt:1,status:'running',items:[]};
  finishJournal(log,'가'.repeat(140)+'\n둘째 결과\n셋째 결과',undefined,true);
  assert.equal(log.items.length,2);
  assert.equal(log.items[0].length,100);
});
