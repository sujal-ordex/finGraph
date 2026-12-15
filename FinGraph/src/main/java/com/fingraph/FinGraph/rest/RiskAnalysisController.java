package com.fingraph.FinGraph.rest;

import com.fingraph.FinGraph.dto.RiskAnalysisResponse;
import com.fingraph.FinGraph.entity.User;
import com.fingraph.FinGraph.service.RiskAnalysisService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/portfolios")
public class RiskAnalysisController {

    private final RiskAnalysisService riskAnalysisService;

    @Autowired
    public RiskAnalysisController(RiskAnalysisService riskAnalysisService) {
        this.riskAnalysisService = riskAnalysisService;
    }

    @GetMapping("/{portfolioId}/risk-analysis")
    public ResponseEntity<RiskAnalysisResponse> getRiskAnalysis(
            @PathVariable Long portfolioId,
            @RequestParam(defaultValue = "1Y") String period) {
        
        User user = getAuthenticatedUser();
        RiskAnalysisResponse response = riskAnalysisService.analyzePortfolio(portfolioId, user, period);
        return ResponseEntity.ok(response);
    }

    private User getAuthenticatedUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new AccessDeniedException("User is not authenticated");
        }
        
        Object principal = authentication.getPrincipal();
        if (principal instanceof User) {
            return (User) principal;
        }
        
        throw new AccessDeniedException("Invalid user principal");
    }
}
