import type { WorkLog } from './types';
export function journalLine(text: string, limit = 150) {
  const plain = text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*`#>]/g, '').replace(/^\s*(?:[-+]|\d+[.)])\s*/, '').replace(/\s+/g, ' ').trim();
  return plain.length > limit ? plain.slice(0,limit-1) + '…' : plain;
}
export function journalResult(text: string): string[] {
  const lines = text.replace(/```[\s\S]*?```/g, '').split(/\n+/).map(s=>journalLine(s)).filter(Boolean);
  return [...new Set(lines)].slice(0,3);
}
export function finishJournal(log: WorkLog, answer: string, error?: string, compact = false) {
  log.finishedAt = Date.now();
  log.status = error ? (/중지|중단/.test(error) ? 'interrupted' : 'failed') : 'completed';
  log.items = error ? [journalLine(error)] : journalResult(answer);
  if (compact) log.items = log.items.slice(0, 2).map(item => journalLine(item, 100));
  if (!log.items.length) log.items = ['업무가 완료되었습니다. 별도 결과 응답은 없습니다.'];
}
