package com.fingraph.FinGraph.fingraph.model;

import lombok.AllArgsConstructor;
import lombok.Data;

@Data
@AllArgsConstructor
public class GraphEdge implements Comparable<GraphEdge> {
    private String source;
    private String target;
    private double correlation;
    private double distance;

    @Override
    public int compareTo(GraphEdge o) {
        return Double.compare(this.distance, o.distance);
    }
}
