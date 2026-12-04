package com.portpulse.analytics;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.portpulse.dashboard.PortRankingType;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AnalyticsService {
    private final AnalyticsRepository analyticsRepository;

    private static final int MAX_PERIOD_DAYS=365;
    private static final int DEFAULT_COMPARE_PORTS=5;


    public PeriodAnalyticsResponse getPeriodAnalytics(
        LocalDate startDate,
        LocalDate endDate,
        List<String> portCodes,
        PortRankingType rankingType
    ){
        //1.조회기간 검증
        validatePeriod(startDate, endDate);

        //2.항만코드 정리
        List<String> selectedPorts = normalizePortCodes(portCodes);

        //3.집계 기준 기본값 설정
        PortRankingType targetRankingType = rankingType == null ? PortRankingType.TOTAL : rankingType;

        //4. 기간별 전체 KPI 조회
        PeriodSummaryResponse summary = analyticsRepository.findPeriodSummary(startDate, endDate, selectedPorts);

        //5. 날짜별 입출항 추이 조회
        List<DailyTrendResponse> dailyTrend = analyticsRepository.findDailyTrend(startDate, endDate, selectedPorts);

        // 6. 항만별 기간 집계 및 순위 조회
        List<PortPeriodStatsResponse> portStats = analyticsRepository.findPortPeriodStats(startDate, endDate, portCodes, targetRankingType);

        //7. 항만별 비교 차트 조회 대상 결정
        List<String> comparisonPorts = resolveComparisonPorts(selectedPorts, portStats);

        //8. 항만별 날짜별 추이 조회
        List<PortDailyTrendResponse> portDailyTrend 
            = comparisonPorts.isEmpty() ? List.of() : analyticsRepository.findPortDailyTrend(startDate, endDate, comparisonPorts);

        //9. 이전 동일기간 대비 통계
        PeriodComparisonResponse periodComparison  = getPeriodComparison(startDate, endDate, selectedPorts,  summary);

        //10. 통합응답 반환
        return new PeriodAnalyticsResponse(
                startDate, endDate, portCodes, 
                targetRankingType, summary, dailyTrend, 
                portStats, portDailyTrend, periodComparison);


    }
    
    // 조회 기간 검증
    private void validatePeriod(LocalDate startDate, LocalDate endDate){
        if(startDate == null || endDate == null){
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"조회 시작일과 종료일은 필수 입니다.");

        }

        if(startDate.isAfter(endDate)){
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "조회 시작일은 종료일보다 늦을 수 없습니다.");
        }
        long days = ChronoUnit.DAYS.between(startDate, endDate) + 1;

        if(days > MAX_PERIOD_DAYS){
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "조회 기간은 최대 365일 입니다.");
        }
    }

    // 항만 코드 정리
    private List<String> normalizePortCodes(
        List<String> portCodes
    ){
        if(portCodes == null || portCodes.isEmpty()){
            return List.of();
        }

        return portCodes.stream().filter(Objects::nonNull).map(String::trim).filter(code -> !code.isBlank()).distinct().toList();
    }

    //항만별 비교 차트 조회 대상 결정
    private List<String> resolveComparisonPorts(
        List<String> selectedPorts,
        List<PortPeriodStatsResponse> portStats
    ){
        //사용자가 항만 직접 선택한 경우
        if(!selectedPorts.isEmpty()){
            return selectedPorts;
        }

        //전체 항만 선택시 순위 상위 5개항만 
        return portStats.stream().limit(DEFAULT_COMPARE_PORTS).map(PortPeriodStatsResponse::portCode).toList();
    }

    // 이전 동일 기간 대비 조회
    private PeriodComparisonResponse getPeriodComparison(
        LocalDate startDate,
        LocalDate endDate,
        List<String> portCode,
        PeriodSummaryResponse current
    ){
        long days = ChronoUnit.DAYS.between(startDate, endDate) +1 ;

        LocalDate previousEndDate = startDate.minusDays(1);

        LocalDate previousStartDate = previousEndDate.minusDays(days - 1);

        PeriodSummaryResponse previous = analyticsRepository.findPeriodSummary(previousStartDate, previousEndDate, portCode);

        return new PeriodComparisonResponse(startDate,endDate,
            previousStartDate,previousEndDate,
            current, previous,
            calculateChangePct(current.totalArrivals(),previous.totalArrivals()),
            calculateChangePct(current.totalDepartures(),previous.totalDepartures()),
            calculateChangePct(current.totalMovements(),previous.totalMovements())
        );


    }

    private BigDecimal calculateChangePct(Long current, Long previous){
        if(current == null || previous == null || previous == 0 ){
            return null;
        }

        return BigDecimal.valueOf(current)
                .subtract(BigDecimal.valueOf(previous))
                .multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(previous),2,RoundingMode.HALF_UP);
    }


}
