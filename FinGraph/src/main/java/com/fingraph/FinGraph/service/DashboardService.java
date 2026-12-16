package com.fingraph.FinGraph.service;

import com.fingraph.FinGraph.dto.DashboardResponseDTO;
import com.fingraph.FinGraph.dto.FinGraphHighlightDTO;
import com.fingraph.FinGraph.dto.HoldingDTO;
import com.fingraph.FinGraph.dto.PortfolioResponse;
import com.fingraph.FinGraph.dto.PortfolioTransactionResponse;
import com.fingraph.FinGraph.dto.RiskAnalysisResponse;
import com.fingraph.FinGraph.dto.RiskHighlightDTO;
import com.fingraph.FinGraph.dto.TransactionDTO;
import com.fingraph.FinGraph.entity.User;
import com.fingraph.FinGraph.fingraph.dto.CommunityDTO;
import com.fingraph.FinGraph.fingraph.dto.FinGraphAnalysisDTO;
import com.fingraph.FinGraph.fingraph.service.FinGraphService;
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

    @Autowired
    private FinGraphService finGraphService;

    public DashboardResponseDTO getDashboardData(User user) {
        log.info("Entering DashboardService.getDashboardData for user: {}", user.getUsername());

        DashboardResponseDTO response = new DashboardResponseDTO();

        try {
            List<PortfolioResponse> portfolios = portfolioService.getPortfolios(user);
            if (portfolios != null && !portfolios.isEmpty()) {
                PortfolioResponse portfolio = portfolios.get(0);
                response.setPortfolioId(portfolio.getId());
                response.setInitialCapital(portfolio.getInitialCapital());
                response.setCashBalance(portfolio.getCashBalance());
                response.setInvestedAmount(portfolio.getInvestedAmount());
                response.setHoldingsMarketValue(portfolio.getHoldingsMarketValue());
                response.setPortfolioValue(portfolio.getTotalValue());
                response.setUnrealizedPnl(portfolio.getUnrealizedPnl());
                response.setRealizedPnl(portfolio.getRealizedPnl());
                response.setProfitLoss(portfolio.getTotalPnl());

                BigDecimal marketValTotal = portfolio.getHoldingsMarketValue() != null
                        ? portfolio.getHoldingsMarketValue()
                        : BigDecimal.ZERO;

                if (portfolio.getHoldings() != null) {
                    List<HoldingDTO> holdings = portfolio.getHoldings().stream().map(h -> {
                        HoldingDTO dto = new HoldingDTO();
                        dto.setSymbol(h.getSymbol());
                        dto.setQuantity(h.getQuantity());
                        dto.setCurrentPrice(h.getCurrentPrice());
                        dto.setValue(h.getMarketValue());
                        dto.setProfitLoss(h.getUnrealizedPnl());
                        dto.setCurrency("INR");
                        if (marketValTotal.compareTo(BigDecimal.ZERO) > 0 && h.getMarketValue() != null) {
                            dto.setAllocation(h.getMarketValue()
                                    .divide(marketValTotal, 4, RoundingMode.HALF_UP)
                                    .multiply(BigDecimal.valueOf(100)));
                        } else {
                            dto.setAllocation(BigDecimal.ZERO);
                        }
                        return dto;
                    }).collect(Collectors.toList());

                    response.setCurrentHoldings(holdings);
                }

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

                if (portfolio.getHoldings() != null && !portfolio.getHoldings().isEmpty()) {
                    try {
                        RiskAnalysisResponse riskData = riskAnalysisService.analyzePortfolio(portfolio.getId(), user, "1Y");
                        if (riskData.isHasHoldings() && riskData.getPortfolioVolatility() != null) {
                            RiskHighlightDTO highlight = new RiskHighlightDTO();
                            double vol = riskData.getPortfolioVolatility().doubleValue();
                            String level = vol > 25.0 ? "High" : (vol > 15.0 ? "Moderate" : "Low");
                            highlight.setRiskLevel(level);
                            highlight.setSummary(String.format(
                                    "1Y Return: %s%%, Volatility: %s%%, Sharpe: %s",
                                    riskData.getPortfolioReturn(),
                                    riskData.getPortfolioVolatility(),
                                    riskData.getSharpeRatio()));
                            response.setRiskHighlights(highlight);
                        }
                    } catch (Exception e) {
                        log.warn("Failed to populate risk highlights: {}", e.getMessage());
                    }

                    try {
                        FinGraphAnalysisDTO fg = finGraphService.analyzePortfolio(portfolio.getId(), user, "1Y", 0.55);
                        FinGraphHighlightDTO fgHighlight = new FinGraphHighlightDTO();
                        if (fg.isHiddenConcentrationDetected()) {
                            CommunityDTO top = fg.getCommunities().stream()
                                    .filter(c -> "COMMUNITY".equals(c.getConcentrationType()))
                                    .findFirst().orElse(null);
                            fgHighlight.setConcentrationScore("Hidden Concentration");
                            fgHighlight.setSummary(top != null
                                    ? String.format("%.0f%% in correlated cluster (%s)",
                                    top.getPortfolioExposure() * 100.0, String.join(", ", top.getPortfolioStocks()))
                                    : "Correlated holdings cluster detected.");
                        } else if (fg.isSingleStockConcentrationDetected()) {
                            fgHighlight.setConcentrationScore("Single-Stock Weight");
                            fgHighlight.setSummary("One holding accounts for >=30% of portfolio; no multi-stock correlation cluster.");
                        } else {
                            fgHighlight.setConcentrationScore("Well Diversified");
                            fgHighlight.setSummary(String.format("%d communities analyzed (avg corr %.2f).",
                                    fg.getCommunities().size(), fg.getAverageCorrelation()));
                        }
                        response.setFinGraphHighlights(fgHighlight);
                    } catch (Exception e) {
                        log.warn("Failed to populate FinGraph highlights: {}", e.getMessage());
                    }
                }
            }
        } catch (Exception e) {
            log.error("Failed to populate portfolio in dashboard: {}", e.getMessage());
        }

        return response;
    }
}
