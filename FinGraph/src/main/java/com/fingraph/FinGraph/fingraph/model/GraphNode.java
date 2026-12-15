package com.fingraph.FinGraph.fingraph.model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.EqualsAndHashCode;

@Data
@AllArgsConstructor
@EqualsAndHashCode(of = "symbol")
public class GraphNode {
    private String symbol;
}
