package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.fingraph.model.Community;
import com.fingraph.FinGraph.fingraph.model.GraphEdge;
import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

class CommunityDetectionServiceTest {

    private final CommunityDetectionService service = new CommunityDetectionService();

    @Test
    void testDetectCommunitiesThresholdBfs() {
        Set<String> nodes = new HashSet<>(Arrays.asList("TCS", "INFY", "WIPRO", "HDFC", "RELIANCE"));
        List<GraphEdge> edges = Arrays.asList(
                new GraphEdge("TCS", "INFY", 0.82, 0.6),
                new GraphEdge("INFY", "WIPRO", 0.85, 0.54),
                new GraphEdge("HDFC", "RELIANCE", 0.75, 0.7),
                new GraphEdge("TCS", "HDFC", 0.3, 1.1)
        );

        List<Community> communities = service.detectCommunities(edges, nodes, 0.70);
        assertEquals(2, communities.size());
    }

    @Test
    void testGirvanNewmanSplitsChainedBridgeWhileThresholdChains() {
        // Two dense triangles (IT & Banks) linked by a single bridge edge INFY-HDFCBANK above threshold 0.55.
        // Threshold BFS chains all 6 into 1 community; Girvan-Newman cuts INFY-HDFCBANK and recovers the 2 sectors.
        Set<String> nodes = new LinkedHashSet<>(Arrays.asList("TCS", "INFY", "WIPRO", "HDFCBANK", "ICICIBANK", "SBIN"));
        List<GraphEdge> edges = Arrays.asList(
                new GraphEdge("TCS", "INFY", 0.86, 0.53),
                new GraphEdge("INFY", "WIPRO", 0.84, 0.57),
                new GraphEdge("TCS", "WIPRO", 0.81, 0.62),
                new GraphEdge("HDFCBANK", "ICICIBANK", 0.88, 0.49),
                new GraphEdge("ICICIBANK", "SBIN", 0.83, 0.58),
                new GraphEdge("HDFCBANK", "SBIN", 0.80, 0.63),
                new GraphEdge("INFY", "HDFCBANK", 0.60, 0.89) // Chaining bridge above threshold 0.55
        );

        List<Community> chained = service.detectCommunities(edges, nodes, 0.55);
        assertEquals(1, chained.size(), "Threshold BFS chains both clusters into 1 component");

        List<Community> gn = service.detectCommunitiesGirvanNewman(edges, nodes, 0.55, 0);
        assertEquals(2, gn.size(), "Girvan-Newman removes the bridge and recovers 2 communities");

        Map<String, String> sectors = Map.of(
                "TCS", "IT", "INFY", "IT", "WIPRO", "IT",
                "HDFCBANK", "Financials", "ICICIBANK", "Financials", "SBIN", "Financials"
        );
        assertEquals(1.0, service.calculateSectorPurity(gn, sectors), 0.001);
        assertEquals(0.5, service.calculateSectorPurity(chained, sectors), 0.001);
    }
}
