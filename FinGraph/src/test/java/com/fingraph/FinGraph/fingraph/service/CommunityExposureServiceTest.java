package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.fingraph.dto.CommunityDTO;
import com.fingraph.FinGraph.fingraph.model.Community;
import org.junit.jupiter.api.Test;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;

class CommunityExposureServiceTest {

    private final CommunityExposureService service = new CommunityExposureService();

    @Test
    void testCalculateExposure() {
        Community comm1 = new Community();
        comm1.setId(1);
        comm1.addSymbol("TCS");
        comm1.addSymbol("INFY");
        comm1.addSymbol("WIPRO");

        Community comm2 = new Community();
        comm2.setId(2);
        comm2.addSymbol("HDFC");

        Community comm3 = new Community();
        comm3.setId(3);
        comm3.addSymbol("RELIANCE");

        List<Community> communities = Arrays.asList(comm1, comm2, comm3);

        Map<String, Double> weights = new HashMap<>();
        weights.put("TCS", 0.30);
        weights.put("INFY", 0.20);
        weights.put("WIPRO", 0.15);
        weights.put("HDFC", 0.20);
        weights.put("RELIANCE", 0.15);

        List<CommunityDTO> result = service.calculateExposure(communities, weights);

        assertEquals(3, result.size());

        // Since it's sorted by exposure descending:
        // Comm1: 0.65
        // Comm2: 0.20
        // Comm3: 0.15

        assertEquals(1, result.get(0).getCommunityId());
        assertEquals(0.65, result.get(0).getPortfolioExposure(), 0.001);
        assertEquals("HIGH", result.get(0).getConcentrationLevel());

        assertEquals(2, result.get(1).getCommunityId());
        assertEquals(0.20, result.get(1).getPortfolioExposure(), 0.001);
        assertEquals("LOW", result.get(1).getConcentrationLevel());
    }
}
