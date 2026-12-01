# AGENT_PLAN.md — 역할 분리

> 실제로 사용한 Agent·프롬프트·결과에 맞게 수정해서 제출하세요.

## Agent 구성 (5개)

| Agent | 맡은 일 | 입력 | 산출물 | 쓸 수 있는 범위 |
|---|---|---|---|---|
| **Planner** | 요구사항 정의, 기능 우선순위, 작업 분해 | 주제, 사용자 인터뷰 메모 | README.md, 작업 목록 | 문서만 |
| **UI Agent** | Stitch로 화면 생성, DESIGN.md 정리 | README, 레퍼런스 | Stitch 화면 6종, DESIGN.md | Stitch MCP (프로젝트 생성·수정) |
| **Core Coding Agent** | 서재·통계·메모·타이머·저장 | DESIGN.md, Stitch 화면 | index.html 기록 기능 | `feat/core-*` 브랜치 파일만 |
| **AI Coding Agent** | 책 검색, 감정 분석, 의미 검색, 책 대화, OCR, `api/ai.js` | 프롬프트 설계서 | AI 기능 + 서버리스 함수 | `feat/ai-*` 브랜치 파일만 |
| **QA Agent** | 기능·디자인·보안 검증, PR 리뷰 코멘트 | PR Diff, Preview URL | 체크리스트 결과, 리뷰 코멘트 | 읽기 + 코멘트만 |

## 왜 나눴나
- **Core와 AI를 분리**: AI 기능은 응답 형식 오류·지연·키 관리 같은 실패 지점이 달라서, 기록 기능과 섞이면 한쪽 버그가 다른 쪽을 막는다.
- **QA는 쓰기 권한 없음**: 만든 Agent가 스스로 검사하면 같은 실수를 놓친다. 검사자는 코드를 고칠 수 없게 해서 판단만 하게 했다.
- **UI Agent만 Stitch 접근**: 디자인 기준(DESIGN.md)은 한 곳에서만 바뀌어야 일관성이 유지된다.

## 충돌 방지 규칙
1. 한 Agent = 한 브랜치. 같은 파일을 동시에 고치지 않는다.
2. `index.html`은 영역 주석(`/* ---------- storage ---------- */` 등)으로 구역을 나누고, 각 Agent는 자기 구역만 수정한다.
3. 공통 함수(`put`, `render`, `esc`) 변경은 Planner 승인 후 Core Agent만 한다.
4. 모든 병합은 사람이 Preview 확인 후 승인한다.

## MCP 권한 (최소 권한)
| MCP | Agent | 권한 단계 | 막아둔 것 |
|---|---|---|---|
| Stitch | UI Agent | 프로젝트 읽기·화면 생성 | 다른 프로젝트 접근 |
| GitHub | Core / AI | Read → Limited Write(feature 브랜치) | main push, merge, Issue 닫기 |
| GitHub | QA | Read + Review 코멘트 | 파일 수정, merge |
| — | 사람 | Approve, Merge, Production 배포 | — |

## Human-in-the-loop 지점
1. Planner가 만든 기능 목록 확정
2. Stitch 화면 → DESIGN.md 확정
3. PR마다 Preview 화면 직접 확인 후 Approve
4. main Merge = Production 배포 승인
5. API 키 등록은 사람만 (Vercel 환경변수)
