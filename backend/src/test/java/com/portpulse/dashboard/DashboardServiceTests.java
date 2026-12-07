package com.portpulse.dashboard;

import com.portpulse.shipcall.ShipCallRepository;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class DashboardServiceTests {
    private final DashboardRepository dashboardRepository = mock(DashboardRepository.class);
    private final ShipCallRepository shipCallRepository = mock(ShipCallRepository.class);
    private final DashboardService service = new DashboardService(dashboardRepository, shipCallRepository);

    @Test
    void portDetailUsesLatestCompleteDateForKpiAndShipCallsWhenDateIsOmitted() {
        String portCode = "020";
        LocalDate completeDate = LocalDate.of(2026, 10, 7);
        DailyKpiResponse kpi = mock(DailyKpiResponse.class);
        when(dashboardRepository.findLatestCompleteDate()).thenReturn(Optional.of(completeDate));
        when(dashboardRepository.findDailyKpiByPortAndDate(portCode, completeDate)).thenReturn(Optional.of(kpi));
        when(shipCallRepository.findArrivals(portCode, completeDate)).thenReturn(List.of());
        when(shipCallRepository.findDepartures(portCode, completeDate)).thenReturn(List.of());

        assertSame(kpi, service.getPortDailyDetail(portCode, null).kpi());
        verify(shipCallRepository).findArrivals(portCode, completeDate);
        verify(shipCallRepository).findDepartures(portCode, completeDate);
    }

    @Test
    void omittedDateFailsWhenThereIsNoCompleteKpi() {
        when(dashboardRepository.findLatestCompleteDate()).thenReturn(Optional.empty());

        assertThrows(IllegalStateException.class, () -> service.getDailyKpi(null));
    }
}
