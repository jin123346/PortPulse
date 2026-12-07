# AI Agent Advanced Design

## 1. Overview

Port Pulse의 AI Agent는 Gemini Function Calling을 활용하여
사용자의 자연어 질의를 해석하고
Backend에서 정의한 데이터 조회 함수를 실행합니다.

현재 구현을 기반으로 정확성, 응답 성능,
관측성 및 확장성을 개선하기 위한 후속 설계를 정의합니다.

## 2. Current Implementation

- Gemini Function Calling
- Backend에서 항만 순위 조회 함수 `getTopPorts` 실행
- 조회 파라미터 검증
- UUID 기반 대화 세션 관리
- In-memory 대화 컨텍스트
- 최근 대화 이력 및 세션 만료 관리
- 연속 질의 지원

---

## 3. Structured Context Management

- Status: Proposed

### Problem

현재는 이전 대화 이력을 LLM에 전달하여
후속 질의의 조건을 유지하도록 구성합니다.

그러나 LLM의 질의 해석 결과에 따라
사용자가 변경하지 않은 조회 조건까지 달라질 수 있습니다.

### Proposed Design

마지막으로 성공한 Tool 실행의 조회 조건을
대화 이력과 별도의 구조화된 상태로 관리합니다.

```json
{
  "conversationId": "uuid",
  "lastSuccessfulTool": "getTopPorts",
  "context": {
    "days": 7,
    "rankingType": "ARRIVAL"
  }
}
```

### Processing Policy

1. 이전에 성공한 조회 조건을 확인합니다.
2. 현재 질의에서 변경하려는 조건을 식별합니다.
3. 변경된 조건만 반영합니다.
4. 변경되지 않은 조건은 기존 값을 유지합니다.
5. Backend에서 최종 파라미터를 검증합니다.
6. 조회 성공 이후 구조화된 상태를 갱신합니다.

### Example

| User Query | Days | Ranking Type |
| --- | --- | --- |
| 최근 7일 입항 순위 알려줘 | 7 | ARRIVAL |
| 출항 기준으로 보여줘 | 7 | DEPARTURES |
| 그럼 30일 기준으로 | 30 | DEPARTURES |

### Validation

- 후속 질의 조건 유지 성공률
- 복수 조건 변경 정확도
- 잘못된 파라미터 입력 처리
- 세션 만료 이후 컨텍스트 초기화
- 조회 실패 시 기존 상태 유지 여부

---

## 4. Redis-based Conversation Management

- Status: Proposed

### Problem

현재 대화 상태는 JVM 메모리에 저장되므로
서버 재시작 시 소실되며,
다중 Backend 인스턴스 간 공유가 어렵습니다.

### Proposed Design

Redis를 대화 세션 저장소로 활용합니다.

저장 대상은 다음과 같습니다.

- Conversation ID
- Recent Conversation History
- Structured Context
- Last Activity Time

### Key Design

```text
ai:conversation:{conversationId}
```

### Considerations

- 세션 TTL
- 최대 대화 이력
- 세션 데이터 직렬화
- 동시 요청에 대한 상태 갱신
- Redis 장애 시 대응 정책
- 인증 및 세션 접근 제어

Redis를 사용하더라도 데이터 영속성과 복구 가능성은
Redis의 Persistence 및 백업 설정에 따라 달라집니다.

### Validation

- Backend 재시작 이후 세션 유지
- 다중 Backend 인스턴스 간 세션 공유
- 세션 TTL 만료 처리
- Redis 연결 장애 시 서비스 동작 확인

---

## 5. Tool Result Caching

- Status: Proposed

### Problem

동일한 조회 조건의 AI 요청이 반복될 경우
동일한 DB 조회가 반복적으로 수행될 수 있습니다.

### Proposed Design

AI 응답 전체가 아닌 Backend Tool 조회 결과를
Redis에 캐싱하는 방안을 검토합니다.

```mermaid
flowchart TD
    A[Tool Request] --> B[Normalize Parameters]
    B --> C{Cache Hit}
    C -->|Yes| D[Return Cached Data]
    C -->|No| E[PostgreSQL Query]
    E --> F[Store Cache]
    F --> G[Return Query Result]
```

### Cache Key

현재 `getTopPorts`의 입력은 `days`와 `rankingType`입니다. 캐시를 조회하기 전에 백엔드에서 최신 완료 KPI 날짜를 종료일로 정하고, `days`를 실제 시작일과 종료일로 변환합니다.
다음 예시는 이 날짜 범위와 MART 데이터 버전을 사용하는 키입니다.

```text
ai:tool:getTopPorts:{startDate}:{endDate}:{rankingType}:{dataVersion}
```

향후 항만별 조회 함수가 추가되면
항만 코드 등 실제 조회 결과에 영향을 주는 조건도 포함합니다.

### Cache Invalidation

다음 정책을 비교 검토합니다.

- TTL 기반 만료
- MART 커밋 이후 관련 캐시 무효화
- 데이터 버전 기반 캐시 키 관리

데이터 최신성과 캐시 적중률 사이의 균형을 고려합니다.
갱신 기준은 전체 배치 상태와 별도로 MART 커밋 여부를 확인합니다. 일부 수집이 실패해 `PARTIAL_SUCCESS`여도 MART가 커밋되면 캐시를 갱신하고, 변환이 롤백되거나 실행되지 않으면 기존 버전을 유지합니다.

### Validation

- Cache Hit Rate
- DB Query Count
- P95 Response Time
- 캐시 사용 전후 조회 결과 일치
- ETL 완료 이후 최신 데이터 반영 여부

---

## 6. AI Request Logging

- Status: Proposed

### Purpose

AI 서비스의 오류 원인, 응답 성능,
API 사용량 및 지원 질의 유형을 분석합니다.

### Proposed Table

```text
ai.ai_request_log
```

| Column | Description |
| --- | --- |
| request_id | 요청 식별자 |
| conversation_id | 대화 식별자 |
| model_name | 사용 모델 |
| tool_name | 실행 함수 |
| tool_arguments | 조회 파라미터 |
| status | 처리 상태 |
| execution_time_ms | 전체 응답시간 |
| api_call_count | LLM API 호출 횟수 |
| input_tokens | 입력 토큰 수 |
| output_tokens | 출력 토큰 수 |
| error_code | 오류 코드 |
| created_at | 요청 발생 시각 |

토큰 사용량은 API에서 제공되는 Usage Metadata를
활용할 수 있는 경우에 기록합니다.

### Status Classification

- SUCCESS
- GENERAL_CHAT
- UNSUPPORTED
- NEED_CLARIFICATION
- NO_DATA
- RATE_LIMITED
- API_UNAVAILABLE
- INTERNAL_ERROR

### Privacy and Security

- API Key 및 인증정보 기록 금지
- 개인정보 및 민감정보 마스킹
- 사용자 원문 저장 최소화
- 오류 메시지 및 파라미터 기록 범위 제한
- 로그 보관 기간 및 삭제 정책 정의

---

## 7. Unsupported Query Analysis

- Status: Proposed

### Purpose

현재 Tool로 지원하지 못하는 도메인 질의를 분석하여
사용자 요구 기반으로 AI 기능을 확장합니다.

### Proposed Table

```text
ai.ai_unsupported_query
```

| Column | Description |
| --- | --- |
| unsupported_query_id | 식별자 |
| request_id | AI 요청 로그 참조 |
| query_text | 정제 및 마스킹된 질의 |
| detected_intent | 추정 질의 의도 |
| unsupported_reason | 미지원 사유 |
| suggested_tool | 추가 검토 대상 Tool |
| review_status | 검토 상태 |
| created_at | 발생 시각 |

### Collection Policy

일반 대화, 잘못된 입력, API 장애와
실제 도메인 미지원 질의를 구분합니다.

수집된 질의는 자동으로 실행 함수에 반영하지 않고,
개발자의 검토를 거쳐 기능 확장 여부를 결정합니다.

---

## 8. AI Observability

- Status: Proposed

### Metrics

| Metric | Purpose |
| --- | --- |
| Request Count | AI 요청량 확인 |
| Success Rate | 정상 처리 비율 |
| Error Rate | 장애 및 오류 비율 |
| P95 Latency | 응답 성능 |
| Token Usage | API 사용량 분석 |
| Tool Execution Count | 조회 함수 사용량 |
| Unsupported Query Rate | 지원 범위 분석 |
| Cache Hit Rate | 캐싱 효과 확인 |

Prometheus와 Grafana를 활용하여
기존 DB 모니터링을 AI 서비스 관측성으로 확장합니다.

사용자 ID나 대화 ID처럼 값의 종류가 지속적으로 증가하는
정보는 Prometheus Label에 직접 포함하지 않습니다.

---

## 9. Streaming Response

- Status: Proposed

### Purpose

AI 응답 생성 과정에서 사용자의 대기 시간을 줄이고
체감 응답성을 개선합니다.

### Design

- Spring Boot SSE 기반 응답 전달 검토
- Gemini Streaming Response 연동
- Tool 실행 단계와 최종 응답 생성 단계 구분
- 연결 종료 및 Timeout 처리
- 부분 응답 이후 오류 발생 시 처리 정책

### Validation

- Time to First Token
- 전체 응답시간
- 스트리밍 중 연결 종료 처리
- 오류 발생 시 응답 상태 일관성

---

## 10. AI Evaluation Strategy

AI 서비스의 개선 효과를 검증하기 위해
대표 질의와 기대 결과를 테스트 데이터로 관리합니다.

| Test Category | Description |
| --- | --- |
| Single Query | 단일 질의의 Tool 및 파라미터 선택 |
| Follow-up Query | 이전 조회 조건 유지 |
| Invalid Parameter | 범위를 벗어난 조건 처리 |
| Unsupported Query | 미지원 질의 구분 |
| No Data | 조회 결과가 없는 경우 |
| API Failure | 외부 LLM API 장애 |
| Prompt Injection | 허용되지 않은 데이터 접근 요청 |

LLM 응답의 문장 일치 여부보다
Tool 선택, 조회 조건, 실제 DB 조회 결과 및
최종 응답의 데이터 일관성을 중심으로 평가합니다.
