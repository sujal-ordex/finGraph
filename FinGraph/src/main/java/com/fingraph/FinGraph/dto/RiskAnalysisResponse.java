package com.fingraph.FinGraph.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RiskAnalysisResponse {
    private Long portfolioId;
    private String period;
    private boolean hasHoldings;
    private String message;

    private BigDecimal portfolioReturn;
    private BigDecimal annualizedReturn;
    private BigDecimal portfolioVolatility;
    private BigDecimal maximumDrawdown;
    private BigDecimal sharpeRatio;

    private List<RiskHoldingDTO> holdings;
    private Map<String, Map<String, Double>> correlationMatrix;
}
