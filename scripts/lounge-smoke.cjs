const {_electron:electron}=require('./test-electron.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
async function wait(page,predicate){for(let i=0;i<400;i++){const snapshot=await page.evaluate(()=>window.office.snapshot());if(predicate(snapshot))return snapshot;await page.waitForTimeout(30);}throw Error('lounge state timeout');}
(async()=>{
 const root=fs.mkdtempSync(path.join(process.cwd(),'.test-artifacts/lounge-ui-')),data=path.join(root,'data'),project=path.join(root,'project'),stub=path.join(root,'codex-stub');fs.mkdirSync(data);fs.mkdirSync(project);
 fs.writeFileSync(stub,`#!/usr/bin/env node
let seq=0;const send=m=>process.stdout.write(JSON.stringify(m)+'\\n');require('node:readline').createInterface({input:process.stdin}).on('line',line=>{const m=JSON.parse(line);if(m.id===undefined)return;let result={};if(m.method==='model/list')result={data:[{id:'test',model:'test',displayName:'Test',isDefault:true}],nextCursor:null};if(m.method==='account/read')result={account:{type:'chatgpt',email:'isolated@test'}};if(m.method==='thread/start')result={thread:{id:'thread-'+(++seq)}};if(m.method==='thread/resume')result={thread:{id:m.params.threadId}};if(m.method==='turn/start'){const id='turn-'+(++seq);result={turn:{id}};setTimeout(()=>{send({method:'item/completed',params:{threadId:m.params.threadId,turnId:id,item:{id:'answer-'+id,type:'agentMessage',text:'구현을 완료했습니다.',phase:'final_answer'}}});send({method:'turn/completed',params:{threadId:m.params.threadId,turn:{id,status:'completed'}}});},150);}send({id:m.id,result});});`,{mode:0o755});
 const now=Date.now(),dept=(id,name)=>({id,name,projectPath:project,color:'#73866b',createdAt:now,todoStorage:'department',owner:{name:'대표',color:0},note:{text:'',updatedAt:null}});
 const log=(id,request,finishedAt=now-1000)=>({id,request,prompt:request,startedAt:finishedAt-500,finishedAt,status:'completed',items:['구현 완료']});
 const member=(id,name,departmentId,seat,workLogs)=>({id,name,departmentId,seat,position:'developer',role:'개발자',color:0,generation:1,status:'idle',model:'test',access:'project',createdAt:now,instructionCount:0,messages:[],hasOnboarded:true,workLogs});
 const a=member('a-worker','화면 담당','a',0,[log('a-today','대시보드 화면 개선'),log('yesterday','어제 기록은 숨김',now-86400000)]),b=member('b-worker','서버 담당','b',3,[log('b-today','API 응답 오류 수정')]),old=member('old','이전 담당','a',1,[log('old-today','문서 정리')]);old.archivedAt=now;
 const manager={...member('manager','개발 팀장','b',8,[]),position:'manager',role:'개발 팀장'};
 const team={id:'prior-team',departmentId:'b',managerId:'manager',managerName:'개발 팀장',members:[{id:b.id,name:b.name,role:b.role}],request:'기능 묶음 개선',status:'completed',startedAt:now-3000,finishedAt:now-500,todoText:'목록',tasks:[{id:'task',title:'검색 기능 수정',memberId:b.id,line:-1,instruction:'검색 수정',dependsOn:[],files:[],status:'completed',attempts:1,report:'검색 완료'}],events:[{at:now-800,kind:'완료 보고 접수',memberId:b.id,taskId:'task',text:'검색 완료'}]};
 fs.writeFileSync(path.join(data,'office.json'),JSON.stringify({version:1,departments:[dept('a','제품 개발부'),dept('b','서비스 개발부')],members:[a,b,manager],archives:[old],activities:[],officeProject:project,codexPath:stub,teamRuns:[team]}));
 const env={...process.env,PIXEL_OFFICE_DATA:data,PIXEL_OFFICE_DESKTOP_IPC:path.join(root,'none.sock')};delete env.ELECTRON_RUN_AS_NODE;
 const launch=()=>electron.launch({executablePath:process.env.OFFICE_TEST_APP,args:process.env.OFFICE_TEST_APP?[]:['.'],env});let app=await launch();
 try{
  let page=await app.firstWindow();await wait(page,s=>s.connection.models.length>0);
  const lounge=async()=>page.getByRole('button',{name:'회사 라운지',exact:true}).click();
  await lounge();const board=page.getByRole('region',{name:'오늘 완료 업무 게시판',exact:true});await board.waitFor();
  assert.equal(await board.locator('li').count(),5);assert.equal(await board.getByRole('article').count(),2);assert.match(await board.innerText(),/화면 담당|서버 담당/);assert.match(await board.innerText(),/이전 담당/);assert.doesNotMatch(await board.innerText(),/어제 기록은 숨김/);
  await page.getByRole('img',{name:'사무실과 같은 픽셀 디자인의 2.5D 라운지 배치도',exact:true}).waitFor();assert.match(await page.locator('.lounge-guard-label').innerText(),/경비원 미고용/);
  await page.waitForTimeout(250);await page.screenshot({path:'.test-artifacts/lounge-overview.png',fullPage:true});
  await page.getByRole('button',{name:'통합 메모장',exact:true}).click();let note=page.getByRole('dialog',{name:'회사 통합 메모',exact:true});
  await note.getByRole('textbox',{name:'통합 메모 내용',exact:true}).fill('전 부서 공유 메모\n회의는 라운지에서');await note.getByRole('button',{name:'저장',exact:true}).click();await note.getByRole('status').filter({hasText:'저장했습니다'}).waitFor();await note.getByRole('button',{name:'통합 메모 닫기'}).click();
  await board.getByRole('button',{name:'확인 완료',exact:true}).click();await wait(page,s=>s.state.loungeCompletions.length===0);await page.waitForFunction(()=>document.querySelectorAll('.lounge-completions li').length===0);assert.equal(await board.getByRole('button',{name:'확인 완료',exact:true}).isDisabled(),true);
  assert.equal((await page.evaluate(()=>window.office.snapshot())).state.members.find(m=>m.id==='a-worker').workLogs.length,2);
  await page.evaluate(()=>window.office.send('a-worker','확인 후 새 완료 업무'));await wait(page,s=>s.state.loungeCompletions.length===1);assert.match(await board.innerText(),/확인 후 새 완료 업무/);
  await page.locator('.department-item').filter({hasText:'서비스 개발부'}).click();await page.getByRole('button',{name:'통합 메모 열기',exact:true}).click();note=page.getByRole('dialog',{name:'회사 통합 메모',exact:true});assert.equal(await note.getByRole('textbox').inputValue(),'전 부서 공유 메모\n회의는 라운지에서');await note.getByRole('button',{name:'통합 메모 닫기'}).click();
  await page.locator('.department-item').filter({hasText:'제품 개발부'}).click();await page.getByRole('button',{name:'화면 담당 대화 열기',exact:true}).click();
  let input=page.getByRole('textbox',{name:'업무 지시',exact:true}),handle=page.getByRole('separator',{name:'업무 지시 입력창 높이 조절',exact:true});
  await input.fill('크기를 바꾸어도 유지되는 초안');let before=await input.boundingBox();const grip=await handle.boundingBox();
  await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2);await page.mouse.down();await page.mouse.move(grip.x+grip.width/2+40,grip.y+grip.height/2-70,{steps:10});await page.mouse.up();
  await wait(page,s=>s.state.members.find(m=>m.id==='a-worker').composerHeight>before.height+30);let after=await input.boundingBox();assert.ok(after.height>before.height+30);assert.equal(after.width,before.width);assert.equal(await input.inputValue(),'크기를 바꾸어도 유지되는 초안');
  await handle.focus();await page.keyboard.press('ArrowDown');let state=await wait(page,s=>s.state.members.find(m=>m.id==='a-worker').composerHeight<after.height);const savedHeight=state.state.members.find(m=>m.id==='a-worker').composerHeight;
  await page.waitForTimeout(250);await page.screenshot({path:'.test-artifacts/lounge-composer-resize.png'});
  await page.getByRole('button',{name:'통합 메모 열기',exact:true}).click();note=page.getByRole('dialog',{name:'회사 통합 메모',exact:true});assert.match(await note.getByRole('textbox').inputValue(),/전 부서 공유/);await note.getByRole('button',{name:'통합 메모 닫기'}).click();
  await input.fill('조절한 입력창에서 보내는 업무');await input.press('Enter');await wait(page,s=>s.state.loungeCompletions.length===2&&s.state.members.find(m=>m.id==='a-worker').status==='idle');
  await lounge();assert.equal(await board.locator('li').count(),2);
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(760,900));await page.waitForTimeout(250);assert.equal(await page.locator('.company-lounge').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);await page.screenshot({path:'.test-artifacts/lounge-narrow.png',fullPage:true});
  await app.close();app=await launch();page=await app.firstWindow();await lounge();assert.equal(await page.getByRole('region',{name:'오늘 완료 업무 게시판',exact:true}).locator('li').count(),2);
  await page.getByRole('button',{name:'통합 메모 열기',exact:true}).click();note=page.getByRole('dialog',{name:'회사 통합 메모',exact:true});assert.match(await note.getByRole('textbox').inputValue(),/전 부서 공유/);await note.getByRole('button',{name:'통합 메모 닫기'}).click();
  await page.locator('.department-item').filter({hasText:'제품 개발부'}).click();await page.getByRole('button',{name:'화면 담당 대화 열기',exact:true}).click();handle=page.getByRole('separator',{name:'업무 지시 입력창 높이 조절',exact:true});assert.equal(Number(await handle.getAttribute('aria-valuenow')),savedHeight);
  console.log('PASS: building lounge/guard, all-department individual/team/archive completions, Seoul daily board, confirmation without journal deletion, new completions, global memo sharing, vertical-only drag/keyboard input resize and send, narrow layout, restart persistence');
 }finally{await app.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
