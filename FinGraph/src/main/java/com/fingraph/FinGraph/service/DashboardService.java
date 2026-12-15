package com.fingraph.FinGraph.service;

import com.fingraph.FinGraph.dto.DashboardResponseDTO;
import com.fingraph.FinGraph.dto.HoldingDTO;
import com.fingraph.FinGraph.dto.PortfolioResponse;
import com.fingraph.FinGraph.dto.PortfolioTransactionResponse;
import com.fingraph.FinGraph.dto.TransactionDTO;
import com.fingraph.FinGraph.entity.User;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.stream.Collectors;

@Slf4j
@Service
public class DashboardService {

    @Autowired
    private PortfolioService portfolioService;

    @Autowired
    private RiskAnalysisService riskAnalysisService;

    public DashboardResponseDTO getDashboardData(User user) {
        log.info("Entering DashboardService.getDashboardData for user: {}", user.getUsername());
        
        DashboardResponseDTO response = new DashboardResponseDTO();
        
        try {
            List<PortfolioResponse> portfolios = portfolioService.getPortfolios(user);
            if (portfolios != null && !portfolios.isEmpty()) {
                PortfolioResponse portfolio = portfolios.get(0);
                response.setPortfolioId(portfolio.getId());
                response.setCashBalance(portfolio.getCashBalance());
                
                BigDecimal investedAmount = BigDecimal.ZERO;
                
                if (portfolio.getHoldings() != null) {
                    List<HoldingDTO> holdings = portfolio.getHoldings().stream().map(h -> {
                        HoldingDTO dto = new HoldingDTO();
                        dto.setSymbol(h.getSymbol());
                        dto.setQuantity(h.getQuantity());
                        dto.setCurrentPrice(h.getAverageBuyPrice()); // Fallback since current price isn't live fetched here
                        
                        BigDecimal val = h.getAverageBuyPrice().multiply(BigDecimal.valueOf(h.getQuantity()));
                        dto.setValue(val);
                        dto.setProfitLoss(BigDecimal.ZERO); // Hardcoded for now
                        dto.setCurrency("INR");
                        return dto;
                    }).collect(Collectors.toList());
                    
                    for (HoldingDTO h : holdings) {
                        investedAmount = investedAmount.add(h.getValue());
                    }
                    
                    if (investedAmount.compareTo(BigDecimal.ZERO) > 0) {
                        for (HoldingDTO h : holdings) {
                            h.setAllocation(h.getValue().divide(investedAmount, 4, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(100)));
                        }
                    }
                    response.setCurrentHoldings(holdings);
                }
                
                response.setInvestedAmount(investedAmount);
                response.setPortfolioValue(portfolio.getCashBalance().add(investedAmount));
                
                List<PortfolioTransactionResponse> transactions = portfolioService.getTransactions(portfolio.getId(), user);
                if (transactions != null) {
                    List<TransactionDTO> txs = transactions.stream().map(t -> {
                        TransactionDTO dto = new TransactionDTO();
                        dto.setType(t.getType());
                        dto.setSymbol(t.getSymbol());
                        dto.setQuantity(t.getQuantity());
                        dto.setPrice(t.getPrice());
                        dto.setTotalAmount(t.getTotalAmount());
                        dto.setTransactionDate(t.getCreatedAt());
                        dto.setCurrency("INR");
                        return dto;
                    }).collect(Collectors.toList());
                    response.setRecentTransactions(txs);
                }
                
                try {
                    com.fingraph.FinGraph.dto.RiskAnalysisResponse riskData = riskAnalysisService.analyzePortfolio(portfolio.getId(), user, "1Y");
                    if (riskData.isHasHoldings()) {
                        com.fingraph.FinGraph.dto.RiskHighlightDTO highlight = new com.fingraph.FinGraph.dto.RiskHighlightDTO();
                        
                        double vol = riskData.getPortfolioVolatility() != null ? riskData.getPortfolioVolatility().doubleValue() : 0.0;
                        String level;
                        if (vol > 25.0) {
                            level = "High";
                        } else if (vol > 15.0) {
                            level = "Moderate";
                        } else {
                            level = "Low";
                        }
                        highlight.setRiskLevel(level);
                        highlight.setSummary("Portfolio Return: " + riskData.getPortfolioReturn() + "%, Volatility: " + riskData.getPortfolioVolatility() + "%");
                        response.setRiskHighlights(highlight);
                    }
                } catch (Exception e) {
                    log.error("Failed to populate risk analysis in dashboard: {}", e.getMessage());
                }
            }
        } catch (Exception e) {
            log.error("Failed to populate portfolio in dashboard: {}", e.getMessage());
        }

        log.info("Exiting DashboardService.getDashboardData for user: {}", user.getUsername());
        return response;
    }
}
