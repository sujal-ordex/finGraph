package com.fingraph.FinGraph.fingraph.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class MstEdgeDTO {
    private String source;
    private String target;
    private double correlation;
    private double distance;
}
