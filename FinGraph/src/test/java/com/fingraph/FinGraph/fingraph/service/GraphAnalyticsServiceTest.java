package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.fingraph.dto.ShortestPathResponseDTO;
import com.fingraph.FinGraph.fingraph.model.GraphEdge;
import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

class GraphAnalyticsServiceTest {

    private final GraphAnalyticsService analyticsService = new GraphAnalyticsService();

    @Test
    void testBrandesBetweennessOnStarChainMst() {
        // Path graph: TCS -- INFY -- HDFCBANK -- ICICIBANK
        // INFY and HDFCBANK sit on internal shortest paths; TCS and ICICIBANK are leaves (betweenness = 0)
        Set<String> nodes = new LinkedHashSet<>(Arrays.asList("TCS", "INFY", "HDFCBANK", "ICICIBANK"));
        List<GraphEdge> mst = Arrays.asList(
                new GraphEdge("TCS", "INFY", 0.85, 0.55),
                new GraphEdge("INFY", "HDFCBANK", 0.45, 1.05),
                new GraphEdge("HDFCBANK", "ICICIBANK", 0.82, 0.60)
        );

        Map<String, GraphAnalyticsService.NodeCentrality> centralities = analyticsService.computeMstCentrality(nodes, mst);

        assertEquals(1, centralities.get("TCS").degree);
        assertEquals(0.0, centralities.get("TCS").betweennessCentrality, 0.0001);
        assertEquals(0.0, centralities.get("ICICIBANK").betweennessCentrality, 0.0001);

        // Internal nodes on a 4-node path have 2 out of 3 possible pairs passing through each -> 2/3 = 0.6667
        assertEquals(2, centralities.get("INFY").degree);
        assertEquals(0.6667, centralities.get("INFY").betweennessCentrality, 0.001);
        assertEquals(0.6667, centralities.get("HDFCBANK").betweennessCentrality, 0.001);
    }

    @Test
    void testDijkstraShortestPathTcsToReliance() {
        Set<String> nodes = new LinkedHashSet<>(Arrays.asList("TCS", "INFY", "HDFCBANK", "RELIANCE"));
        List<GraphEdge> mst = Arrays.asList(
                new GraphEdge("TCS", "INFY", 0.82, 0.60),
                new GraphEdge("INFY", "HDFCBANK", 0.55, 0.95),
                new GraphEdge("HDFCBANK", "RELIANCE", 0.60, 0.89)
        );
        List<GraphEdge> allEdges = new ArrayList<>(mst);
        allEdges.add(new GraphEdge("TCS", "RELIANCE", 0.10, 1.34)); // Weak direct link below minCorr=0.35

        ShortestPathResponseDTO res = analyticsService.findShortestPath(
                nodes, allEdges, mst, "TCS", "RELIANCE", "1Y", 0.35);

        assertTrue(res.isReachable());
        assertEquals(0.10, res.getDirectCorrelation(), 0.001);
        assertEquals(List.of("TCS", "INFY", "HDFCBANK", "RELIANCE"), res.getMstPath());
        assertEquals(0.60 + 0.95 + 0.89, res.getMstPathDistance(), 0.001);
    }
}
