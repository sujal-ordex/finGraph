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
    private BigDecimal cashBalance;
    private List<PortfolioHoldingResponse> holdings;
}
