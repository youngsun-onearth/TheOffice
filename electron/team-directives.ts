import type { TeamRun, TeamTask } from './types';

export interface ManagerDirective {
  assignments?: { id?: string; title?: string; memberId: string; prompt?: string; instruction?: string }[];
  updates?: { taskId: string; status: TeamTask['status']; reason?: string }[];
  report?: string;
  answer?: string;
  done?: boolean;
  outcome?: 'completed' | 'partial';
}
export const TEAM_TASK_ATTEMPT_LIMIT = 3;

// A transport envelope only: the app does not parse or judge the To-Do itself.
export function managerDirective(text: string): ManagerDirective | undefined {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '');
  try {
    const raw = JSON.parse(trimmed);
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : undefined;
  } catch { return undefined; }
}
export function workerQuestion(text: string): string | undefined {
  const match = text.trim().match(/^<team_question>([\s\S]+)<\/team_question>$/);
  if (match?.[1].trim()) return match[1].trim();
  const envelope = managerDirective(text) as any;
  return envelope?.type === 'question' && typeof envelope.question === 'string' && envelope.question.trim() ? envelope.question.trim() : undefined;
}
export const MANAGER_TRANSPORT = `앱은 To-Do를 분석하거나 업무 수·선행 관계·수정 파일·완료 조건을 판단하지 않습니다. To-Do 원문과 팀원 정보를 직접 읽고 담당자 배정, 업무별 프롬프트, 실행 순서, 질문 답변, 완료 여부를 판단하세요. 기존의 60개 제한과 앱의 자동 선행 관계 판단은 적용하지 않습니다. 같은 업무 ID는 최초 실행을 포함해 최대 ${TEAM_TASK_ATTEMPT_LIMIT}회 시도합니다. 상한에 도달해 추가 재시도가 필요하면 해당 업무만 보류하고 가능한 다음 업무를 배정하세요. 같은 업무의 재배정에는 기존 ID를 유지하고 새 ID로 상한을 우회하지 마세요. 보류 업무를 성공으로 처리하지 마세요.
앱은 assignments의 prompt를 담당자의 기존 세션에 전달하고, 같은 담당자의 지시는 순서대로 실행합니다. 지금 시작할 업무만 assignments에 넣으세요. 나중에 시작할 업무는 보고를 받은 후 새로 배정하세요. 병렬 실행 여부와 같은 파일의 충돌 방지도 팀장이 판단하세요.
질문이나 완료 보고를 받을 때마다 report에 갱신된 팀 업무보고서 전체를 작성하세요. 누가 어떤 지시를 언제 받았는지, 질문과 답변, 완료 보고와 남은 내용을 기록하세요. To-Do.md 수정 여부도 직접 판단해 수행할 수 있습니다. 계획·검토 단계의 프로젝트 읽기와 검증 도구를 사용할 수 있으며, 맡은 프로젝트와 사용자의 권한 범위 안에서 작업하세요. 앱의 팀 보고서 파일은 report 본문으로 앱이 저장하므로 직접 수정하지 마세요.
사용자만 결정할 수 있는 사항은 JSON 배정 형식의 예외로 최종 응답 전체를 <user_question>확인할 내용</user_question>으로 작성해 대표에게 질문하세요. 답변 후 원래 조율을 이어갑니다.
전달 형식은 JSON입니다: {"assignments":[{"id":"팀장이 정한 업무 ID","title":"업무명","memberId":"아래 팀원 ID","prompt":"담당자에게 보낼 완성된 지시 원문"}],"updates":[{"taskId":"앱 업무 ID","status":"completed 또는 blocked 또는 failed","reason":"판단 근거(선택)"}],"report":"갱신한 전체 팀 업무보고서 Markdown","answer":"질문 답변(질문일 때)","done":false}.
모든 업무가 끝났다고 판단하면 done:true를 반환하세요. 보류를 남기고 종료할 때는 outcome:"partial"을 지정하세요. 추가 배정 없이 done:false이면 앱은 다음 팀장 지시를 기다립니다. 실제 팀원 목록 밖의 ID나 /root에 업무를 전달할 수 없습니다. 서브에이전트를 만들지 말고 기존 팀원의 세션만 사용하세요.`;
export function managerRoster(run: TeamRun) {
  return JSON.stringify(run.members);
}
