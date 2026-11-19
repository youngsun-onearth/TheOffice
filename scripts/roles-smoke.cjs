const { _electron: electron } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  assert = require("node:assert/strict");
async function stateWhen(page, predicate) {
  for (let i = 0; i < 450; i++) {
    const s = await page.evaluate(() => window.office.snapshot());
    if (predicate(s)) return s;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw Error("state timeout");
}
(async () => {
  const root = fs.mkdtempSync(path.join(process.cwd(), ".test-artifacts/roles-ui-")),
    data = path.join(root, "data"),
    project = path.join(root, "project"),
    stub = path.join(root, "codex-stub");
  fs.mkdirSync(data);
  fs.mkdirSync(project);
  fs.writeFileSync(
    stub,
    `#!/usr/bin/env node
const control=${JSON.stringify(root)};const fs=require('node:fs');const readline=require('node:readline');const send=x=>process.stdout.write(JSON.stringify(x)+'\\n');
readline.createInterface({input:process.stdin}).on('line',line=>{const m=JSON.parse(line);if(m.id===undefined)return;let result={};if(m.method==='model/list')result={data:[{id:'test',model:'test',displayName:'Test',isDefault:true}],nextCursor:null};if(m.method==='account/read')result={account:{type:'chatgpt',email:'test@local'}};if(m.method==='account/rateLimits/read')result={};if(m.method==='thread/start')result={thread:{id:'test-thread-'+Math.random().toString(36).slice(2)}};if(m.method==='thread/resume')result={thread:{id:m.params.threadId}};if(m.method==='turn/start'){fs.appendFileSync(control+'/turn-inputs',JSON.stringify(m.params)+'\\n');result={turn:{id:'test-turn'}};let resumed=false;const ticker=setInterval(()=>{if(!resumed&&fs.existsSync(control+'/resume')){resumed=true;send({method:'item/agentMessage/delta',params:{threadId:m.params.threadId,turnId:'test-turn',itemId:'answer',delta:'새로운 진행을 확인했습니다.'}});}if(fs.existsSync(control+'/finish')){fs.unlinkSync(control+'/finish');clearInterval(ticker);send({method:'turn/completed',params:{threadId:m.params.threadId,turn:{id:'test-turn',status:'completed'}}});}},50);}send({id:m.id,result});});
`,
    { mode: 0o755 },
  );
  fs.writeFileSync(
    path.join(data, "office.json"),
    JSON.stringify({
      version: 1,
      officeProject: project,
      departments: [],
      members: [],
      archives: [],
      activities: [],
      codexPath: stub,
    }),
  );
  const env = { ...process.env, PIXEL_OFFICE_DATA: data };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({ executablePath: process.env.OFFICE_TEST_APP, args: process.env.OFFICE_TEST_APP ? [] : ["."], env });
  try {
    const page=await app.firstWindow();await stateWhen(page,s=>s.connection.models.length>0);
    const department=await page.evaluate(project=>window.office.createDepartment('역할 검증',project),project);
    await page.getByRole('button',{name:'역할·인재상',exact:true}).click();
    const library=page.getByRole('dialog',{name:'역할·인재상',exact:true});
    const names=['프론트엔드 개발자','백엔드 개발자','풀스택 개발자','UI/UX 디자이너'];
    for(const name of names){await library.getByRole('button',{name,exact:true}).click();assert.match(await library.getByRole('textbox',{name:'인재상 지침'}).inputValue(),/인수인계/);}
    await library.getByRole('button',{name:names[0],exact:true}).click();
    const original=await library.getByRole('textbox',{name:'인재상 지침'}).inputValue();
    await library.getByRole('textbox',{name:'인재상 지침'}).fill(original+'\n추가 인재상: 사용자 검증 기준을 반드시 확인합니다.');
    await library.getByRole('button',{name:'인재상 저장',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('.role-profiles-dialog [role=status]')?.textContent.includes('저장했습니다'));
    assert.match(fs.readFileSync(path.join(project,'role-prompts',names[0],'인재상.md'),'utf8'),/추가 인재상/);
    await page.waitForTimeout(250);await page.screenshot({path:'.test-artifacts/role-profiles-ui.png'});
    await library.getByRole('button',{name:'인재상 닫기'}).click();
    await page.getByRole('button',{name:'팀원 추가',exact:true}).first().click();
    for(const name of names)assert.equal(await page.locator('.hire-role-profiles').getByRole('button',{name,exact:true}).count(),1);
    await page.locator('.hire-role-profiles').getByRole('button',{name:names[0],exact:true}).click();
    await page.getByRole('textbox',{name:'팀원 이름',exact:true}).fill('프론트 담당');
    await page.getByRole('button',{name:'인재상 지침 보기·수정',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('.role-profiles-dialog textarea')?.value.includes('추가 인재상'));
    assert.match(await library.getByRole('textbox',{name:'인재상 지침'}).inputValue(),/추가 인재상/);
    await library.getByRole('button',{name:'인재상 닫기'}).click();
    await page.waitForTimeout(300);
    await page.locator('.hire-role-profiles').screenshot({path:'.test-artifacts/hire-role-cards.png'});
    await page.getByRole('button',{name:'팀원 입사시키기',exact:true}).click();
    await stateWhen(page,s=>s.state.members.some(m=>m.roleProfile?.id==='frontend' && m.threadId));
    for(let i=0;i<200&&!fs.existsSync(path.join(root,'turn-inputs'));i++)await page.waitForTimeout(50);
    const turns=fs.readFileSync(path.join(root,'turn-inputs'),'utf8').trim().split('\n').map(JSON.parse);
    assert.equal(turns.length,1);const input=turns[0].input[0].text;
    assert.match(input,/추가 인재상/);assert.ok(input.indexOf('<role_profile>')<input.indexOf('<previous_handoff>'));
    assert.equal(turns[0].sandboxPolicy.type,'readOnly');
    fs.writeFileSync(path.join(root,'finish'),'done');
    await stateWhen(page,s=>s.state.members.some(m=>m.roleProfile?.id==='frontend' && m.hasOnboarded && m.status==='idle'));
    const state=await page.evaluate(()=>window.office.snapshot());assert.equal(state.state.members[0].instructionCount,0);
    assert.equal(state.state.members[0].role,names[0]);
    console.log('PASS: four role cards, persona file editing, hire selection, immediate read-only onboarding and wait');
  }finally{await app.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
