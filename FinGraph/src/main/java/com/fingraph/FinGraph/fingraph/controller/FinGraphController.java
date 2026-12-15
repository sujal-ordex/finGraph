package com.fingraph.FinGraph.fingraph.controller;

import com.fingraph.FinGraph.entity.User;
import com.fingraph.FinGraph.fingraph.dto.FinGraphAnalysisDTO;
import com.fingraph.FinGraph.fingraph.service.FinGraphService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/portfolios")
public class FinGraphController {

    @Autowired
    private FinGraphService finGraphService;

    @GetMapping("/{portfolioId}/fingraph")
    public ResponseEntity<FinGraphAnalysisDTO> getFinGraphAnalysis(
            @PathVariable Long portfolioId,
            @RequestParam(defaultValue = "1Y") String period,
            @RequestParam(defaultValue = "0.70") double correlationThreshold,
            @AuthenticationPrincipal User user) {
        
        FinGraphAnalysisDTO analysis = finGraphService.analyzePortfolio(portfolioId, user, period, correlationThreshold);
        return ResponseEntity.ok(analysis);
    }
}
