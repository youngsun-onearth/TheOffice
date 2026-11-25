import type {OfficeState,Member,LoungeCompletion} from './types';
import {journalLine} from './work-journal';
import {needsWorkAttention} from './work-results';

export const officeDay=(at:number)=>new Date(at).toLocaleDateString('en-CA',{timeZone:'Asia/Seoul'});
export function loungeCompletion(state:OfficeState,member:Member,id:string,at:number,text:string,source:LoungeCompletion['source']):LoungeCompletion{
  const department=state.departments.find(d=>d.id===member.departmentId);
  return {id,at,memberId:member.id,memberName:member.name,departmentId:member.departmentId,departmentName:department?.name||'공용 Office',summary:journalLine(text,64)||'업무 완료',source};
}
// One-time import of already stored, dated results. Empty initialized boards stay empty.
export function initialLoungeCompletions(state:OfficeState,now=Date.now()):LoungeCompletion[]{
  const day=officeDay(now),members=[...state.members,...state.archives],items:LoungeCompletion[]=[];
  for(const member of members)for(const log of member.workLogs||[]){
    if(log.status!=='completed'||!log.finishedAt||officeDay(log.finishedAt)!==day||needsWorkAttention(log.items.join('\n')))continue;
    items.push(loungeCompletion(state,member,`personal:${member.id}:${log.id}`,log.finishedAt,log.request,'personal'));
  }
  for(const run of state.teamRuns||[]){
    for(const [index,event] of run.events.entries()){
      if(event.kind!=='완료 보고 접수'||officeDay(event.at)!==day)continue;
      const task=run.tasks.find(t=>t.id===event.taskId);
      const known=members.find(m=>m.id===event.memberId),snapshot=run.members.find(m=>m.id===event.memberId);
      if(!known&&!snapshot)continue;
      const item:LoungeCompletion={id:`team:${run.id}:${index}`,at:event.at,memberId:event.memberId!,memberName:known?.name||snapshot!.name,departmentId:run.departmentId,departmentName:state.departments.find(d=>d.id===run.departmentId)?.name||'이전 부서',summary:journalLine(task?.title||event.text,64),source:'team'};
      items.push(item);
    }
    if(run.status==='completed'&&run.finishedAt&&officeDay(run.finishedAt)===day&&!needsWorkAttention(run.managerReport||'')){
      items.push({id:`manager:${run.id}`,at:run.finishedAt,memberId:run.managerId,memberName:run.managerName,departmentId:run.departmentId,departmentName:state.departments.find(d=>d.id===run.departmentId)?.name||'이전 부서',summary:journalLine(`팀 조율 · ${run.request}`,64),source:'manager'});
    }
  }
  return items;
}
export function todaysCompletions(items:LoungeCompletion[],now=Date.now()){
  const day=officeDay(now);return items.filter(item=>officeDay(item.at)===day).sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id));
}
