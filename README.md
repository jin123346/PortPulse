# Port Pulse

해양수산부 OpenAPI의 선박 입출항·관제 데이터를 수집하고, 항만 운영 지표를 웹 대시보드와 자연어 질의로 제공하는 서비스입니다.

- 항만별 일일 KPI, 시간대별 점유, 기간 비교, 이상징후를 조회할 수 있습니다.
- Airflow 자동 수집과 Spring Boot 수동 실행은 같은 Python ETL을 사용하며, 실행 및 API 요청 이력을 기록합니다.
- Gemini의 함수 호출을 Spring Boot 조회 로직에 연결해 항만 순위를 조회합니다.

## 실행

로컬 개발은 Java 21과 PostgreSQL 16을 준비한 뒤 저장소 루트에서 백엔드를 실행합니다. 백엔드 설정의 기본 DB 주소는 `localhost:5433/portpulse`이며, 실행 환경에 `DB_USER`, `DB_PASSWORD`, `GEMINI_API_KEY`를 설정합니다.

```powershell
.\gradlew.bat :backend:bootRun
```

React 프론트엔드의 실행 방법, API 연결과 배포 절차는 [프론트엔드 README](frontend/README.md)를 참고하세요.
자동 수집 환경은 [Airflow README](airflow/README.md), 컨테이너 배포 구성은 [시스템 아키텍처](docs/01-architecture.md#5-docker-deployment)에서 확인할 수 있습니다.

## Engineering Documentation

[기술 문서 목차](docs/README.md)

Port Pulse는 기능 구현뿐 아니라 데이터 신뢰성, 서비스 안정성,
운영 환경 및 향후 확장성을 고려하여 설계한 프로젝트입니다.

현재 구현된 시스템의 기술적 의사결정과 구조적 제약사항,
후속 아키텍처 및 검증 전략을 별도의 기술 문서로 관리합니다.

| 문서 | 설명 |
| --- | --- |
| [System Architecture](docs/01-architecture.md) | 시스템 구성 및 서비스 간 통신 구조 |
| [Architecture Decisions](docs/02-architecture-decisions.md) | 기술 선택 이유, 대안 비교 및 Trade-off |
| [Architecture Evolution](docs/03-architecture-evolution.md) | 현재 구조의 제약사항 및 개선 설계 |
| [AI Agent Design](docs/04-ai-agent-design.md) | AI 정확성, 컨텍스트 관리 및 확장 설계 |
| [Reliability & Operations](docs/05-reliability-and-operations.md) | 장애 대응, 데이터 품질 및 운영 전략 |
| [Engineering Roadmap](docs/06-engineering-roadmap.md) | 개선 우선순위 및 검증 기준 |

> 기술 문서에서는 현재 구현된 기능과 향후 개선 설계를 구분하여 관리합니다.
