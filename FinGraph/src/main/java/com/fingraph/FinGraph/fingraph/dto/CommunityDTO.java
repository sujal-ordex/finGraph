package com.fingraph.FinGraph.fingraph.dto;

import lombok.Builder;
import lombok.Data;
import java.util.List;

@Data
@Builder
public class CommunityDTO {
    private int communityId;
    private List<String> stocks;
    private List<String> portfolioStocks;
    private int stockCount;
    private int portfolioStockCount;
    private double portfolioExposure;
    private String concentrationLevel;
    private String concentrationType; // "COMMUNITY" (>=2 holdings) or "SINGLE_STOCK" (1 holding)
    private String dominantSector;
}
