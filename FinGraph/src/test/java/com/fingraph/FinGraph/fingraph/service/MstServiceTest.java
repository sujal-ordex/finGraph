package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.fingraph.model.Community;
import com.fingraph.FinGraph.fingraph.model.GraphEdge;
import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

class MstServiceTest {

    private final MstService mstService = new MstService();

    @Test
    void testCalculateMstAndSingleLinkageCut() {
        // Worked example: IT cluster (TCS, INFY, WIPRO) + Banking cluster (HDFCBANK, ICICIBANK)
        Set<String> nodes = new LinkedHashSet<>(Arrays.asList("TCS", "INFY", "WIPRO", "HDFCBANK", "ICICIBANK"));
        List<GraphEdge> edges = Arrays.asList(
                new GraphEdge("TCS", "INFY", 0.86, 0.529),
                new GraphEdge("INFY", "WIPRO", 0.82, 0.600),
                new GraphEdge("TCS", "WIPRO", 0.78, 0.663),
                new GraphEdge("HDFCBANK", "ICICIBANK", 0.84, 0.566),
                new GraphEdge("TCS", "HDFCBANK", 0.25, 1.225), // Weak cross-sector bridge
                new GraphEdge("INFY", "ICICIBANK", 0.18, 1.281)
        );

        List<GraphEdge> mst = mstService.calculateMst(edges, nodes);
        assertEquals(4, mst.size(), "MST of 5 nodes must have 4 edges");

        double totalDistance = mst.stream().mapToDouble(GraphEdge::getDistance).sum();
        assertEquals(0.529 + 0.566 + 0.600 + 1.225, totalDistance, 0.001);

        // Cutting k-1 = 1 heaviest MST edge (TCS-HDFCBANK, 1.225) yields 2 single-linkage clusters: IT and Banking
        List<Community> clusters = mstService.singleLinkageClusters(mst, nodes, 2);
        assertEquals(2, clusters.size());

        Set<String> itCluster = clusters.stream()
                .filter(c -> c.getSymbols().contains("TCS"))
                .findFirst().orElseThrow().getSymbols();
        Set<String> bankCluster = clusters.stream()
                .filter(c -> c.getSymbols().contains("HDFCBANK"))
                .findFirst().orElseThrow().getSymbols();

        assertEquals(Set.of("TCS", "INFY", "WIPRO"), itCluster);
        assertEquals(Set.of("HDFCBANK", "ICICIBANK"), bankCluster);
    }
}
