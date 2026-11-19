const { _electron: electron } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

async function wait(page, predicate) {
  for (let i = 0; i < 800; i++) {
    const snapshot = await page.evaluate(() => window.office.snapshot());
    if (predicate(snapshot)) return snapshot;
    await page.waitForTimeout(50);
  }
  throw new Error('work result UI timeout');
}

(async () => {
  const root = fs.mkdtempSync(path.join(process.cwd(), '.test-artifacts/work-results-'));
  const data = path.join(root, 'data');
  const project = path.join(root, 'project');
  const stub = path.join(root, 'codex-stub');
  fs.mkdirSync(data);
  fs.mkdirSync(project);
  fs.writeFileSync(stub, `#!/usr/bin/env node
const fs = require('node:fs');
const root = ${JSON.stringify(root)};
let sequence = 0;
const held = new Map();
const send = message => process.stdout.write(JSON.stringify(message) + '\\n');
const complete = (thread, id, text, status = 'completed') => {
  send({method:'item/completed',params:{threadId:thread,turnId:id,item:{id:'a-'+id,type:'agentMessage',text,phase:'final_answer'}}});
  send({method:'turn/completed',params:{threadId:thread,turn:{id,status}}});
};
require('node:readline').createInterface({input:process.stdin}).on('line', line => {
  const message = JSON.parse(line);
  if (message.id === undefined) return;
  let result = {};
  if (message.method === 'model/list') result = {data:[{id:'test',model:'test',displayName:'Test',isDefault:true}],nextCursor:null};
  if (message.method === 'account/read') result = {account:{type:'chatgpt',email:'isolated@test'}};
  if (message.method === 'thread/start') result = {thread:{id:'thread-'+(++sequence)}};
  if (message.method === 'thread/resume') result = {thread:{id:message.params.threadId}};
  if (message.method === 'turn/start') {
    const thread = message.params.threadId;
    const id = 'turn-'+(++sequence);
    result = {turn:{id}};
    const timer = setInterval(() => {
      const file = root + '/finish-' + thread;
      if (!fs.existsSync(file)) return;
      const text = fs.readFileSync(file,'utf8');
      fs.unlinkSync(file);
      clearInterval(timer);
      held.delete(thread);
      complete(thread,id,text);
    },30);
    held.set(thread,{id,timer});
  }
  if (message.method === 'turn/interrupt') {
    const current = held.get(message.params.threadId);
    if (current) {
      clearInterval(current.timer);
      held.delete(message.params.threadId);
      setTimeout(() => complete(message.params.threadId,current.id,'업무를 중단했습니다.','interrupted'),10);
    }
  }
  send({id:message.id,result});
});
`, {mode:0o755});
  fs.writeFileSync(path.join(data,'office.json'), JSON.stringify({version:1,departments:[],members:[],archives:[],activities:[],codexPath:stub}));
  const env = {...process.env,PIXEL_OFFICE_DATA:data,PIXEL_OFFICE_DESKTOP_IPC:path.join(root,'unused-desktop.sock')};
  delete env.ELECTRON_RUN_AS_NODE;
  const launch = () => electron.launch({executablePath:process.env.OFFICE_TEST_APP,args:process.env.OFFICE_TEST_APP?[]:['.'],env});
  let app = await launch();
  try {
    let page = await app.firstWindow();
    page.setDefaultTimeout(15000);
    await app.evaluate(({BrowserWindow}) => BrowserWindow.getAllWindows()[0].setContentSize(1510,1100));
    await wait(page,s=>s.connection.models.length>0);
    const setup = await page.evaluate(async project => {
      const d = await window.office.createDepartment('결과 표시 부서',project);
      const a = await window.office.hire(d.id,'완료 담당','개발','test','project','developer',{gender:'male',style:0},undefined,undefined,0);
      const b = await window.office.hire(d.id,'확인 담당','개발','test','project','developer',{gender:'female',style:1},undefined,undefined,3);
      const c = await window.office.hire(d.id,'중단 담당','개발','test','project','developer',{gender:'male',style:4},undefined,undefined,6);
      await window.office.createDepartment('다른 부서',project);
      return {a,b,c};
    },project);
    await wait(page,s=>s.state.members.every(m=>!m.journey));
    await page.locator('.department-item').filter({hasText:'결과 표시 부서'}).click();
    await page.evaluate(async members => {for(const m of members) await window.office.send(m.id,'정면 타이핑과 종료 결과 검증');},Object.values(setup));
    let state = await wait(page,s=>s.state.members.every(m=>m.status==='working'&&!!m.threadId));
    await page.waitForFunction(()=>document.querySelectorAll('.seated-upper-body').length===3);
    const counts = () => page.locator('.department-item').filter({hasText:'결과 표시 부서'}).locator('.department-work-counts');
    assert.equal(await counts().getAttribute('aria-label'),'진행 중 3명, 완료 미확인 0명, 확인 필요 0명');
    assert.equal(await page.locator('.department-item').filter({hasText:'다른 부서'}).locator('.department-work-counts').getAttribute('aria-label'),'진행 중 0명, 완료 미확인 0명, 확인 필요 0명');
    for(let i=0;i<5;i++) await page.getByRole('button',{name:'확대',exact:true}).click();
    await page.locator('.office-scene').screenshot({path:'.test-artifacts/front-arms-continuous.png'});
    const a = state.state.members.find(m=>m.id===setup.a.id);
    const b = state.state.members.find(m=>m.id===setup.b.id);
    fs.writeFileSync(path.join(root,'finish-'+a.threadId),'수정과 검증을 완료했습니다. 남은 문제는 없습니다.');
    fs.writeFileSync(path.join(root,'finish-'+b.threadId),'코드를 수정했습니다. 실제 브라우저 검증은 미검증입니다.');
    await page.evaluate(id=>window.office.interrupt(id),setup.c.id);
    state = await wait(page,s=>s.state.members.every(m=>m.workResults?.length===1));
    await page.waitForFunction(()=>document.querySelectorAll('.work-result-badge').length===3);
    assert.equal(await counts().getAttribute('aria-label'),'진행 중 0명, 완료 미확인 1명, 확인 필요 2명');
    assert.equal(await page.locator('.work-result-badge.completed').count(),1);
    assert.equal(await page.locator('.work-result-badge.attention').count(),2);
    await page.screenshot({path:'.test-artifacts/work-results-departments.png'});
    await page.getByRole('button',{name:'완료 담당 업무 완료 결과 확인',exact:true}).click();
    await wait(page,s=>!s.state.members.find(m=>m.id===setup.a.id).workResults?.length);
    assert.match(await page.locator('.chat-member').innerText(),/완료 담당/);
    assert.equal(await page.getByRole('button',{name:'완료 담당 업무 완료 결과 확인',exact:true}).count(),0);
    assert.equal(await counts().getAttribute('aria-label'),'진행 중 0명, 완료 미확인 0명, 확인 필요 2명');
    await app.close();
    app = await launch();
    page = await app.firstWindow();
    page.setDefaultTimeout(15000);
    await wait(page,s=>s.state.members.length===3&&s.connection.models.length>0);
    assert.equal(await page.locator('.work-result-badge.attention').count(),2);
    await page.getByRole('button',{name:'확인 담당 확인 필요 결과 확인',exact:true}).click();
    await wait(page,s=>!s.state.members.find(m=>m.id===setup.b.id).workResults?.length);
    await page.getByRole('button',{name:'중단 담당 확인 필요 결과 확인',exact:true}).click();
    await wait(page,s=>s.state.members.every(m=>!m.workResults?.length));
    await page.waitForFunction(()=>document.querySelectorAll('.work-result-badge').length===0);
    assert.equal(await page.locator('.work-result-badge').count(),0);
    assert.equal(await counts().getAttribute('aria-label'),'진행 중 0명, 완료 미확인 0명, 확인 필요 0명');
    console.log('PASS: continuous front arms, live department counts, completed/attention/interrupted markers, click-to-read and persistent acknowledgments');
  } finally {
    await app.close();
  }
})().catch(error => {console.error(error);process.exitCode=1;});
