import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialLoungeCompletions,officeDay,todaysCompletions} from './lounge';
import type {OfficeState,Member} from './types';
const now=Date.parse('2026-11-19T16:00:00Z');
const member:Member={id:'worker',name:'담당자',departmentId:'a',role:'개발',position:'developer',seat:0,color:0,generation:1,status:'idle',model:'test',access:'project',instructionCount:0,createdAt:0,messages:[]};
test('lounge imports dated completed records across active, common, archived and team members without treating failed work as complete',()=>{
 const log=(id:string,finishedAt=now)=>({id,request:'구현 '+id,startedAt:finishedAt-100,status:'completed' as const,finishedAt,items:['완료했습니다.']});
 const state:OfficeState={version:1,departments:[],activities:[],members:[{...member,workLogs:[log('today'),log('yesterday',Date.parse('2026-11-19T14:59Z')),{...log('failed'),status:'failed'},{...log('interrupted'),status:'interrupted'},{...log('attention'),items:['핵심 기능 미완료']}]}],archives:[{...member,id:'old',archivedAt:now,workLogs:[log('archived')]}],teamRuns:[{id:'team',departmentId:'b',managerId:'manager',managerName:'이전 팀장',members:[{id:'past-worker',name:'이전 팀원',role:'개발'}],request:'팀 목표',status:'completed',startedAt:now-1000,finishedAt:now,todoText:'',tasks:[],events:[{at:now,kind:'완료 보고 접수',memberId:'past-worker',text:'서버 작업을 마쳤습니다.'},{at:now,kind:'전달·실행 오류',memberId:'worker',text:'오류'}]}]};
 const items=initialLoungeCompletions(state,now);
 assert.equal(items.length,4);assert.deepEqual(new Set(items.map(i=>i.memberName)),new Set(['담당자','이전 팀원','이전 팀장']));assert.ok(items.some(i=>i.memberId==='old'));assert.ok(items.every(i=>i.summary.length<=64));
 assert.ok(!items.some(i=>/failed|interrupted|attention|yesterday/.test(i.summary)));assert.equal(state.members[0].workLogs!.length,5);
});
test('today uses the office Seoul day boundary and filters prior days without changing the stored feed',()=>{
 const midnight=Date.parse('2026-11-19T15:00Z');assert.equal(officeDay(midnight-1),'2026-11-19');assert.equal(officeDay(midnight),'2026-11-20');
 const items=[midnight-1,midnight,midnight+1].map((at,i)=>({id:String(i),at,memberId:'a',memberName:'직원',departmentId:'d',departmentName:'개발',summary:'완료',source:'personal' as const}));
 assert.deepEqual(todaysCompletions(items,midnight+100).map(i=>i.id),['2','1']);assert.equal(items.length,3);
});
