const { _electron: electron } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
async function wait(page, predicate, timeout = 40000) {
  for (let i = 0; i < timeout / 50; i++) {
    const snapshot = await page.evaluate(() => window.office.snapshot());
    if (predicate(snapshot)) return snapshot;
    await page.waitForTimeout(50);
  }
  throw new Error('connection recovery UI timeout');
}
(async () => {
  const root = fs.mkdtempSync(path.join(process.cwd(), '.test-artifacts/connection-recovery-'));
  const data = path.join(root, 'data');
  const project = path.join(root, 'project');
  const stub = path.join(root, 'codex-stub');
  fs.mkdirSync(data); fs.mkdirSync(project);
  fs.writeFileSync(stub, `#!/usr/bin/env node
const fs=require('node:fs'),root=${JSON.stringify(root)};
let sequence=0,slowResumes=0,oldResume;
const send=m=>process.stdout.write(JSON.stringify(m)+'\\n');
const log=record=>fs.appendFileSync(root+'/rpc.jsonl',JSON.stringify({at:Date.now(),...record})+'\\n');
require('node:readline').createInterface({input:process.stdin}).on('line',line=>{
 const m=JSON.parse(line);if(m.id===undefined)return;log({method:m.method,params:m.params});let result={};
 if(m.method==='model/list')result={data:[{id:'test',model:'test',displayName:'Test',isDefault:true}],nextCursor:null};
 if(m.method==='account/read')result={account:{type:'chatgpt',email:'isolated@test'}};
 if(m.method==='thread/resume'){
  if(!m.params.excludeTurns)throw Error('Full-history resume is forbidden by this fixture');
  result={thread:{id:m.params.threadId,status:{type:'idle'}}};
  if(m.params.threadId==='slow-thread'&&++slowResumes===1){oldResume=m.id;return;}
  if(m.params.threadId==='cancel-thread'){setTimeout(()=>send({id:m.id,result}),1500);return;}
 }
 if(m.method==='thread/read')result={thread:{id:m.params.threadId,status:{type:'idle'}}};
 if(m.method==='thread/unsubscribe'){
  if(m.params.threadId!=='slow-thread')throw Error('Unrelated thread unloaded');
  result={status:'unsubscribed'};
  setTimeout(()=>send({id:oldResume,result:{thread:{id:'slow-thread'}}}),100);
  setTimeout(()=>{log({event:'closed'});send({method:'thread/closed',params:{threadId:'slow-thread'}});},750);
 }
 if(m.method==='turn/start'){
  const id='turn-'+(++sequence);result={turn:{id}};
  setTimeout(()=>{
   const threadId=m.params.threadId;
   send({method:'item/completed',params:{threadId,turnId:id,item:{id:'a-'+id,type:'agentMessage',text:'지시를 한 번 실행하고 검증했습니다.',phase:'final_answer'}}});
   send({method:'turn/completed',params:{threadId,turn:{id,status:'completed'}}});
  },200);
 }
 send({id:m.id,result});
});
`, {mode:0o755});
  const member = (id,name,seat,threadId) => ({id,name,seat,threadId,departmentId:'test-department',role:'개발',model:'test',access:'project',position:'developer',generation:1,status:'idle',instructionCount:0,messages:[],createdAt:Date.now(),color:0,appearance:{gender:'male',style:0}});
  fs.writeFileSync(path.join(data,'office.json'),JSON.stringify({version:1,departments:[{id:'test-department',name:'연결 복구 검증',projectPath:project,color:'#73968a',createdAt:Date.now(),owner:{name:'대표',color:0}}],members:[member('slow','복구 담당',0,'slow-thread'),member('fast','정상 담당',3,'fast-thread'),member('cancel','취소 담당',6,'cancel-thread')],archives:[],activities:[],codexPath:stub}));
  const env = {...process.env,PIXEL_OFFICE_DATA:data,PIXEL_OFFICE_DESKTOP_IPC:path.join(root,'unused-desktop.sock')};
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({args:['.'],env});
  try {
    const page = await app.firstWindow(); page.setDefaultTimeout(15000);
    await wait(page,s=>s.connection.models.length>0);
    await page.getByRole('button',{name:'복구 담당 대화 열기',exact:true}).click();
    await page.getByRole('textbox',{name:'업무 지시',exact:true}).fill('복원 후 한 번 실행할 업무');
    await page.getByRole('button',{name:'업무 지시 보내기',exact:true}).click();
    await page.evaluate(()=>window.office.send('fast','연결 대기에 영향받지 않는 업무'));
    await wait(page,s=>s.state.members.find(m=>m.id==='fast').workLogs?.[0]?.status==='completed');
    assert.equal((await page.evaluate(()=>window.office.snapshot())).state.members.find(m=>m.id==='slow').workLogs[0].status,'running');
    await page.waitForFunction(()=>document.querySelector('.work-progress')?.textContent.includes('세션 연결 복구 중'),undefined,{timeout:25000});
    await page.screenshot({path:'.test-artifacts/connection-recovery-waiting.png'});
    let state = await wait(page,s=>s.state.members.find(m=>m.id==='slow').workLogs?.[0]?.status==='completed');
    assert.equal(state.state.members.find(m=>m.id==='slow').instructionCount,1);
    let calls = fs.readFileSync(path.join(root,'rpc.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
    const resumes = calls.filter(c=>c.method==='thread/resume'&&c.params.threadId==='slow-thread');
    assert.equal(resumes.length,2);
    assert.ok(resumes.every(c=>c.params.excludeTurns&&c.params.config.thread_unload_delay_secs===0));
    const closed = calls.find(c=>c.event==='closed');
    const turn = calls.find(c=>c.method==='turn/start'&&c.params.threadId==='slow-thread');
    assert.ok(turn.at>=closed.at,'stale resume must never authorize work before the old runtime unloads');
    await page.getByRole('button',{name:'취소 담당 대화 열기',exact:true}).click();
    await page.getByRole('textbox',{name:'업무 지시',exact:true}).fill('연결 중 취소할 업무');
    await page.getByRole('button',{name:'업무 지시 보내기',exact:true}).click();
    await wait(page,s=>s.state.members.find(m=>m.id==='cancel').progress?.connecting);
    await page.evaluate(()=>window.office.interrupt('cancel'));
    await wait(page,s=>s.state.members.find(m=>m.id==='cancel').workLogs?.[0]?.status==='interrupted');
    await page.waitForTimeout(1800);
    state=await page.evaluate(()=>window.office.snapshot());
    assert.equal(state.state.members.find(m=>m.id==='cancel').instructionCount,0);
    await page.evaluate(()=>window.office.send('cancel','새로 허가한 업무'));
    state=await wait(page,s=>s.state.members.find(m=>m.id==='cancel').workLogs?.[1]?.status==='completed');
    calls=fs.readFileSync(path.join(root,'rpc.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
    assert.equal(calls.filter(c=>c.method==='thread/resume'&&c.params.threadId==='cancel-thread').length,1);
    assert.equal(calls.filter(c=>c.method==='turn/start'&&c.params.threadId==='cancel-thread').length,1);
    assert.ok(state.state.members.every(m=>!m.messages.some(message=>message.text.includes('요청 시간이 초과'))));
    assert.equal(state.state.members.find(m=>m.id==='cancel').threadId,'cancel-thread');
    await page.screenshot({path:'.test-artifacts/connection-recovery-completed.png'});
    console.log('PASS: lightweight resume, stalled idle recovery, no duplicate work, other members stay responsive, cancellation and late connection reuse');
  } finally {await app.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
