package com.fingraph.FinGraph.fingraph.dto;

import lombok.Builder;
import lombok.Data;
import java.util.List;

@Data
@Builder
public class ShortestPathResponseDTO {
    private String source;
    private String target;
    private String period;
    private double directCorrelation;
    private double directDistance;
    private List<String> networkPath;
    private List<MstEdgeDTO> networkPathEdges;
    private double networkPathDistance;
    private List<String> mstPath;
    private List<MstEdgeDTO> mstPathEdges;
    private double mstPathDistance;
    private boolean reachable;
    private String summary;
}
