package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.fingraph.model.GraphEdge;
import org.junit.jupiter.api.Test;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;

class MstServiceTest {

    private final MstService mstService = new MstService();

    @Test
    void testCalculateMst() {
        // Arrange
        Set<String> nodes = new HashSet<>(Arrays.asList("TCS", "INFY", "WIPRO"));
        List<GraphEdge> edges = Arrays.asList(
                new GraphEdge("TCS", "INFY", 0.82, 0.6), // Distance 0.6
                new GraphEdge("INFY", "WIPRO", 0.85, 0.54), // Distance 0.54
                new GraphEdge("TCS", "WIPRO", 0.79, 0.64)  // Distance 0.64
        );

        // Act
        List<GraphEdge> mst = mstService.calculateMst(edges, nodes);

        // Assert
        assertEquals(2, mst.size(), "MST should have N-1 edges");
        
        // The two smallest edges should be included: INFY-WIPRO (0.54) and TCS-INFY (0.6)
        double totalDistance = mst.stream().mapToDouble(GraphEdge::getDistance).sum();
        assertEquals(1.14, totalDistance, 0.001);
    }
}
