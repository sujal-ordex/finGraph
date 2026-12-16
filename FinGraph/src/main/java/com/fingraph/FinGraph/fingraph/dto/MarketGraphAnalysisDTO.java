package com.fingraph.FinGraph.fingraph.dto;

import lombok.Builder;
import lombok.Data;
import java.util.List;

@Data
@Builder
public class MarketGraphAnalysisDTO {
    private String period;
    private String latestTradingDay;
    private int stocksAnalyzed;
    private double correlationThreshold;
    private int kClusters;
    private double averageCorrelation;
    private double totalMstDistance;
    private double thresholdModularity;
    private double girvanNewmanModularity;
    private double thresholdSectorPurity;
    private double girvanNewmanSectorPurity;
    private double singleLinkageSectorPurity;
    private List<String> sectors;
    private List<GraphNodeMetricsDTO> nodes;
    private List<MstEdgeDTO> mstEdges;
    private List<GraphNodeMetricsDTO> topHubs;
    private List<CommunityDTO> thresholdCommunities;
    private List<CommunityDTO> girvanNewmanCommunities;
    private List<CommunityDTO> singleLinkageClusters;
}
