import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readTodo, writeTodo } from './todo-file';
const fixture=()=>mkdtempSync(path.join(process.cwd(),'.test-artifacts/todo-unit-'));
test('To-Do reads existing Markdown, preserves edits and isolates department projects',()=>{
  const a=fixture(),b=fixture();
  assert.equal(readTodo(a).exists,false);
  const first=writeTodo(a,'# To-Do\n- [ ] 첫 업무\n',null);
  assert.equal(first.text,'# To-Do\n- [ ] 첫 업무\n');
  writeTodo(a,'# To-Do\n- [x] 첫 업무\n- [ ] 추가 업무\n',first.text);
  assert.equal(readFileSync(path.join(a,'To-Do.md'),'utf8'),readTodo(a).text);
  assert.equal(readTodo(b).exists,false);
  writeTodo(a,'',readTodo(a).text);assert.equal(readTodo(a).text,'');
});
test('To-Do refuses stale writes, symlinks and directories without touching external files',()=>{
  const a=fixture();writeFileSync(path.join(a,'To-Do.md'),'외부 수정');
  assert.throws(()=>writeTodo(a,'덮어쓰기',null),/변경/);
  assert.throws(()=>writeTodo(a,'덮어쓰기','이전 내용'),/변경/);
  const b=fixture();symlinkSync(path.join(a,'To-Do.md'),path.join(b,'To-Do.md'));
  assert.throws(()=>readTodo(b),/일반 파일/);assert.throws(()=>writeTodo(b,'수정',null),/일반 파일/);
  assert.equal(readTodo(a).text,'외부 수정');
  const c=fixture();mkdirSync(path.join(c,'To-Do.md'));assert.throws(()=>readTodo(c),/일반 파일/);
});
