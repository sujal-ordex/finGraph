package com.fingraph.FinGraph.fingraph.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class RollingMstPointDTO {
    private String windowStart;
    private String windowEnd;
    private double averageCorrelation;
    private double totalMstLength;
    private double maxEdgeDistance;
    private String topHubSymbol;
    private double topHubBetweenness;
}
