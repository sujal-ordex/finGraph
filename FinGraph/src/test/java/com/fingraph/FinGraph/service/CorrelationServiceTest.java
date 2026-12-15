package com.fingraph.FinGraph.service;

import org.junit.jupiter.api.Test;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CorrelationServiceTest {

    private final CorrelationService correlationService = new CorrelationService();

    @Test
    void testCorrelationMatrix() {
        Map<String, Map<LocalDate, Double>> data = new HashMap<>();
        
        Map<LocalDate, Double> tcsPrices = new HashMap<>();
        tcsPrices.put(LocalDate.of(2023, 1, 1), 100.0);
        tcsPrices.put(LocalDate.of(2023, 1, 2), 102.0); // +2%
        tcsPrices.put(LocalDate.of(2023, 1, 3), 101.0); // -1%
        
        Map<LocalDate, Double> infyPrices = new HashMap<>();
        infyPrices.put(LocalDate.of(2023, 1, 1), 200.0);
        infyPrices.put(LocalDate.of(2023, 1, 2), 204.0); // +2%
        infyPrices.put(LocalDate.of(2023, 1, 3), 202.0); // -1% roughly
        
        data.put("TCS", tcsPrices);
        data.put("INFY", infyPrices);
        
        Map<String, Map<String, Double>> matrix = correlationService.calculateCorrelationMatrix(data);
        
        // corr(A,A) = 1
        assertEquals(1.0, matrix.get("TCS").get("TCS"), 0.0001);
        assertEquals(1.0, matrix.get("INFY").get("INFY"), 0.0001);
        
        // corr(A,B) = corr(B,A)
        double corrTcsInfy = matrix.get("TCS").get("INFY");
        double corrInfyTcs = matrix.get("INFY").get("TCS");
        assertEquals(corrTcsInfy, corrInfyTcs, 0.0001);
        
        // They should be highly correlated since their returns are very similar
        assertTrue(corrTcsInfy > 0.9);
    }
}
