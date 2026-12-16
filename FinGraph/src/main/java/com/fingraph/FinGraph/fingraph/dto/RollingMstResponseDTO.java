package com.fingraph.FinGraph.fingraph.dto;

import lombok.Builder;
import lombok.Data;
import java.util.List;

@Data
@Builder
public class RollingMstResponseDTO {
    private int windowDays;
    private int stepDays;
    private int stocksIncluded;
    private int totalWindows;
    private List<RollingMstPointDTO> points;
}
