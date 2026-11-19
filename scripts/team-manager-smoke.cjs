const {_electron:electron}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
async function wait(page,predicate,ms=60000){for(let i=0;i<ms/50;i++){const s=await page.evaluate(()=>window.office.snapshot());if(predicate(s))return s;await page.waitForTimeout(50);}throw Error('manager UI timeout');}
(async()=>{
 const root=fs.mkdtempSync(path.join(process.cwd(),'.test-artifacts/manager-ui-')),data=path.join(root,'data'),project=path.join(root,'project'),stub=path.join(root,'codex-stub');fs.mkdirSync(data);fs.mkdirSync(project);
 fs.writeFileSync(stub,`#!/usr/bin/env node
const fs=require('node:fs'),root=${JSON.stringify(root)};let seq=0,reports=0;
const send=m=>process.stdout.write(JSON.stringify(m)+'\\n');
const complete=(threadId,id,text,status='completed')=>{send({method:'item/completed',params:{threadId,turnId:id,item:{id:'a-'+id,type:'agentMessage',text,phase:'final_answer'}}});send({method:'turn/completed',params:{threadId,turn:{id,status}}});};
const held=new Map();require('node:readline').createInterface({input:process.stdin}).on('line',line=>{const m=JSON.parse(line);if(m.id===undefined)return;let result={};
if(m.method==='model/list')result={data:[{id:'test',model:'test',displayName:'Test',isDefault:true}],nextCursor:null};
if(m.method==='account/rateLimits/read'&&fs.existsSync(root+'/used'))result={rateLimits:{limitId:'codex',primary:{usedPercent:Number(fs.readFileSync(root+'/used','utf8')),windowDurationMins:10080,resetsAt:Math.floor(Date.now()/1000)+86400}}};
if(m.method==='account/read')result={account:{type:'chatgpt',email:'isolated@test'}};
if(m.method==='thread/start')result={thread:{id:'t-'+(++seq)}};
if(m.method==='thread/resume')result={thread:{id:m.params.threadId}};
if(m.method==='turn/start'){const id='turn-'+(++seq),thread=m.params.threadId,prompt=m.params.input[0].text;result={turn:{id}};
fs.appendFileSync(root+'/requests',JSON.stringify({thread,prompt})+'\\n');
if(prompt.startsWith('[팀장 업무 조율]')){let response;
if(fs.existsSync(root+'/limit-mode')){const a=JSON.parse(fs.readFileSync(root+'/plan','utf8'))[0];response=prompt.includes('앱이 다음 업무의 추가 재시도를 보류했습니다:')?{assignments:[{id:'NEXT',memberId:a.memberId,prompt:'상한 후 다음 업무'}],report:'# 팀 보고서\\nLIMIT는 최초 실행 포함 3회 상한으로 보류. 다음 업무 배정.',done:false}:prompt.includes('업무 ID: NEXT')?{report:'다음 업무 완료',done:true,outcome:'partial'}:{assignments:[{id:'LIMIT',memberId:a.memberId,prompt:'보완할 업무'}],report:'검증 후 보완 필요',done:false};}
else if(prompt.includes('팀 업무를 시작합니다.'))response={assignments:JSON.parse(fs.readFileSync(root+'/plan','utf8')),report:'# 팀장 보고서\\n배정을 완료했습니다.',done:false};
else if(prompt.includes('담당자가 작업 도중 질문했습니다.'))response={answer:'기존 API 계약을 유지하세요.',report:'# 팀장 보고서\\n질문: API 변경 여부. 답변: 기존 계약 유지.',done:false};
else {reports++;const a=JSON.parse(fs.readFileSync(root+'/plan','utf8'))[0];response={assignments:reports===1?[{id:'C',title:'추가 업무',memberId:a.memberId,prompt:'DO-C'}]:[],report:'# 팀장 작성 업무보고서\\n누구에게 어떤 업무를 배정했고 질문과 완료 보고를 받았습니다.\\n완료 보고 '+reports+'건',done:reports>=3};}
setTimeout(()=>complete(thread,id,JSON.stringify(response)),100);
}else if(prompt.startsWith('팀장 답변:'))setTimeout(()=>complete(thread,id,'A 작업 완료 · 관련 검증을 통과했습니다.'),250);
else {const timer=setInterval(()=>{const mark=root+'/finish-'+thread;if(fs.existsSync(mark)){const answer=fs.readFileSync(mark,'utf8');fs.unlinkSync(mark);clearInterval(timer);held.delete(thread);complete(thread,id,answer);}},40);held.set(thread,{timer,id});}}
if(m.method==='turn/interrupt'){const p=held.get(m.params.threadId);if(p){clearInterval(p.timer);held.delete(m.params.threadId);}setTimeout(()=>complete(m.params.threadId,m.params.turnId,'중지','interrupted'),20);}
send({id:m.id,result});});`,{mode:0o755});
 fs.writeFileSync(path.join(data,'office.json'),JSON.stringify({version:1,departments:[],members:[],archives:[],activities:[],officeProject:project,codexPath:stub}));
 const env={...process.env,PIXEL_OFFICE_DATA:data,PIXEL_OFFICE_DESKTOP_IPC:path.join(root,'unused-desktop.sock')};delete env.ELECTRON_RUN_AS_NODE;
 const app=await electron.launch({args:['.'],env});
 try{
  const page=await app.firstWindow();await wait(page,s=>s.connection.models.length>0);
  const setup=await page.evaluate(async project=>{const d=await window.office.createDepartment('팀장 조율 검증',project);const manager=await window.office.hire(d.id,'팀장','개발 팀장','test','project','manager');const a=await window.office.hire(d.id,'프론트','프론트엔드 개발자','test');const b=await window.office.hire(d.id,'백엔드','백엔드 개발자','test');return {d,manager,a,b};},project);
  await wait(page,s=>s.state.members.every(m=>!m.journey));
  const raw='## 팀장 자유 양식 To-Do\n원문을 읽고 직접 배정\n- 목표: 화면 작업\n- 담당자: 미정\n- 선행 관계: 팀장 판단\n';fs.writeFileSync(path.join(project,'To-Do.md'),raw);
  fs.writeFileSync(path.join(root,'plan'),JSON.stringify([{id:'A',title:'화면 업무',memberId:setup.a.id,prompt:'DO-A'},{id:'B',title:'서버 업무',memberId:setup.b.id,prompt:'DO-B'}]));
  await page.getByRole('button',{name:'팀 업무·보고서',exact:true}).first().click();const dialog=page.getByRole('dialog',{name:'팀장 조율 검증 팀 업무',exact:true});
  assert.equal(await dialog.getByRole('button',{name:'팀 업무 시작',exact:true}).isEnabled(),true);
  await dialog.getByText('선택 설정',{exact:true}).click();
  assert.equal(await dialog.getByRole('checkbox',{name:'잔여 자본 자동 중지 사용'}).isChecked(),true);
  await dialog.getByText('선택 설정',{exact:true}).click();
  await dialog.getByRole('button',{name:'팀 업무 시작',exact:true}).click();
  let state=await wait(page,s=>s.state.teamRuns?.[0]?.tasks.length===2&&s.state.members.filter(m=>m.position==='developer').every(m=>m.threadId));
  assert.equal(state.state.teamRuns[0].stopRemaining,20);
  await page.waitForTimeout(300);await page.screenshot({path:'.test-artifacts/team-manager-start.png'});
  const a=state.state.members.find(m=>m.id===setup.a.id),b=state.state.members.find(m=>m.id===setup.b.id);
  await dialog.getByRole('button',{name:'팀 업무 닫기'}).click();await page.locator('.main-area').evaluate(el=>el.scrollTo(0,0));
  fs.writeFileSync(path.join(root,'finish-'+a.threadId),'<team_question>API를 변경해야 하나요?</team_question>');
  state=await wait(page,s=>s.state.members.find(m=>m.id===a.id).journey?.purpose==='question');
  await page.waitForTimeout(400);await page.screenshot({path:'.test-artifacts/team-manager-question.png'});
  await wait(page,s=>s.state.teamRuns[0].tasks.some(t=>t.id==='C'&&t.status==='running'));
  const requests=fs.readFileSync(path.join(root,'requests'),'utf8').trim().split('\n').map(JSON.parse);
  assert.ok(requests.some(r=>r.thread===a.threadId&&r.prompt.startsWith('팀장 답변:')&&r.prompt.includes('기존 API 계약')));
  assert.ok(requests.some(r=>r.prompt.includes('<todo_document>\n'+raw+'\n</todo_document>')));
  fs.writeFileSync(path.join(root,'finish-'+a.threadId),'C 완료 보고');fs.writeFileSync(path.join(root,'finish-'+b.threadId),'B 완료 보고');
  state=await wait(page,s=>s.state.teamRuns[0].status==='completed'&&s.state.members.every(m=>!m.teamRunId));
  assert.ok(state.state.members.every(m=>!m.workLogs?.length));assert.equal(fs.readFileSync(path.join(project,'To-Do.md'),'utf8'),raw);
  assert.match(fs.readFileSync(state.state.teamRuns[0].reportPath,'utf8'),/팀장 작성 업무보고서/);
  await page.getByRole('button',{name:'팀 업무·보고서',exact:true}).first().click();await dialog.getByText('팀 업무 보고서 보기',{exact:true}).click();
  await dialog.locator('.team-report').scrollIntoViewIfNeeded();await page.waitForTimeout(250);await page.screenshot({path:'.test-artifacts/team-manager-report.png'});
  await dialog.getByRole('button',{name:'팀 업무 닫기'}).click();
  fs.writeFileSync(path.join(root,'limit-mode'),'yes');fs.writeFileSync(path.join(root,'used'),'10');
  await page.getByRole('button',{name:'팀 업무·보고서',exact:true}).first().click();
  await dialog.getByRole('button',{name:'팀 업무 시작',exact:true}).click();
  for(let attempt=1;attempt<=3;attempt++){
   await wait(page,s=>s.state.teamRuns[1]?.tasks[0]?.attempts===attempt&&s.state.teamRuns[1].tasks[0].status==='running');
   fs.writeFileSync(path.join(root,'finish-'+a.threadId),'추가 보완이 필요합니다.');
  }
  state=await wait(page,s=>s.state.teamRuns[1].tasks.some(t=>t.id==='NEXT'&&t.status==='running'));
  assert.equal(state.state.teamRuns[1].tasks[0].status,'blocked');assert.equal(state.state.teamRuns[1].tasks[0].attempts,3);assert.equal(state.state.teamRuns[1].status,'running');
  await page.waitForTimeout(250);await page.screenshot({path:'.test-artifacts/team-limit-held-next.png'});
  fs.writeFileSync(path.join(root,'used'),'80');
  state=await wait(page,s=>s.state.teamRuns[1].status==='stopped'&&s.state.members.every(m=>!m.teamRunId));
  assert.match(state.state.teamRuns[1].reason,/잔여 자본/);
  await page.waitForTimeout(250);await page.screenshot({path:'.test-artifacts/team-budget-stopped.png'});
  console.log('PASS: automatic budget enabled by default, unknown quota does not block, no parser checks, raw To-Do delivery, question visit and answer, next assignment, limit holds only one task, budget polling stops the team');
 }finally{await app.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
