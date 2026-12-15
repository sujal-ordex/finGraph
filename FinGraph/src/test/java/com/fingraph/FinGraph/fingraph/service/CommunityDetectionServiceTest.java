package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.fingraph.model.Community;
import com.fingraph.FinGraph.fingraph.model.GraphEdge;
import org.junit.jupiter.api.Test;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CommunityDetectionServiceTest {

    private final CommunityDetectionService service = new CommunityDetectionService();

    @Test
    void testDetectCommunities() {
        Set<String> nodes = new HashSet<>(Arrays.asList("TCS", "INFY", "WIPRO", "HDFC", "RELIANCE"));
        List<GraphEdge> edges = Arrays.asList(
                new GraphEdge("TCS", "INFY", 0.82, 0.6), 
                new GraphEdge("INFY", "WIPRO", 0.85, 0.54),
                new GraphEdge("HDFC", "RELIANCE", 0.75, 0.7),
                new GraphEdge("TCS", "HDFC", 0.3, 1.1) // Below threshold
        );

        List<Community> communities = service.detectCommunities(edges, nodes, 0.70);

        assertEquals(2, communities.size(), "Should detect exactly 2 communities");

        boolean comm1Found = false;
        boolean comm2Found = false;

        for (Community c : communities) {
            if (c.getSymbols().contains("TCS")) {
                assertTrue(c.getSymbols().containsAll(Arrays.asList("TCS", "INFY", "WIPRO")));
                assertEquals(3, c.getSymbols().size());
                comm1Found = true;
            } else if (c.getSymbols().contains("HDFC")) {
                assertTrue(c.getSymbols().containsAll(Arrays.asList("HDFC", "RELIANCE")));
                assertEquals(2, c.getSymbols().size());
                comm2Found = true;
            }
        }

        assertTrue(comm1Found && comm2Found);
    }
}
