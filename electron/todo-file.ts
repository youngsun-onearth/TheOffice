import { lstatSync, readFileSync, realpathSync, writeFileSync, renameSync, unlinkSync, existsSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export function readTodo(project: string) {
  const file = path.join(realpathSync(project), 'To-Do.md');
  try {
    const stat = lstatSync(file);
    if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('To-Do.md는 프로젝트 안의 일반 파일이어야 합니다.');
    if (stat.size > 1024 * 1024) throw new Error('To-Do.md는 1MB 이하만 편집할 수 있습니다.');
    return { path: file, text: readFileSync(file, 'utf8'), exists: true };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { path: file, text: '', exists: false };
    throw error;
  }
}
export function writeTodo(project: string, text: string, base: string | null) {
  if (typeof text !== 'string' || Buffer.byteLength(text) > 1024 * 1024) throw new Error('To-Do는 1MB 이하로 작성해 주세요.');
  const current = readTodo(project);
  if ((current.exists ? current.text : null) !== base) throw new Error('다른 곳에서 To-Do.md가 변경되었습니다. 내용을 복사해 둔 뒤 새로고침해 주세요.');
  const temp = path.join(path.dirname(current.path), `.todo-${randomUUID()}.tmp`);
  try {
    writeFileSync(temp, text, { flag: 'wx', mode: 0o600 });
    renameSync(temp, current.path);
  } finally { if (existsSync(temp)) unlinkSync(temp); }
  return readTodo(project);
}
