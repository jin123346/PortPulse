# 기간별 통계 API

`GET /api/analytics/period`는 시작일과 종료일을 포함해 최대 365일 동안의 수집 완료 데이터를 조회합니다.

```http
GET /api/analytics/period?startDate=2026-11-26&endDate=2026-12-02&portCodes=020&portCodes=030&rankingType=ARRIVAL
```

- `startDate`, `endDate`는 필수이며 형식은 `YYYY-MM-DD`입니다.
- `portCodes`는 항만 코드마다 반복하고, 전체 항만 조회에서는 생략합니다. 선택 목록은 기존 `GET /api/kpi/daily`를 사용합니다.
- `rankingType`은 입항 `ARRIVAL`, 출항 `DEPARTURES`, 전체 입출항 `TOTAL`입니다. 기본값은 `TOTAL`입니다.

| 응답 필드 | 화면 |
| --- | --- |
| `summary` | 합계, 일평균, 실제 제공 기간과 관측일 수 |
| `dailyTrend` | 전체 또는 선택한 항만의 날짜별 입출항 |
| `portStats` | 항만별 집계 및 순위 |
| `portDailyTrend` | 선택한 항만 또는 전체 조회 시 순위 상위 5개 항만의 날짜별 추이 |
| `periodComparison` | 이전 동일 일수 구간과 증감률 |

전체 입출항은 입항과 출항 건수의 합입니다. 일평균과 증감률은 서버 계산값을 사용하며, 0건과 데이터 없음(`null`)을 구분합니다.
