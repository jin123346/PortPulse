# Architecture Evolution

## Overview

현재 구현된 시스템의 구조적 제약사항을 분석하고,
서비스 안정성, 유지보수성 및 확장성을 높이기 위한
후속 아키텍처를 설계합니다.

본 문서의 TO-BE 구조는 향후 개선 설계이며,
현재 구현 완료된 기능과 구분합니다.

---

## 1. ETL Execution Unification

- Status: Proposed

### AS-IS

현재 자동 수집과 수동 수집은
동일한 Python ETL 소스코드를 사용하지만,
실행 주체와 런타임은 분리되어 있습니다.

두 경로 모두 수집을 시작하기 전에 같은 PostgreSQL 세션 잠금을 획득합니다.

```mermaid
flowchart TD
    A[Spring Boot] -->|ProcessBuilder| B[Backend Python Runtime]
    C[Airflow Scheduler] --> D[Airflow Worker]
    D --> E[Airflow Python Runtime]
    B --> F[PostgreSQL]
    E --> F
```

### Constraints

- Backend 이미지에 Python 런타임 포함
- Python 실행 환경 중복 관리
- 자동·수동 실행 주체 분리
- Airflow DAG Run ID와 파이프라인 실행 이력 연계 필요

### TO-BE

Spring Boot는 Airflow REST API를 통해
수동 파이프라인 실행을 요청합니다.

실제 ETL 실행은 Airflow Worker에서 수행합니다.

```mermaid
flowchart TD
    A[Spring Boot] -->|REST API| B[Airflow API Server]
    B --> C[DAG Run]
    D[Scheduled Trigger] --> C
    C --> E[Airflow Scheduler]
    E --> F[Airflow Worker]
    F --> G[Python ETL]
    G --> H[PostgreSQL]
```

### Design Considerations

- Airflow API 인증 및 접근 제어
- 수동 실행 파라미터 검증
- DAG Run ID와 audit.pipeline_run 연결
- 실행 상태 및 실패 원인 조회
- 동시 실행 제한
- 중복 실행 요청 방지
- Backend에서 사용 중인 모니터링 SQL 분리

### Expected Benefits

- Backend와 ETL 실행 환경 분리
- Backend 이미지 경량화
- 파이프라인 실행 이력 통합
- Airflow에서 자동·수동 실행의 재시도와 상태 관리 일원화

### Validation

- 자동·수동 실행 결과의 정합성
- 중복 실행 요청에 대한 제어
- DAG 상태와 파이프라인 실행 이력 일치
- Backend 이미지 크기 비교
- ETL 실패 및 재실행 시나리오 검증

---

## 2. Docker Network Improvement

- Status: Proposed

### AS-IS

Airflow Worker는 별도의 Docker Network에서
호스트 공개 포트를 경유하여 PostgreSQL에 접근합니다.

```mermaid
flowchart LR
    A[Airflow Worker] --> B["host.docker.internal:5433"]
    B --> C["PostgreSQL:5432"]
```

### Constraints

- 호스트 공개 포트에 대한 의존성
- Docker 실행 환경별 네트워크 설정 차이
- 불필요한 DB 포트 노출 가능성

### TO-BE

Airflow Worker와 PostgreSQL을
명시적으로 관리되는 공유 Docker Network에 연결합니다.

```mermaid
flowchart LR
    A[Airflow Worker] -->|Shared Docker Network| B["PostgreSQL:5432"]
    C[Spring Boot] --> B
```

### Design Considerations

- 필요한 컨테이너만 공유 네트워크에 연결
- 서비스명 기반 DB 접근
- 외부 DB 접근 요구사항 확인
- 불필요한 공개 포트 제거
- Compose 프로젝트별 재시작 및 재생성 검증

### Validation

- Airflow Worker의 DB 연결 확인
- 컨테이너 재생성 이후 서비스명 기반 연결 확인
- 기존 ETL 처리 결과와의 정합성 확인
- 외부 공개 포트 및 접근 범위 확인

---

## 3. Backend Runtime Separation

- Status: Proposed
- Dependency: ETL Execution Unification

### AS-IS

Backend 실행 이미지에는 다음 구성 요소가 포함됩니다.

- JRE 21
- Spring Boot JAR
- Python 3
- Python Virtual Environment
- Python Dependencies

### TO-BE

Airflow 기반 ETL 실행 일원화 이후
Backend 이미지에서 ETL 실행에 필요한 Python 런타임을 제거합니다.

Backend에서 사용하는 조회용 SQL은
애플리케이션 리소스로 분리하는 방안을 검토합니다.

### Expected Benefits

- 실행 이미지 크기 감소
- 런타임 의존성 감소
- 애플리케이션과 ETL 배포 책임 분리
- 보안 패치 및 라이브러리 관리 범위 감소

### Validation

- Docker 이미지 크기 비교
- 컨테이너 기동 시간 비교
- 기존 REST API 정상 동작 확인
- 수동 ETL 실행 및 상태 조회 검증

---

## 4. Horizontal Scalability

- Status: Proposed

### Current Constraints

현재 Backend는 단일 인스턴스로 실행되며,
AI 대화 세션은 JVM 메모리에 저장됩니다.

다중 인스턴스로 확장할 경우
요청을 처리하는 인스턴스에 따라 대화 상태가 달라질 수 있습니다.

### Proposed Architecture

```mermaid
flowchart TD
    A[Client] --> B[Reverse Proxy]
    B --> C[Backend Instance A]
    B --> D[Backend Instance B]
    C --> E[Redis Session Store]
    D --> E
    C --> F[PostgreSQL]
    D --> F
```

### Design Considerations

- Redis 기반 대화 세션 공유
- 세션 TTL 및 저장 용량 제한
- 동시 요청에 대한 상태 갱신 정책
- DB Connection Pool 총량 관리
- 인스턴스별 상태 모니터링

다중 인스턴스 배포는 실제 서비스 부하와
운영 요구사항을 확인한 이후 적용합니다.
