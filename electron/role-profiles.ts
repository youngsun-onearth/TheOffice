import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { RoleProfile } from './types';
export const roleCatalog = [
  {id:'manager',name:'개발 팀장',folder:'개발 팀장'},
  {id:'frontend',name:'프론트엔드 개발자',folder:'프론트엔드 개발자'},
  {id:'backend',name:'백엔드 개발자',folder:'백엔드 개발자'},
  {id:'fullstack',name:'풀스택 개발자',folder:'풀스택 개발자'},
  {id:'designer',name:'UI/UX 디자이너',folder:'UI UX 디자이너'},
];
function location(root:string,id:string,create=false) {
  const role=roleCatalog.find(r=>r.id===id);
  if(!role)throw new Error('사용할 수 없는 역할입니다.');
  let dir=realpathSync(root);
  for(const part of ['role-prompts',role.folder]) {
    dir=path.join(dir,part);
    if(existsSync(dir)) {if(lstatSync(dir).isSymbolicLink() || !lstatSync(dir).isDirectory())throw new Error('인재상 폴더는 실제 폴더여야 합니다.');}
    else if(create)mkdirSync(dir);
  }
  const file=path.join(dir,'인재상.md');
  try{const stat=lstatSync(file);if(!stat.isFile() || stat.isSymbolicLink())throw new Error('인재상은 일반 파일이어야 합니다.');if(stat.size>100000)throw new Error('인재상은 100KB 이하로 작성해 주세요.');}
  catch(e){if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e;}
  return {role,file};
}
export function readRoleProfile(root:string,id:string):RoleProfile {
  const {role,file}=location(root,id);
  const bundled=location(path.join(__dirname,'..'),id).file;
  return {id:role.id,name:role.name,path:file,text:readFileSync(existsSync(file)?file:bundled,'utf8')};
}
export function saveRoleProfile(root:string,id:string,text:string,base:string) {
  if(typeof text!=='string'||!text.trim()||Buffer.byteLength(text)>100000)throw new Error('인재상을 1~100KB로 작성해 주세요.');
  if(readRoleProfile(root,id).text!==base)throw new Error('인재상 파일이 변경되었습니다. 내용을 복사한 뒤 다시 열어 주세요.');
  const {file}=location(root,id,true),temp=path.join(path.dirname(file),`.${randomUUID()}.tmp`);
  try{writeFileSync(temp,text,{flag:'wx',mode:0o600});renameSync(temp,file);}finally{if(existsSync(temp))unlinkSync(temp);}
  return readRoleProfile(root,id);
}
