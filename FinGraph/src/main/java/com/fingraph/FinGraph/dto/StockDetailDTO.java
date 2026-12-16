package com.fingraph.FinGraph.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class StockDetailDTO {
    private String symbol;
    private String companyName;
    private String exchange;
    private String sector;
    private String industry;
    private String currency;
    private String region;
    private StockQuoteDTO quote;
}
