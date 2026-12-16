package com.fingraph.FinGraph.dto;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
public class PortfolioResponse {
    private Long id;
    private String name;
    private BigDecimal initialCapital;
    private BigDecimal cashBalance;
    private BigDecimal investedAmount;
    private BigDecimal holdingsMarketValue;
    private BigDecimal totalValue;
    private BigDecimal unrealizedPnl;
    private BigDecimal realizedPnl;
    private BigDecimal totalPnl;
    private List<PortfolioHoldingResponse> holdings;
}
