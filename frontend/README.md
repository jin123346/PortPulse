# Port Pulse 프론트엔드

항만 운영 현황, 항만 상세, 기간별 통계, AI Assistant와 시스템 모니터링을 제공하는 독립 React 앱입니다. Spring Boot는 `backend/`, 데이터 수집과 스케줄은 `pipeline/`과 `airflow/`에 있습니다.

## 실행

Node.js 20.19 이상인 20.x 또는 22.12 이상과 npm이 필요합니다. 기존 백엔드와 데이터 환경을 준비한 다음 저장소 루트에서 Spring Boot를 시작합니다.

```powershell
.\gradlew.bat :backend:bootRun
```

별도 터미널에서 다음 명령을 실행합니다.

```powershell
cd frontend
npm ci
npm run dev
```

프론트엔드는 `http://localhost:5173`에서 실행되며 Vite가 `/api` 요청을 기본적으로 `http://localhost:8080`으로 전달합니다. 대상이 다르면 `.env.example`을 참고해 `frontend/.env.local`을 작성하고 개발 서버를 재시작합니다.

| 설정 | 용도 |
| --- | --- |
| `VITE_BACKEND_PROXY_TARGET` | 개발 및 로컬 미리보기에서 프록시할 Spring Boot 주소 |
| `VITE_API_BASE_URL` | 브라우저에서 호출할 API 원본 주소. 빈 값은 동일 출처 사용 |
| `VITE_GRAFANA_URL` | 사이드바에 표시할 Grafana 주소. 개발 기본값은 `http://localhost:3000`, 운영 기본값은 비어 있음 |

`VITE_` 값은 공개 설정에만 사용합니다. Gemini 키와 DB 인증정보는 기존 백엔드 구성으로 설정합니다.

## 검증 및 배포 빌드

```powershell
npm run typecheck
npm run lint
npm run build
npm run preview
```

정적 배포 산출물은 `frontend/dist/`에 생성됩니다. 웹 서버에서 `/api/*`를 Spring Boot에 전달하고, 정적 파일 외의 React 라우트는 `index.html`로 처리합니다. 별도 API 출처를 사용할 경우 빌드 전에 원본 주소를 지정하고 해당 서버의 CORS 설정을 확인합니다. AI 응답 제한 시간은 프론트엔드에서 90초이므로 앞단 프록시의 제한도 함께 확인합니다. 기존 Spring Boot 대시보드는 백엔드의 루트 주소에서 계속 사용할 수 있습니다.

## 코드 구조

```text
src/
├── api/            공통 Fetch 클라이언트, Query 설정, 기간 통계 어댑터
├── components/     공통 UI, 대시보드, 차트, 분석 결과, 채팅
├── hooks/useChat   화면 간 공유되는 요청 및 대화 상태
├── pages/          Overview, Port Detail, Analytics, AI Assistant
├── types/          Spring Boot DTO에 대응하는 응답 타입
├── utils/          날짜, 수치, 선박 체류 상태
├── App.tsx         라우팅, 사이드바, 테마, AI 패널
└── main.tsx        애플리케이션 진입점과 QueryClient
```

React 19, TypeScript, Vite, Tailwind CSS, ECharts, TanStack Query, React Router, react-markdown, remark-gfm과 Lucide React를 사용합니다. 기존 정적 화면의 자체 구현 막대 차트는 ECharts로 이관했습니다.

## 전환 결과와 API

| 화면 | 연결된 API | 기능 |
| --- | --- | --- |
| Overview | `GET /api/kpi/daily?date=` | 최신 완료일·기준일 조회, 일일 입출항·전년 비교, 상위 10개 항만, 지역·항만명·코드 필터, KPI 정렬과 이상 징후 |
| Port Detail | `GET /api/kpi/{portCode}/daily?date=`, `GET /api/kpi/{portCode}/hourly?date=` | 항만·기준일 선택, 7일 평균과 증감률, 톤수, 전년 비교, 시간대별 점유 및 출항 미확인, 입출항 선박과 체류 상태 필터 |
| 선박 히스토리 | `GET /api/ships/{clsgn}/calls?limit=20`, `GET /api/ship-calls/{shipCallId}/events` | 항차 선택 및 관제 타임라인 |
| Overview · 수집 파이프라인 | `GET /api/pipeline/runs?limit=10`, `POST /api/pipeline/runs` | 최근 이력, 실행 상태 갱신, 수집 실행, 실패 및 부분 성공 건 재실행 |
| System Monitoring | `GET /api/monitoring/summary` | 데이터 품질, 관제 매칭, MART 누락과 이상 징후, 설정 시 Grafana 링크 |
| Analytics | `GET /api/analytics/period`, `GET /api/kpi/daily` | 기간·항만·순위 기준 선택, 기간 KPI, 차트, 항만별 집계 및 이전 기간 대비 |
| AI Assistant | `POST /api/ai/chat` | 질문 전송, 취소, 재시도, Markdown 답변 복사, 사용 도구와 처리 시간 |

기간 조회 규격은 [기간별 통계 API](docs/analytics-api.md)를 참고합니다.

## AI Assistant

패널과 전체 화면은 같은 Chat과 useChat 상태를 사용합니다. 최초 요청에는 `message`를 보내고, 후속 요청에는 백엔드에서 받은 `conversationId`를 함께 보냅니다. 같은 탭에서 새로고침해도 완료된 대화와 마지막 정상 응답 시각을 `sessionStorage`에서 복원합니다. 30분이 지나거나 서버가 새 대화 ID를 반환하면 이전 대화가 종료되었다고 안내합니다. **새 대화**는 탭에 저장된 대화를 지웁니다.

취소는 브라우저의 응답 대기를 중단합니다. 서버와 Gemini에서 이미 시작된 처리는 계속될 수 있습니다. 렌더러는 Markdown 표와 코드 블록을 지원하며 원시 HTML을 건너뜁니다. 응답에는 실행 시간과 항만 순위를 실제 조회했을 때의 조회 완료 표시가 포함됩니다.

### SSE와 구조화된 응답 확장

서버가 SSE를 지원하면 `api/ai.ts`에서 이벤트를 읽고 `useChat`에서 상태를 갱신합니다. 요청 취소에는 기존 AbortSignal을 재사용합니다.

| 이벤트 | 화면 상태 |
| --- | --- |
| `status` | 서버가 알려준 실제 진행 상태 |
| `tool_start`, `tool_result` | 실행 도구 및 구조화된 결과 |
| `message_delta` | 동일 답변에 이어 붙이는 텍스트 |
| `done`, `error` | 최종 응답 및 처리 시간 또는 오류 상태 |

`ChatMessage`가 정의하는 선택적 `ChartData`는 검증된 구조화 데이터가 제공될 때 연결할 자리입니다. 현재 API에서 사용하는 전송 방식은 JSON REST입니다.

## 전환 검증 기록

- TypeScript 검사, ESLint, 프로덕션 빌드를 통과했습니다. 빌드에서 JS 번들 크기 경고가 발생했습니다.
- Vite에서 Overview, Port Detail, Analytics, AI Assistant 라우트의 HTTP 응답과 기존 Spring Boot의 KPI, 항만 상세, 시간별 점유, 선박 이력·관제, 수집 이력, 모니터링 응답을 확인했습니다.
- 프록시를 거쳐 AI 질문을 보내고 `getTopPorts` 도구와 처리 시간 약 34.7초가 포함된 답변을 받았습니다.
- 브라우저 화면의 반응형 레이아웃과 사용자 상호작용은 브라우저 연결 문제로 미검증입니다. 실제 수집 실행·재실행은 데이터에 쓰는 작업이므로 이력 조회로 확인 범위를 제한했습니다.
