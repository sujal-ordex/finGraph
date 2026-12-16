package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.fingraph.dto.CommunityDTO;
import com.fingraph.FinGraph.fingraph.model.Community;
import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.assertEquals;

class CommunityExposureServiceTest {

    private final CommunityExposureService service = new CommunityExposureService();

    @Test
    void testCalculateExposureDistinguishesCommunityVsSingleStock() {
        Community comm1 = new Community();
        comm1.setId(1);
        comm1.addSymbol("TCS");
        comm1.addSymbol("INFY");
        comm1.addSymbol("WIPRO");

        Community comm2 = new Community();
        comm2.setId(2);
        comm2.addSymbol("HDFCBANK");

        List<Community> communities = Arrays.asList(comm1, comm2);

        Map<String, Double> weights = new HashMap<>();
        weights.put("TCS", 0.25);
        weights.put("INFY", 0.20);
        weights.put("WIPRO", 0.15);
        weights.put("HDFCBANK", 0.40);

        List<CommunityDTO> result = service.calculateExposure(communities, weights);

        assertEquals(2, result.size());
        assertEquals(1, result.get(0).getCommunityId());
        assertEquals("HIGH", result.get(0).getConcentrationLevel());
        assertEquals("COMMUNITY", result.get(0).getConcentrationType());
        assertEquals(3, result.get(0).getPortfolioStockCount());

        assertEquals(2, result.get(1).getCommunityId());
        assertEquals("MEDIUM", result.get(1).getConcentrationLevel());
        assertEquals("SINGLE_STOCK", result.get(1).getConcentrationType());
        assertEquals(1, result.get(1).getPortfolioStockCount());
    }
}
