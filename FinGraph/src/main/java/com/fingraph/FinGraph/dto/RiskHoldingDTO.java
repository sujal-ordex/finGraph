package com.fingraph.FinGraph.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RiskHoldingDTO {
    private String symbol;
    private BigDecimal allocation;
    private BigDecimal volatility;
    private boolean dataAvailable;
}
