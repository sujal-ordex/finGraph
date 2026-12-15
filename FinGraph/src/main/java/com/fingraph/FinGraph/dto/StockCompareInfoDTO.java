package com.fingraph.FinGraph.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockCompareInfoDTO {
    private String symbol;
    private String name;
    private Double currentPrice;
    private Double periodReturn;
    private Double volatility;
    private Double maxDrawdown;
    private Double high52Week;
    private Double low52Week;
}
