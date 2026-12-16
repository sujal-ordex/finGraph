package com.fingraph.FinGraph.fingraph.controller;

import com.fingraph.FinGraph.fingraph.dto.MarketGraphAnalysisDTO;
import com.fingraph.FinGraph.fingraph.dto.RollingMstResponseDTO;
import com.fingraph.FinGraph.fingraph.dto.ShortestPathResponseDTO;
import com.fingraph.FinGraph.fingraph.service.MarketGraphService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/market-graph")
public class MarketGraphController {

    private final MarketGraphService marketGraphService;

    public MarketGraphController(MarketGraphService marketGraphService) {
        this.marketGraphService = marketGraphService;
    }

    @GetMapping
    public ResponseEntity<MarketGraphAnalysisDTO> getMarketGraph(
            @RequestParam(defaultValue = "1Y") String period,
            @RequestParam(defaultValue = "0.45") double threshold,
            @RequestParam(defaultValue = "6") int k) {
        return ResponseEntity.ok(marketGraphService.analyzeMarket(period, threshold, k));
    }

    @GetMapping("/shortest-path")
    public ResponseEntity<ShortestPathResponseDTO> getShortestPath(
            @RequestParam String from,
            @RequestParam String to,
            @RequestParam(defaultValue = "1Y") String period,
            @RequestParam(defaultValue = "0.35") double minCorr) {
        return ResponseEntity.ok(marketGraphService.findShortestPath(from, to, period, minCorr));
    }

    @GetMapping("/rolling")
    public ResponseEntity<RollingMstResponseDTO> getRollingMst(
            @RequestParam(defaultValue = "60") int windowDays,
            @RequestParam(defaultValue = "15") int stepDays) {
        return ResponseEntity.ok(marketGraphService.analyzeRollingMst(windowDays, stepDays));
    }
}
