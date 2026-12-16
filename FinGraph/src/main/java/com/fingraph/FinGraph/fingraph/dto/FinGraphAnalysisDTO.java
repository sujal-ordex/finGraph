package com.fingraph.FinGraph.fingraph.dto;

import lombok.Builder;
import lombok.Data;
import java.util.List;

@Data
@Builder
public class FinGraphAnalysisDTO {
    private Long portfolioId;
    private String period;
    private int stocksAnalyzed;
    private double correlationThreshold;
    private double averageCorrelation;
    private double totalMstDistance;
    private List<CorrelationMatrixRowDTO> correlationMatrix;
    private List<MstEdgeDTO> mstEdges;
    private List<GraphNodeMetricsDTO> nodeMetrics;
    private List<CommunityDTO> communities;
    private List<CommunityDTO> girvanNewmanCommunities;
    private boolean hiddenConcentrationDetected;
    private boolean singleStockConcentrationDetected;
}
