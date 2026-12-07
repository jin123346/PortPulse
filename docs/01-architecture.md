# System Architecture

## 1. Architecture Overview

![Port Pulse 런타임 아키텍처](images/architecture-runtime.svg)

Port Pulse는 데이터 수집, 저장, 분석, 서비스 제공,
AI 질의 처리 및 운영 모니터링 영역으로 구성됩니다.

각 구성 요소의 책임을 분리하고,
공통 데이터 처리 로직을 재사용하도록 설계했습니다.

## 2. System Components

| Component | Technology | Responsibility |
| --- | --- | --- |
| Frontend | React, Nginx | 데이터 시각화 및 사용자 인터페이스 |
| Backend | Java 21, Spring Boot | REST API, 데이터 조회, AI 질의 처리 |
| Data Pipeline | Python | OpenAPI 수집 및 데이터 가공 |
| Orchestration | Apache Airflow | 주기적 ETL 실행 |
| Database | PostgreSQL 16 | 데이터 저장, 집계 및 분석 |
| AI | Gemini API | 자연어 질의 및 Function Calling |
| Monitoring | PostgreSQL Exporter, Prometheus, Grafana | DB 지표 수집 및 조회, 이메일 발송용 SMTP 설정 |
| Deployment | Docker Compose | 컨테이너 기반 실행 환경 관리 |

## 3. Data Processing Flow

### Automatic Collection

Airflow Scheduler → Worker → Python ETL → PostgreSQL

### Manual Collection

React → Nginx → Spring Boot → ProcessBuilder
→ Python ETL → PostgreSQL

자동·수동 수집은 동일한 ETL 소스코드와 SQL을 공유합니다.

### Data Query

React → Nginx → Spring Boot REST API → PostgreSQL

### AI Query

1. 사용자가 자연어 질의를 입력합니다.
2. Spring Boot가 Gemini API에 질의를 전달합니다.
3. 항만 순위 조회가 필요한 경우 Gemini가 `getTopPorts` 호출과 인자를 반환합니다.
4. Spring Boot가 함수 이름과 인자를 검증하고 DB를 조회합니다.
5. 조회 결과를 Gemini에 전달합니다.
6. Gemini가 자연어 응답을 생성합니다.

Gemini가 데이터베이스에 직접 접근하지 않도록
AI의 질의 해석 역할과 Backend의 데이터 접근 역할을 분리했습니다.
함수 호출이 없는 일반 대화는 첫 Gemini 응답의 텍스트를 사용합니다.

## 4. Database Architecture

| Schema | Responsibility |
| --- | --- |
| audit | 파이프라인 실행 및 API 요청 이력 |
| raw | OpenAPI 원천 데이터 및 변경 이력 |
| master | 항만 코드, 선박 유형 및 기준정보 |
| fact | 정제된 입출항 및 관제 이벤트 데이터 |
| mart | 항만별 일일 KPI 및 분석 데이터 |

원천 데이터 보존과 가공 데이터의 재생성 가능성을 고려하여
데이터 처리 계층을 분리했습니다.

## 5. Docker Deployment

Windows Docker Desktop 기준 구성입니다. Airflow와 DB 모니터링은 앱과 별도의 Compose 프로젝트로 배포됩니다.

```mermaid
flowchart LR
    subgraph App["port_pulse"]
        Nginx["Nginx · React"] -->|"backend:8080"| API["Spring Boot"]
        API -->|"postgres:5432"| DB["PostgreSQL 16"]
    end
    subgraph Monitoring["portpulse-db-monitoring"]
        Grafana --> Prometheus
        Prometheus --> Exporter["PostgreSQL Exporter"]
    end
    subgraph Airflow["Airflow Compose"]
        Scheduler["Airflow Scheduler"] --> Worker["Celery Worker"]
    end
    Exporter -->|"공유 네트워크 port_pulse_default"| DB
    Worker -->|"호스트 포트 host.docker.internal:5433"| DB
```

### Compose Projects

| Project | Components |
| --- | --- |
| port_pulse | Nginx, Spring Boot, PostgreSQL |
| portpulse-db-monitoring | postgres_exporter, Prometheus, Grafana |
| airflow | Airflow, CeleryExecutor, Redis, Metadata DB |

### Network

| Communication | Connection |
| --- | --- |
| Nginx → Backend | backend:8080 |
| Backend → PostgreSQL | postgres:5432 |
| Exporter → PostgreSQL | 외부 공유 네트워크 `port_pulse_default`의 `portpulse-postgres:5432` |
| Airflow Worker → PostgreSQL | [Airflow 환경 설정 예시](../airflow/README.md)의 `host.docker.internal:5433` |

Grafana의 장애 알림 규칙과 이메일 수신 검증 범위는 [운영 문서](05-reliability-and-operations.md#alert-verification)에 기록합니다.

### Build Strategy

Backend와 Frontend에 Multi-stage Build를 적용했습니다.
Backend의 Python 런타임과 bind mount는 현재 작업 트리의 [Dockerfile](../backend/Dockerfile)과 [Compose 구성](../compose.yaml)을 기준으로 설명합니다.

| Component | Build Stage | Runtime Stage |
| --- | --- | --- |
| Backend | JDK 21, Gradle | JRE 21, Python 3, venv, JAR |
| Frontend | Node.js, Vite | Nginx, React Static Files |

### Configuration and Persistence

- 환경변수를 통한 이미지와 환경별 설정 분리
- .dockerignore를 통한 빌드 대상 관리
- Bind Mount를 통한 Python ETL 및 SQL 공유
- Named Volume을 통한 PostgreSQL 데이터 영속성 확보

## 6. Architecture Constraints

- Backend의 수동 ETL 실행에 Python 런타임이 필요합니다.
- Airflow는 호스트 공개 포트를 경유하여 PostgreSQL에 접근합니다.
- AI 대화 세션은 Backend 인스턴스의 메모리에 저장됩니다.
- 단일 Docker Host 기반으로 구성되어 있습니다.

개선 설계는 [Architecture Evolution](03-architecture-evolution.md)에서
별도로 관리합니다.

## 구현 근거

- 배포 및 네트워크 구성은 [앱 Compose](../compose.yaml), [Airflow Compose](../airflow/docker-compose.yaml), [DB 모니터링 Compose](../db-monitoring/compose.yaml)에 정의합니다.
- [Airflow DAG](../airflow/dags/port_pulse_daily.py)는 한국 시간 기준 하루 네 번 실행합니다. [수동 실행 API](../backend/src/main/java/com/portpulse/pipeline/PipelineController.java)는 `POST /api/pipeline/runs`입니다.
- [ETL 진입점](../pipeline/main.py)과 [DB DDL](../database/ddl)은 데이터 흐름과 스키마의 구현 근거입니다.
