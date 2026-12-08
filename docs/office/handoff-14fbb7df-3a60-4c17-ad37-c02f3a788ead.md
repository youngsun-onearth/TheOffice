# Pixel Office 개발 인수인계

## 담당과 현재 상태

- 담당은 **Erin Hannon · UNIVERSE 통합개발부 · The Office 앱 개발**이다. 프로젝트 루트는 `/Users/a/Documents/Git/Office`다.
- Pixel Office는 부서마다 프로젝트 폴더를 연결하고, 팀원마다 독립된 Codex 대화 세션으로 일하는 로컬 macOS 앱이다. Electron main이 `codex app-server`와 JSON-RPC로 통신하며, React 화면은 preload의 제한된 IPC를 사용한다.
- 2026-12-08 기준 마지막으로 생성하고 검증한 로컬 패키지는 [Pixel Office 0.10.75.app](</Users/a/Documents/Git/Office/release/mac-arm64/Pixel Office 0.10.75.app>)이다. 사용자가 실행 중인 버전과 실제 교체 여부는 확인하지 않았다.
- 착수할 미완료 개발 업무는 없다. 마지막 Git 공유 문의에는 현재 패키지의 배포 조건을 확인해 답했다. 공유용 빌드, 커밋, 업로드, 배포는 진행하지 않았다. 마지막 확인 당시 작업 트리에 이전 변경이 남아 있었으므로 다음 작업에 앞서 현재 상태를 확인하고 기존 변경을 보존한다.

## 반드시 지킬 요구와 제약

- 한국어로 응답한다. 개발 요청을 받으면 개발과 테스트 예상 시간을 각각 범위로 먼저 알리고 바로 착수한다. 예상보다 오래 걸리면 이유와 남은 작업을 알린다. 인사나 간단한 질문으로 이전 업무를 재개하지 않는다.
- 실제 개발에 앞서 루트 `AGENTS.md`, 변경 범위의 하위 지침, `ERIN_CONTEXT.md`, `docs/ERIN_ARCHITECTURE.md`를 확인한다. 이 인수인계 세션은 읽기 전용이다. 새 세션의 권한은 그때 다시 확인한다.
- 실행 중인 Pixel Office, Electron main, 연결된 Codex app-server를 종료하거나 재시작하지 않는다. 실행 중인 번들을 덮어쓰거나 패키징 보호 검사를 우회하지 않는다. 검증한 후보는 `release/` 아래 별도 버전으로 만들고, 운영 앱 교체와 실행은 사용자가 결정한다.
- 실제 상태 파일 `~/Library/Application Support/Pixel Office/office.json`을 직접 편집하지 않는다. 실제 팀원 세션에 테스트 지시를 보내거나 대화·세션·권한을 초기화하지 않는다. UI 테스트는 `scripts/test-electron.cjs`, 프로젝트 안의 격리 데이터, 모의 Codex를 사용한다. 테스트 창의 표시와 포커스 획득을 피한다.
- Codex 사용 한도 조회와 자동 중지는 앱이 담당한다. 담당 팀원이 직접 사용량을 조회·계산·추정·감시하지 않는다. 서브에이전트를 생성하지 않는다. 명시적 지시 없이 프로젝트 밖 파일 수정, 배포·업로드·push, 외부 메시지 전송을 하지 않는다.
- 팀장이 참여 QA에게 검증을 맡긴 팀 업무에서는 구현과 보고를 담당하고 테스트·빌드·UI 검증은 QA에게 넘긴다. 개인 업무와 QA 없는 팀 업무는 담당자가 검증한다. 사용자만 결정할 사항은 앱의 네이티브 질문 또는 응답 전체를 감싼 `<user_question>…</user_question>`으로 묻는다. 팀장에게 전달할 기술 질문에는 `<team_question>`을 사용한다.

## 최근 구현과 검증

| 버전 | 완료 사항 | 주요 경로 |
|---|---|---|
| **0.10.75** | 루틴 작성·수정 창의 폭과 높이가 앱 크기와 내용에 맞춰 조정된다. 목록이 길어지면 목록 영역에서 스크롤하며, 입력란과 저장 버튼은 한 화면에 들어온다. 격리한 소스와 패키지에서 640×540 창, 루틴 18개, 긴 지시, 삭제 확인, 크기 변경 후 초안 유지를 확인했다. | `src/DailyRoutines.tsx`, `src/daily-routines.css`, `src/App.tsx`, `scripts/routines-smoke.cjs` |
| **0.10.74** | 팀원이 있는 부서도 **부서 설정 → 프로젝트 폴더 선택 → 저장**으로 작업 폴더를 바꿀 수 있다. 진행 중인 업무나 세션 연결이 있는 부서는 종료 후 변경한다. 팀장과 일반 팀원의 다음 지시와 루틴은 새 폴더의 작업 경로·쓰기 범위·`AGENTS.md`를 사용한다. 에린과 경리는 공용 `OfficeState.officeProject`를 사용한다. 기존 대화의 상대 링크는 당시 프로젝트를 기준으로 열리며, 기존 To-Do와 인수인계 파일은 원래 위치에서 찾아볼 수 있다. | `electron/office.ts`, `electron/thread-connections.ts`, `electron/types.ts`, `src/App.tsx`, `scripts/office-fit-smoke.cjs` |
| **0.10.73** | 팀원 대화창의 **루틴**에서 매일 실행할 시각과 업무를 여러 개 등록하고 수정·일시 정지·삭제할 수 있다. 한국 시간 기준으로 앱 시작 시 또는 실행 중 당일의 기한이 지난 루틴을 처리한다. 팀원이 바쁘거나 연결이 준비되지 않으면 당일 중 가능해질 때까지 기다리며, 전날 놓친 루틴은 건너뛴다. 실행은 일반 업무 흐름을 사용하고 대화에 `자동 루틴`으로 표시된다. | `electron/daily-routines.ts`, `electron/office.ts`, `electron/main.ts`, `electron/preload.ts`, `src/api.ts`, `src/DailyRoutines.tsx` |
| **0.10.72** | **투자 포트폴리오 매니저** 역할을 영입 목록에 추가했다. 회사 운영자금을 고려한 주식·달러·엔화·금 배분, 환율·손실 위험, 리밸런싱, 거래 비용과 대표의 결정 항목을 인재상에 담았다. 패키지에서 역할 선택과 읽기 전용 온보딩 전달을 검증했다. | `electron/role-profiles.ts`, `role-prompts/투자 포트폴리오 매니저/인재상.md`, `scripts/roles-smoke.cjs` |
| **0.10.71** | 대화와 인수인계·팀 보고서·부서 지침의 Markdown 링크를 처리한다. HTTP(S)는 기본 브라우저, 로컬 폴더는 Finder, 파일과 `.app` 번들은 Finder에서 해당 항목을 선택한다. 절대·상대 경로, `file:` URL, 파일 줄 번호, 공백·한글이 포함된 경로와 키보드 열기를 검증했다. 외부 열기 호출은 격리 테스트에서 대체했다. | `src/OfficeMarkdown.tsx`, `electron/open-link.ts`, `electron/main.ts`, `electron/preload.ts`, `scripts/links-smoke.cjs` |

- **폴더 변경 시 세션 재연결**은 다음 업무 전에 해당 팀원의 기존 구독을 해제하고 같은 대화 ID를 새 폴더에 재연결한다. 모델 호출 없이 새로 만든 격리 Codex 대화에서, 구독 유지 상태의 `thread/resume`은 이전 경로를 반환하고 구독 해제 후에는 같은 ID로 새 경로를 반환하는 것을 확인했다. 아직 첫 업무를 보내지 않은 빈 연결은 새 프로젝트에서 다시 시작할 수 있다. 관련 회귀 테스트는 `electron/office.test.ts`와 `scripts/connection-recovery-smoke.cjs`에 있다.
- **루틴 중복 방지**는 실제 업무 전송 직전에 한국 날짜와 업무 기록을 원자적으로 저장한다. 앱 재시작이나 같은 루틴의 시각 수정·재활성화가 당일 실행 기록을 초기화하지 않는다. 이미 전송한 업무는 결과가 오류여도 같은 날 자동 재전송하지 않는다. 세션 준비 중 자정이 지나면 전날 업무를 보내지 않는다. 휴가로 대화 세션이 바뀌어도 같은 인원의 루틴과 당일 기록이 이어진다.
- **0.10.75 검증**에서 TypeScript·Vite 빌드, 자동 테스트 **182개**, 격리 루틴 UI 테스트를 통과했다. 패키지의 코드 서명, 버전 표기, 빌드 및 인재상 파일의 일치도 확인했다. 기존 Vite 청크 크기 경고가 있다.

## 기존 동작을 수정할 때 참고할 경로

- 라운지의 미확인 완료 업무는 날짜가 지나도 누적된다. 짧은 한 줄 요약을 누르면 해당 팀원의 대화에서 업무가 시작된 위치로 이동해 이후 대화를 볼 수 있다. 업무일지에는 인원별 전체 확인이 있다. `electron/lounge.ts`, `electron/work-journal.ts`, `src/CompanyLounge.tsx`, `src/WorkJournal.tsx`, `src/App.tsx`를 참고한다.
- 휴가는 인수인계 후 짐 없이 퇴장하고 같은 팀원이 복귀해 새 세션에서 인수인계를 읽는다. 휴가 전 대화는 보관한다. 해고는 해당 자리를 비운다. `electron/office.ts`, `electron/choreography.ts`를 참고한다.
- 팀장석과 전문 역할은 별도다. 팀 업무는 To-Do 전달부터 시작하며 팀장이 배정과 완료를 조율한다. 부서별 To-Do와 팀 보고서는 각각의 프로젝트 경로에서 관리한다. `electron/team-coordinator.ts`, `electron/team-directives.ts`, `electron/todo-file.ts`, `src/TeamWork.tsx`를 참고한다.

## Git 공유 문의와 남은 확인

- `release/`는 `.gitignore`로 제외되어 현재 레포를 내려받으면 실행 번들이 포함되지 않는다. `0.10.75.app`은 약 271 MiB이고 내부 Electron Framework 파일 하나가 약 197 MiB여서 일반 GitHub 저장소의 파일당 100 MiB 제한을 넘는다. 사용자에게 소스는 Git에, 앱 ZIP은 GitHub Releases에 첨부하는 방식을 설명했다. [GitHub 대용량 파일 안내](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github)
- 현재 번들은 **Apple Silicon·macOS 13 이상**용이며 ad-hoc 서명을 사용한다. 배포용 Developer ID 서명과 공증이 없어 받는 Mac의 Gatekeeper 정책에 따라 첫 실행이 막힐 수 있다. 다른 사람의 Mac에서 실행하는 검증은 수행하지 않았다. [Apple 앱 실행 안내](https://support.apple.com/en-us/102445)
- 실제 업무에는 받는 사람의 Codex CLI와 로그인이 필요하다. `scripts/pack-mac.cjs`가 번들 메타데이터의 `officeProject`에 빌드한 Mac의 절대 경로를 넣으므로, 타인 배포를 요청받으면 공용 에린·경리 작업 폴더를 최초 실행 시 받는 사람이 지정하는 흐름부터 검토한다. 현재 번들의 배포 가능성 설명은 완료했으며, 후속 작업은 새 지시를 기다린다.

## 다음 개발 시 실행 순서

1. 새 요청의 범위와 권한을 확인한 뒤 예상 시간을 안내한다. 저장소 지침과 관련 경로를 읽고 작업 트리와 기존 패키지 버전을 확인한다.
2. 변경 범위에 맞춰 빌드·테스트를 수행한다. 루틴은 `scripts/routines-smoke.cjs`, 부서 폴더는 `scripts/office-fit-smoke.cjs`, 세션 재연결은 `scripts/connection-recovery-smoke.cjs`, 링크는 `scripts/links-smoke.cjs`, 역할은 `scripts/roles-smoke.cjs`를 사용한다.
3. 소스와 잠금 파일의 버전을 맞춘 뒤 별도 `.app`으로 패키징한다. 서명, 내부 `package.json`과 `Info.plist`의 버전, 관련 패키지 동작을 확인하고 경로를 보고한다.

```sh
npm run build
TMPDIR="$PWD/.test-artifacts" npm test
node scripts/routines-smoke.cjs
node scripts/pack-mac.cjs
codesign --verify --deep --strict 'release/mac-arm64/Pixel Office <버전>.app'
```

패키지 UI를 검증할 때는 `OFFICE_TEST_APP`에 해당 번들의 `Contents/MacOS/Electron` 경로를 지정하고 같은 격리 스크립트를 실행한다.