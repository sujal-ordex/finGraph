package com.fingraph.FinGraph.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockCompareResponseDTO {
    private String period;
    private List<StockCompareInfoDTO> stocks;
    private Map<String, Map<String, Double>> correlationMatrix;
}
