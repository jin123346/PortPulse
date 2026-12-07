package com.portpulse.pipeline;

import com.portpulse.common.ErrorResponse;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;

@Slf4j
@RestController
@RequestMapping("/api/pipeline")
@RequiredArgsConstructor
public class PipelineController {
    private final PipelineLauncher pipelineLauncher;
    private final PipelineRunRepository pipelineRunRepository;

    @PostMapping("/runs")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public Map<String,String> run (@RequestBody PipelineRunRequest request){
        pipelineLauncher.launch(request);
        return Map.of("Message","파이프라인 실행을 시작했습니다. 상태는 GET /api/pipeline/runs 에서 확인하세요");

    }

    @ExceptionHandler(PipelineLaunchException.class)
    public ResponseEntity<ErrorResponse> handlePipelineLaunch(PipelineLaunchException e, HttpServletRequest request) {
        log.error("파이프라인 실행 실패", e);
        HttpStatus status = HttpStatus.INTERNAL_SERVER_ERROR;
        return ResponseEntity.status(status)
                .body(ErrorResponse.of(status,
                        "파이프라인을 실행할 수 없습니다. 서버의 Python 설정을 확인하세요.",
                        request.getRequestURI()));
    }

//    @GetMapping("/runs")
//    public List<PipelineRunResponse> recentRuns(@RequestParam(name="limit",defaultValue = "10") int limit){
//        return pipelineRunRepository.findRecent(limit);
//    }

    @GetMapping("/runs")
    public List<PipelineRunResponse> recentRuns(@RequestParam(name="startDate", required = false) LocalDate startDate,
                                                @RequestParam(name="endDate", required = false) LocalDate endDate,
                                                @RequestParam(name="limit",defaultValue = "10") int limit
                                                ){
        if (startDate != null){
            return pipelineRunRepository.findByTargetDate(startDate,endDate,limit);
        }
        return pipelineRunRepository.findRecent(limit);
    }


}
