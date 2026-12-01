# ARCHITECTURE.md

## 개발 흐름 (Agent · MCP · 배포)

```mermaid
flowchart LR
  H([사람<br/>승인자]) --> P[Planner Agent<br/>요구사항]
  P --> U[UI Agent]
  U -- Stitch MCP --> S[(Stitch<br/>화면 6종)]
  S --> D[DESIGN.md]
  D --> C1[Core Coding Agent]
  D --> C2[AI Coding Agent]
  C1 -- GitHub MCP<br/>feature 브랜치 --> G[(GitHub)]
  C2 -- GitHub MCP<br/>feature 브랜치 --> G
  G --> PR[Pull Request]
  PR --> A[Actions<br/>lint + build]
  PR --> V[Vercel Preview]
  Q[QA Agent<br/>읽기·코멘트] -. 리뷰 .-> PR
  A --> R{Human Review}
  V --> R
  H --> R
  R -- Approve · Merge --> M[main]
  M --> PD[Vercel Production]
```

## 서비스 구조 (런타임)

```mermaid
flowchart LR
  B[브라우저<br/>index.html] -- 기록 저장 --> L[(localStorage)]
  B -- POST /api/ai --> F[Vercel Function<br/>api/ai.js]
  F -- API 키 서버 보관 --> C[Claude API]
  C --> F --> B
```

| AI 기능 | 입력 | 출력 |
|---|---|---|
| 책 검색 | 검색어 | 책 후보 JSON (제목·저자·쪽수·장르) |
| 감정·주제 분석 | 메모·감상 | 메모별 감정 라벨/정서가, 책 주제 키워드 |
| 의미 검색 | 질문 + 메모 목록 | 관련 메모 번호 + 이유 |
| 책 대화 | 질문 + 현재 쪽수 | 스포일러 없는 답변 |
| 사진 인식 | 책 페이지 사진 | 밑줄 문장 + 쪽 번호 |
| 성향·추천·전후 비교 | 기록 요약 | 문장 / 추천 목록 |

로컬에서 계산하는 것: 완독 예측(최근 14일 속도), 중단 위험, 책 연결 지도(공통 주제 + 힘 기반 배치), 시간대·집중도, 간격 반복 일정.
