package com.fingraph.FinGraph.fingraph.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class GraphNodeMetricsDTO {
    private String symbol;
    private String companyName;
    private String sector;
    private int degree;
    private double weightedDegree;
    private double betweennessCentrality;
    private int communityId;
    private int girvanNewmanCommunityId;
    private int singleLinkageClusterId;
}
