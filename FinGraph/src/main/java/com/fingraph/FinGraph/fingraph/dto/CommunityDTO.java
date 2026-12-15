package com.fingraph.FinGraph.fingraph.dto;

import lombok.Builder;
import lombok.Data;
import java.util.List;

@Data
@Builder
public class CommunityDTO {
    private int communityId;
    private List<String> stocks;
    private int stockCount;
    private double portfolioExposure;
    private String concentrationLevel;
}
