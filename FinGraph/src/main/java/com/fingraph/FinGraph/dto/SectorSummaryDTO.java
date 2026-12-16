package com.fingraph.FinGraph.dto;

import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class SectorSummaryDTO {
    private String name;
    private int stockCount;
    private Double changePercent;
}
