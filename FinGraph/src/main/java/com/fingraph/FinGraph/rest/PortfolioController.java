package com.fingraph.FinGraph.rest;

import com.fingraph.FinGraph.dto.CreatePortfolioRequest;
import com.fingraph.FinGraph.dto.PortfolioHoldingResponse;
import com.fingraph.FinGraph.dto.PortfolioResponse;
import com.fingraph.FinGraph.dto.PortfolioTransactionResponse;
import com.fingraph.FinGraph.dto.TradeRequest;
import com.fingraph.FinGraph.entity.User;
import com.fingraph.FinGraph.service.PortfolioService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/portfolios")
public class PortfolioController {

    @Autowired
    private PortfolioService portfolioService;

    @PostMapping
    public ResponseEntity<PortfolioResponse> createPortfolio(@Valid @RequestBody CreatePortfolioRequest request) {
        User user = getAuthenticatedUser();
        PortfolioResponse response = portfolioService.createPortfolio(user, request);
        return ResponseEntity.ok(response);
    }

    @GetMapping
    public ResponseEntity<List<PortfolioResponse>> getPortfolios() {
        User user = getAuthenticatedUser();
        List<PortfolioResponse> response = portfolioService.getPortfolios(user);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{portfolioId}")
    public ResponseEntity<PortfolioResponse> getPortfolio(@PathVariable Long portfolioId) {
        User user = getAuthenticatedUser();
        PortfolioResponse response = portfolioService.getPortfolio(portfolioId, user);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{portfolioId}/buy")
    public ResponseEntity<Void> buyStock(@PathVariable Long portfolioId, @Valid @RequestBody TradeRequest request) {
        User user = getAuthenticatedUser();
        portfolioService.buyStock(portfolioId, user, request);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/{portfolioId}/sell")
    public ResponseEntity<Void> sellStock(@PathVariable Long portfolioId, @Valid @RequestBody TradeRequest request) {
        User user = getAuthenticatedUser();
        portfolioService.sellStock(portfolioId, user, request);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/{portfolioId}/holdings")
    public ResponseEntity<List<PortfolioHoldingResponse>> getHoldings(@PathVariable Long portfolioId) {
        User user = getAuthenticatedUser();
        List<PortfolioHoldingResponse> response = portfolioService.getHoldings(portfolioId, user);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{portfolioId}/transactions")
    public ResponseEntity<List<PortfolioTransactionResponse>> getTransactions(@PathVariable Long portfolioId) {
        User user = getAuthenticatedUser();
        List<PortfolioTransactionResponse> response = portfolioService.getTransactions(portfolioId, user);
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
