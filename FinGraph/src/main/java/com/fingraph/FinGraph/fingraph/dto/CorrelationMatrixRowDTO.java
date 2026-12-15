package com.fingraph.FinGraph.fingraph.dto;

import lombok.Builder;
import lombok.Data;
import java.util.Map;

@Data
@Builder
public class CorrelationMatrixRowDTO {
    private String symbol;
    private Map<String, Double> correlations;
}
