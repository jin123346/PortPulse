# Reliability and Operations

## 1. Overview

서비스의 정상 동작뿐 아니라 데이터 수집 실패,
데이터베이스 장애, 외부 API 오류 및 컨테이너 재생성 등
운영 환경에서 발생할 수 있는 상황을 고려합니다.

## 2. Data Quality Management

### Quality Dimensions

| Dimension | Validation |
| --- | --- |
| Completeness | 수집 및 집계 누락 여부 |
| Consistency | 계층 간 데이터 일관성 |
| Uniqueness | 중복 데이터 식별 |
| Accuracy | 관제 및 입출항 매칭 결과 |
| Timeliness | 데이터 최신성 |
| Traceability | API 요청 및 파이프라인 실행 이력 |

### Monitoring Indicators

- 입출항 신고 적재 건수
- 중복 데이터 건수
- 관제 대상 데이터 매칭률
- 관제 대상 미매칭 건수
- RAW / FACT 관제 이벤트 건수
- FACT / MART 입항 집계 건수
- FACT 입항 기록 기준 MART 집계 누락일

### Data Coverage

미수집일과 실제 입출항 0건을 구분합니다.

데이터 제공률과 조회 가능 기간을 함께 고려하여
기간별 통계 비교 결과가 왜곡되지 않도록 설계합니다.

---

## 3. Failure Scenario Analysis

| Scenario | Response Strategy | Status |
| --- | --- | --- |
| OpenAPI 요청 실패 | API 요청 이력 기록 | Implemented |
| ETL 실행 실패 | 실행 이력 및 상태 관리 | Implemented |
| 중복 신고 데이터 | 중복 식별 및 집계 제외 | Implemented |
| 데이터 미수집 | NULL과 실제 0건 구분 | Implemented |
| PostgreSQL 연결 장애 | DB 지표 수집 및 Grafana SMTP 구성 | Implemented |
| Gemini API 장애 | 오류 응답 처리 | Implemented |
| Gemini API 과부하 | 제한된 재시도 및 Backoff 정책 | Proposed |
| Backend 재시작 | Redis 기반 세션 유지 | Proposed |
| 자동·수동 ETL 동시 실행 | 공유 PostgreSQL 세션 잠금으로 두 번째 실행 차단 | Implemented |
| Docker Host 장애 | 신규 환경 복원 검증 | Planned |

---

## 4. Database Monitoring

- Status: Implemented

### Architecture

```mermaid
flowchart LR
    A[PostgreSQL] -->|DB Metrics| B[postgres_exporter]
    C[Prometheus] -->|Scrape| B
    D[Grafana] -->|Query| C
    D -->|Alert Notification| E[Email]
```

### Monitoring Metrics

- PostgreSQL Connection Status
- Database Connections
- Connection Usage
- Deadlocks
- Database Availability

### Alert Verification

[모니터링 Compose](../db-monitoring/compose.yaml)에 DB 지표 수집 구성과 Grafana SMTP 설정이 있습니다. 장애 알림 규칙과 실제 이메일 수신은 배포 환경에서 별도로 확인할 항목입니다.

---

## 5. Backup Strategy

### Current Backup

- 저장소에 있는 PostgreSQL 16 덤프는 `backup/portpulse_pg16.dump`입니다.
- 애플리케이션, Airflow, 모니터링 이미지 TAR는 운영 백업 대상입니다. 보관 위치와 복원 절차는 환경별로 기록합니다.

Docker 이미지 백업과 데이터베이스 백업은
서로 다른 복구 목적을 갖습니다.

이미지 TAR에는 Named Volume의 데이터가 포함되지 않으므로
데이터베이스는 별도로 백업합니다.

### Recovery Plan

- Status: Planned

1. 신규 Docker 실행 환경 준비
2. Docker 이미지 로드
3. Compose 및 환경설정 복원
4. PostgreSQL 데이터 복원
5. 애플리케이션 실행
6. Airflow 실행 환경 구성
7. 모니터링 설정 복원
8. 서비스 기능 및 데이터 정합성 검증

Airflow 실행 이력과 Grafana 설정 및 이력 등
운영 상태를 완전히 복원하기 위해 필요한
추가 백업 대상도 확인합니다.

### Validation

- Restore Success
- Data Consistency
- Application Availability
- Pipeline Execution
- Monitoring and Alerting
- Recovery Time

전체 서비스 복원은 아직 검증하지 않았으며,
백업 확보와 실제 복구 가능성 검증을 구분하여 관리합니다.

---

## 6. PostgreSQL Upgrade Strategy

- Status: Proposed

### Target

PostgreSQL 16 → PostgreSQL 18

### Alternatives

| Method | Characteristics |
| --- | --- |
| pg_dump / pg_restore | 논리적 백업 및 복원 |
| pg_upgrade | 기존 데이터 클러스터의 메이저 버전 전환 |
| Logical Replication | 병행 운영 기반 데이터 전환 |

### Design Considerations

- 기존 데이터 볼륨 보존
- 업그레이드 전 백업 확보
- 복제된 데이터 환경에서 사전 검증
- 확장 모듈 및 버전 호환성 확인
- SQL 실행계획 및 성능 변화 확인
- 실패 시 기존 버전으로 복귀 가능한 구조

### Validation

- 테이블 및 레코드 건수 비교
- 주요 데이터 정합성 검증
- 주요 SQL 실행계획 비교
- REST API 동작 확인
- ETL 파이프라인 실행 검증
- 모니터링 연결 및 알림 검증

---

## 7. Security Considerations

### Current Design

- LLM과 DB 접근 역할 분리
- Backend 조회 파라미터 검증
- 환경변수 기반 인증정보 관리
- 이미지 빌드 대상 관리
- Docker Network 기반 내부 통신

### Further Improvements

- 외부 공개 포트 최소화
- DB 계정 권한 세분화
- API 요청 제한 및 Rate Limiting
- Airflow REST API 인증 및 접근 제어
- HTTPS 기반 외부 서비스 접근
- 민감정보 및 로그 마스킹
- 컨테이너 이미지 취약점 점검
- 의존성 보안 업데이트 관리

보안 개선은 실제 배포 환경과
서비스 접근 요구사항을 기준으로 적용합니다.
