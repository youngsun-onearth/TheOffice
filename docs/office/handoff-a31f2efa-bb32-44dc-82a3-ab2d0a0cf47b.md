# Pixel Office 개발 인수인계

## 담당과 현재 상태

- 담당은 **Erin Hannon · UNIVERSE 통합개발부 · The Office 앱 개발**이다. 프로젝트 루트는 `/Users/a/Documents/Git/Office`다.
- Pixel Office는 부서별 프로젝트에서 여러 Codex 팀원이 각자의 대화 세션으로 일하는 로컬 macOS 앱이다. Electron main이 `codex app-server`와 JSON-RPC로 통신하고, React renderer는 제한된 IPC를 통해 사무실·대화·업무·보고서를 표시한다.
- 2026-11-24 기준 마지막으로 생성하고 검증한 패키지는 [Pixel Office 0.10.60.app](</Users/a/Documents/Git/Office/release/mac-arm64/Pixel Office 0.10.60.app>)이다. 사용자가 실행 중인 앱의 버전과 교체 여부는 확인하지 않았다.
- 최근 요청까지 구현과 검증을 마쳤다. 착수할 미완료 개발 업무는 없다. 새 지시를 기다린다.
- 이번 인수인계 세션은 읽기 전용이며 네트워크가 제한되어 있다. 다음 개발 세션에서는 그때의 권한과 저장소 지침을 확인한다.

## 반드시 지킬 요구와 제약

- 한국어로 응답한다. 개발 요청을 받으면 작업 전에 **개발과 테스트 예상 시간을 각각 범위로** 알리고 바로 착수한다. 예상보다 오래 걸리면 이유와 남은 작업을 알린다. 인사·간단한 질문·인수인계로 과거 작업을 재개하지 않는다.
- 개발 전 루트 `AGENTS.md`, 변경 범위의 하위 지침, `ERIN_CONTEXT.md`, `docs/ERIN_ARCHITECTURE.md`를 확인한다. 이 문서의 완료 내역과 명령은 참고용이다.
- 실행 중인 Pixel Office, Electron main, 연결된 Codex app-server를 종료·재시작하거나 실행 중인 번들을 덮어쓰지 않는다. 패키징 보호 검사를 우회하지 않는다. 운영 앱 교체와 새 앱 실행 시점은 사용자가 정한다.
- 실제 상태 파일 `~/Library/Application Support/Pixel Office/office.json`을 직접 편집하지 않는다. 실제 팀원 세션에 테스트 지시를 보내거나 대화·세션 ID·권한을 초기화하지 않는다. UI 검증은 `scripts/test-electron.cjs`와 프로젝트 안의 격리 데이터·모의 Codex를 사용한다. 테스트 창은 표시되거나 포커스를 가져가면 안 된다.
- 사용 한도·잔여량 조회와 자동 중지는 앱이 담당한다. 팀원과 팀장은 사용량을 직접 조회·계산·추정·감시하지 않는다. 서브에이전트를 생성하지 않는다. 명시적 지시 없이 프로젝트 밖 파일 수정, 배포·업로드·push, 외부 메시지 전송을 하지 않는다.
- 팀장이 참여 QA에게 검증을 맡긴 팀 업무에서는 비QA 담당자가 구현·수정과 보고를 맡고 테스트·빌드·브라우저 검증은 QA에게 넘긴다. 개인 업무와 QA 없는 팀 업무는 담당자가 검증한다.
- 사용자만 내릴 수 있는 결정은 앱의 네이티브 질문 또는 응답 전체를 감싼 `<user_question>…</user_question>`으로 묻는다. 팀장에게 전달할 기술 질문은 `<team_question>`을 쓴다.
- 일반 팀원은 소속 부서 프로젝트에서 일한다. 공용 Erin과 경리는 `OfficeState.officeProject`를 사용한다. 부서를 바꿔도 공용 팀원의 세션과 작업 프로젝트가 유지되어야 한다.

## 핵심 완료 사항

### 0.10.60 · 사업전략 기획자와 팀장석

- **사업전략 기획자(Business Strategist)**를 영입 목록에 추가했다. 인재상은 목표 시장·고객, 경쟁 대안, 수익 모델과 시장 진입, 실행 로드맵과 성과 지표, 신사업 발굴 회의의 시장 신호 조사 기준을 다룬다.
- **팀장석은 직책이고 전문 역할은 별도**다. 영입 시 역할 카드 또는 직접 입력을 사용할 수 있고, 자리 선택을 바꿔도 선택한 전문 역할은 유지된다. 팀장석이 비어 있으면 기존 일반 팀원의 대화창에서 `팀장 자리로 임명`을 누를 수 있다. 임명은 해당 부서 안에서 팀원 ID·대화·스레드·전문 역할을 유지한다. 진행·예약 업무나 이동이 남은 팀원은 상태를 정리한 뒤 임명한다.
- 기존 `개발 팀장` 기본 역할을 영입 목록에서 제거했다. 저장된 활성 팀원에게 이전 기본 인재상이 연결돼 있으면 로딩 시 연결을 해제하고, 기존 역할명이 기본 프로필 이름과 같으면 `전문 역할 미지정`으로 표시한다. 팀장석·대화·스레드는 유지된다. 기존 팀장 대화창의 `팀장 전문 역할 변경`에서 전문 역할을 선택하거나 입력할 수 있다. 변경한 인재상은 같은 세션의 이후 지시에 적용된다.
- `To-Do → 팀장에게 전달 → 팀 업무 시작`에서 실제 전달이 시작된다. 팀장에게 해당 부서의 To-Do 원문·경로와 배정·질문 답변·완료 보고·검증 조율 지침을 함께 보낸다. 조율 지침은 팀 업무 호출에 붙는다. 일반 업무와 입사 온보딩은 해당 팀원의 전문 역할을 사용한다.
- 팀장은 참여 팀원의 역할·이력·현재 상태를 보고 업무를 배정하고, 다음 배정과 완료 여부를 판단한다. 앱은 기존 세션으로 지시를 중계한다. 서로 다른 팀원은 병렬로 실행할 수 있고 같은 팀원에게는 동시에 한 업무만 실행한다. 같은 업무 ID는 최초 실행 포함 최대 3회 시도한다. 부서별 To-Do와 팀 보고서 보관 흐름을 유지한다.

| 변경 범위 | 경로 |
|---|---|
| 역할 목록과 인재상 | `electron/role-profiles.ts`, `role-prompts/사업전략 기획자(Business Strategist)/인재상.md` |
| 임명·전문 역할 변경·기존 데이터 처리 | `electron/office.ts`, `electron/main.ts`, `electron/preload.ts`, `src/api.ts`, `src/App.tsx` |
| 팀장 조율 지침과 To-Do 전달 | `electron/team-coordinator.ts`, `electron/team-directives.ts`, `electron/instructions.ts`, `src/DepartmentTodo.tsx`, `src/TeamWork.tsx` |
| 관련 검증 | `electron/team-office.test.ts`, `scripts/roles-smoke.cjs`, `scripts/team-manager-smoke.cjs`, `scripts/todo-smoke.cjs` |

### 이전 변경 중 유지할 동작

- **0.10.58~0.10.59**에서 제품 법무 담당 사내변호사와 제품 개발 엔지니어 역할을 추가했다. 제품 개발에는 요구사항, 하드웨어 통합, AI 카메라 모듈 검증, 양산 준비를 포함한다. 기본 인재상은 각 `role-prompts/<역할명>/인재상.md`에 있다. 역할 영입은 인재상 → 선택 인수인계 순서로 읽기 전용 온보딩을 수행하며 업무 지시 횟수를 올리지 않는다.
- **0.10.57 건물 전체 보기**는 회전 중에도 층별 현황 카드를 해당 층에 연결한다. 1층은 회사 라운지, 2층은 인터랙티브 제작 본부, 신사업 본부는 꼭대기다. 1층 3D 모델은 회사 라운지와 배치·색상 기준을 공유한다. 실제 팀원의 작업 상태에 따라 착석 타이핑을 표시하며, 완료·대기와 모션 줄이기 설정을 반영한다. 관련 경로는 `electron/office-floors.ts`, `src/BuildingModel.tsx`, `src/BuildingStage.tsx`, `src/building-scene.ts`, `src/building-atrium.ts`, `src/atrium-design.ts`다.
- **0.10.56 동시 업무 최적화**는 진행 기록의 저장을 묶고, 열린 대화의 변경분만 renderer에 보낸다. 전체 상태 조회와 기존 저장 형식은 호환된다. 종료 전 최종 저장과 최신 저장을 지키는 처리도 유지한다. 관련 경로는 `electron/office-store.ts`, `electron/office-view.ts`, `src/conversation.ts`, `src/App.tsx`다. 캐릭터 런타임 이미지 14종은 픽셀이 일치하는 무손실 WebP이며, 2D·3D 화면 변경 시 원본 그래픽 품질을 유지한다.
- **신사업 발굴 회의**는 다른 부서 팀원도 참가할 수 있다. 시장 신호 조사에서 각 참가자가 자신의 분야 상황에 맞는 신호를 스스로 선정하고 출처·시점·관찰과 추정을 기록한다. 진행자가 지시와 취합을 맡고 결과 카드는 신사업 본부 캐비닛에 누적된다. 아이디어 회의의 결과를 실제 실험·업무 실행으로 자동 전환하지 않는다. 관련 경로는 `electron/venture-workflow.ts`, `electron/venture-turns.ts`, `electron/venture-types.ts`, `src/VentureMeeting.tsx`다.
- 포커스룸·전사 회의의 기존 소집은 캐릭터 이동과 배치다. 진행 중인 업무 등으로 자리를 비울 수 없는 팀원은 제외하고, 회의 중 새 업무를 받으면 참석 목록에서 빠진다. 소집만으로 모델 발언을 실행하지 않는다. 세션 복원에서는 실제로 유휴 상태가 확인된 세션만 같은 ID로 다시 연결하고 취소된 지시의 재생을 방지한다. 관련 경로는 `electron/meetings.ts`, `electron/thread-connections.ts`, `electron/office.ts`다.

## 검증과 확인 범위

- **0.10.60**에서 TypeScript·Vite 빌드와 자동 테스트 **175개**를 통과했다. 격리된 패키지에서 사업전략 기획자 역할 표시, 팀장석 영입과 읽기 전용 온보딩, 기존 팀원 임명, 전문 역할 변경 시 스레드 보존, To-Do 원문과 팀 조율 지침 동시 전달, 부서별 To-Do 분리와 팀 업무 종료를 확인했다. 코드 서명, 버전 표기 6곳, 번들에 들어간 빌드·인재상 파일의 일치도 검증했다. 기존 Vite 청크 크기 경고가 있다.
- **0.10.57**에서는 좁은 창의 12개 층 카드, 회전·층 이동, 실제 타이핑 프레임, 모션 줄이기, WebGL 미지원 시 층 이동, 24개 동시 모의 업무의 최종 응답 저장을 확인했다. 회사 라운지 페이지 자체의 화면도 0.10.56과 같은 조건에서 픽셀이 일치했다.
- 위 검증은 로컬 빌드와 격리 환경 결과다. 운영 앱에서의 새 버전 동작과 과거에 복원 지연을 보고한 실제 Andy 세션의 회복 여부는 확인하지 않았다. 과거에 보고된 실제 시장 신호 조사 실패의 개별 원인도 확인하지 않았다. 새 지시나 재현 정보가 오면 그 범위에서 확인한다.

## 다음 행동 순서와 필요한 명령

1. 새 개발 지시를 받으면 권한과 저장소 지침을 확인하고 개발·테스트 예상 시간을 알린다. 실제 운영 앱의 데이터와 세션은 건드리지 않는다.
2. 변경 범위에 맞춰 빌드와 테스트를 실행한다. 역할·임명·팀 업무 변경에는 아래 UI 스크립트를 우선 사용한다. 건물 화면은 `scripts/work-results-smoke.cjs`, 동시 업무는 `scripts/concurrency-perf.cjs`, 신사업 회의는 `scripts/venture-meeting-smoke.cjs`, 세션 복원은 `scripts/connection-recovery-smoke.cjs`를 참고한다.
3. 개발 결과는 `package.json`, `package-lock.json`, 번들 내부 `package.json`과 `Info.plist`의 버전을 맞춰 별도의 로컬 `.app`으로 만든다. 서명과 내부 버전, 패키지에서의 변경 동작을 확인하고 경로를 보고한다.

```sh
npm run build
npm test
node scripts/roles-smoke.cjs
node scripts/team-manager-smoke.cjs
node scripts/todo-smoke.cjs
node scripts/pack-mac.cjs
codesign --verify --deep --strict 'release/mac-arm64/Pixel Office <버전>.app'
```

패키지 UI를 검증할 때는 `OFFICE_TEST_APP`에 해당 `.app`의 `Contents/MacOS/Electron` 경로를 지정하고 같은 격리 스크립트를 실행한다.