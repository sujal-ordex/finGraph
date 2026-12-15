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
    private List<CorrelationMatrixRowDTO> correlationMatrix;
    private List<MstEdgeDTO> mstEdges;
    private List<CommunityDTO> communities;
    private boolean hiddenConcentrationDetected;
}
