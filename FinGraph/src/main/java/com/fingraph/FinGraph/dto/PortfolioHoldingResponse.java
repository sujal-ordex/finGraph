package com.fingraph.FinGraph.dto;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;

@Data
@Builder
public class PortfolioHoldingResponse {
    private String symbol;
    private String name;
    private Integer quantity;
    private BigDecimal averageBuyPrice;
}
