# Architecture Decision Records

## Overview

Port Pulse의 주요 기술적 의사결정을 기록합니다.

구현 상태는 저장소의 코드를 기준으로 표시합니다. 대안과 선택 이유는 현재 구조를 기준으로 정리한 설계 기록이며, 당시 결정 배경은 작성자가 검토할 항목입니다.

기술 선택은 현재 서비스의 요구사항, 데이터 특성,
구현 복잡도, 운영 환경 및 향후 확장 가능성을 기준으로 검토합니다.

---

## ADR-001. SQL 중심 데이터 접근 방식

- Status: Implemented
- Decision: Spring JdbcClient

### Context

Port Pulse는 일반적인 엔티티 CRUD보다
항만별 집계, 기간별 비교, 순위 조회 및 통계 분석의 비중이 높습니다.

Window Function, CTE, 조건부 집계 등
데이터베이스의 SQL 기능을 적극적으로 활용합니다.

### Alternatives

| Alternative | Advantages | Limitations |
| --- | --- | --- |
| JPA | 객체 중심 개발, CRUD 편의성 | 복잡한 집계 SQL 처리 시 추가 설계 필요 |
| MyBatis | SQL 직접 관리, Mapper 기반 구조 | 별도의 매핑 및 설정 관리 |
| JdbcClient | SQL 직접 제어, 간결한 JDBC 접근 | 객체 관계 및 변경 감지 기능 제한 |

### Decision

SQL 중심의 데이터 조회 및 분석에 적합한 JdbcClient를 사용합니다.

### Trade-off

SQL을 직접 관리할 수 있지만,
조회 결과 매핑과 SQL 유지보수에 대한 책임이 증가합니다.

### Reconsideration

도메인 엔티티 중심의 복잡한 트랜잭션이나
CRUD 기능이 증가할 경우 ORM 도입을 재검토합니다.

---

## ADR-002. 계층형 데이터베이스 구조

- Status: Implemented
- Decision: Audit / RAW / MASTER / FACT / MART

### Context

OpenAPI에서 제공하는 원천 데이터에는 중복 신고,
관제 정보 불일치 및 변경 데이터가 존재할 수 있습니다.

원천 데이터 수집과 서비스 조회를 하나의 테이블에서 처리할 경우
데이터 가공 과정의 추적과 재처리가 어려워질 수 있습니다.

### Decision

데이터의 처리 단계와 책임에 따라 스키마를 분리합니다.

- Audit: 실행 및 요청 이력
- RAW: 원천 데이터 보존
- MASTER: 기준정보 관리
- FACT: 정제 및 통합 데이터
- MART: 서비스 조회 및 분석용 집계 데이터

### Trade-off

데이터 추적성과 재처리 가능성을 확보할 수 있지만,
계층별 데이터 정합성 검증과 저장 공간 관리가 필요합니다.

### Validation

- RAW와 FACT 관제 이벤트 건수 비교
- FACT와 MART 입항 집계 건수 비교
- 중복 데이터 제외 기준 검증
- FACT 입항 기록 기준 MART 집계 누락일 확인

건수 일치 여부는 정합성 검증 지표 중 하나이며,
전체 레코드의 동일성을 보장하지는 않습니다.

---

## ADR-003. AI 데이터 조회 방식

- Status: Implemented
- Decision: Gemini Function Calling

### Context

사용자의 자연어 질의를 기반으로
PostgreSQL에 저장된 항만 데이터를 조회해야 합니다.

조회 결과의 정확성과 데이터 접근 범위 제어가 중요합니다.

### Alternatives

| Alternative | Characteristics |
| --- | --- |
| Function Calling | 사전에 정의된 조회 함수 실행 |
| Text-to-SQL | 자연어 기반 동적 SQL 생성 |
| RAG | 관련 문서 및 지식 검색 후 응답 생성 |

### Decision

Gemini Function Calling을 활용하여
허용된 Backend 조회 함수를 실행하도록 구성합니다.

LLM은 조회 의도와 파라미터를 결정하며,
실제 데이터베이스 조회는 Spring Boot에서 수행합니다.

### Trade-off

- 데이터 접근 범위를 제한할 수 있습니다.
- 기존 Backend 조회 로직을 재사용할 수 있습니다.
- 지원 가능한 질의 범위가 등록된 함수에 의존합니다.
- 새로운 질의 유형을 지원하려면 Tool 확장이 필요합니다.

### Reconsideration

정형화된 조회 함수만으로 지원하기 어려운 질의가 증가할 경우
제한된 Text-to-SQL 도입을 검토합니다.

사용자 매뉴얼, 항만 용어 및 서비스 이용 방법과 같은
문서 기반 질의는 RAG 적용을 검토할 수 있습니다.

---

## ADR-004. AI 대화 세션 저장 방식

- Status: Implemented
- Decision: In-memory Conversation Management

### Context

연속 질의에서 이전 대화의 조회 기간과 유형을
유지할 수 있는 대화 컨텍스트가 필요합니다.

현재 서비스는 단일 Backend 인스턴스 기반으로 구성됩니다.

### Decision

UUID 기반 대화 식별자와 JVM 메모리를 활용하여
대화 세션을 관리합니다.

- 대화 식별자 기반 컨텍스트 관리
- 최근 대화 이력 유지
- 비활성 세션 만료 처리
- 최대 대화 이력 제한

### Trade-off

별도의 세션 저장 인프라 없이 구현할 수 있지만,
서버 재시작 시 대화 이력이 소실됩니다.

다중 Backend 인스턴스 환경에서는
인스턴스 간 세션 공유가 필요합니다.

### Reconsideration

다중 인스턴스 배포 또는 재시작 이후 세션 유지가
요구될 경우 Redis 기반 세션 저장소로 전환합니다.

---

## ADR-005. ETL 실행 방식

- Status: Implemented
- Decision: Airflow + ProcessBuilder

### Context

주기적인 자동 수집과 사용자 요청 기반 수동 수집을
모두 지원해야 합니다.

두 실행 방식에서 데이터 처리 규칙이 달라지지 않도록
동일한 Python ETL 소스코드를 재사용해야 합니다.

### Decision

- 자동 수집: Airflow
- 수동 수집: Spring Boot ProcessBuilder
- 공통 로직: Python ETL 및 SQL 공유

### Trade-off

기존 Python 파이프라인을 재사용할 수 있지만,
Backend 실행 환경에도 Python 런타임이 필요합니다.

자동·수동 실행은 같은 PostgreSQL 세션 잠금을 사용해 중복 수집을 제어합니다.
Airflow DAG Run ID와 파이프라인 실행 이력의 연계는 후속 과제입니다.

### Reconsideration

Airflow REST API 기반으로 수동 실행을 전환하여
ETL 실행 주체를 일원화합니다.

---

## ADR-006. 컨테이너 배포 전략

- Status: Implemented
- Decision: Docker Compose

### Context

애플리케이션, 데이터베이스, 데이터 파이프라인,
모니터링 구성 요소를 독립적으로 관리할 필요가 있습니다.

현재 프로젝트는 단일 호스트 환경에서 운영됩니다.

### Alternatives

| Alternative | Characteristics |
| --- | --- |
| Native Deployment | 호스트에 런타임 직접 설치 |
| Docker Compose | 단일 호스트의 컨테이너 구성 관리 |
| Kubernetes | 다중 노드 기반 오케스트레이션 |

### Decision

현재 서비스 규모와 운영 환경에 맞춰
Docker Compose를 적용합니다.

애플리케이션, Airflow, 모니터링을
별도의 Compose 프로젝트로 분리합니다.

### Trade-off

실행 환경 재현과 구성 요소별 관리가 용이하지만,
단일 호스트 장애 및 다중 노드 확장에는 제약이 있습니다.

### Reconsideration

다중 호스트 배포, 자동 확장 및 고가용성이
실제 요구사항으로 발생할 경우
별도의 오케스트레이션 환경을 검토합니다.

---

## ADR-007. 이상징후 탐지 방식

- Status: Implemented
- Decision: PostgreSQL Window Function + Z-score

### Context

항만별 입출항 규모가 다르므로
고정된 절대 기준으로 이상징후를 판단하기 어렵습니다.

항만별 과거 데이터를 기준으로
평상시 패턴에서 벗어난 변화를 탐지해야 합니다.

### Decision

직전 28일 데이터를 기반으로
평균과 표준편차를 계산하고 Z-score를 활용합니다.

통계 연산은 PostgreSQL 내부에서 수행합니다.

미수집일과 실제 입출항 0건을 구분하여
데이터 누락이 통계 결과에 미치는 영향을 고려합니다.

### Trade-off

별도의 머신러닝 모델 학습 없이
설명 가능한 이상징후 탐지 기준을 구성할 수 있습니다.

다만 계절성, 장기 추세, 공휴일 효과 및
비정규 분포에 대한 추가적인 고려가 필요합니다.

### Reconsideration

장기간의 데이터가 확보되면
요일별 기준선, 계절성 분석 및
다른 이상치 탐지 방식과의 비교를 검토합니다.
