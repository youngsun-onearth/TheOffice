import {useEffect,useRef,useState} from 'react';
import {CheckCheck,ClipboardCheck} from 'lucide-react';
import {api,type Snapshot} from './api';
import {officeDay,todaysCompletions} from '../electron/lounge';
import type {Meeting} from '../electron/meetings';
import LoungeScene from './LoungeScene';

export default function CompanyLounge({state,onNote,meeting,onMeeting}:{state:Snapshot['state'];onNote:()=>void;meeting?:Meeting;onMeeting:()=>void}){
  const [now,setNow]=useState(Date.now()),[saving,setSaving]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const board=useRef<HTMLElement>(null);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),15000);return()=>clearInterval(timer);},[]);
  const items=todaysCompletions(state.loungeCompletions||[],now);
  const groups=new Map(state.departments.map(d=>[d.id,{id:d.id,name:d.name,items:items.filter(i=>i.departmentId===d.id)}]));
  for(const item of items)if(!groups.has(item.departmentId))groups.set(item.departmentId,{id:item.departmentId,name:item.departmentName,items:items.filter(i=>i.departmentId===item.departmentId)});
  const acknowledge=async()=>{setSaving(true);setError('');const ids=items.map(i=>i.id);try{await api.acknowledgeLoungeCompletions(ids);setNotice('확인한 항목을 비웠습니다. 새로 완료되는 업무는 다시 표시됩니다.');}catch(e){setError((e as Error).message);}finally{setSaving(false);}};
  return <div className="company-lounge">
    <header className="lounge-heading"><h1>회사 라운지</h1></header>
    <LoungeScene meeting={meeting} onMeeting={onMeeting} count={items.length} guard={state.loungeGuard} onBoard={()=>board.current?.scrollIntoView({behavior:'smooth',block:'start'})} onNote={onNote}/>
    <section className="lounge-completions" ref={board} aria-label="오늘 완료 업무 게시판"><header><div><span className="eyebrow">TODAY'S WORK · {officeDay(now)} KST</span><h2><ClipboardCheck size={20}/>오늘 완료 업무 <b>{items.length}</b></h2><p>모든 부서의 정상 완료와 팀 완료 보고를 한곳에 모았습니다.</p></div><button className="button primary" disabled={!items.length||saving} onClick={()=>void acknowledge()}><CheckCheck size={15}/>{saving?'확인 중…':'확인 완료'}</button></header>
      {error&&<p className="notes-error" role="alert">{error}</p>}{notice&&<p className="lounge-notice" role="status">{notice}</p>}
      <div className="lounge-departments">{[...groups.values()].map(group=><article className="lounge-department" key={group.id} aria-label={`${group.name} 오늘 완료 업무`}><h3><span/>{group.name}<small>{group.items.length}건</small></h3>{group.items.length?<ul>{group.items.map(item=><li key={item.id}><strong title={item.memberName}>{item.memberName}</strong><span title={item.summary}>{item.summary}</span><small>{item.source==='team'?'팀 보고':item.source==='manager'?'팀 조율':'완료'}</small></li>)}</ul>:<p>오늘 새로 확인할 완료 업무가 없습니다.</p>}</article>)}</div>
      {!groups.size&&<p className="lounge-empty">부서를 만들고 업무를 마치면 이곳에 완료 내용이 모입니다.</p>}
      <footer>‘확인 완료’는 현재 보이는 항목만 비웁니다. 개인·팀 업무 이력은 그대로 보관됩니다.</footer>
    </section>
  </div>;
}
