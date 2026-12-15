package com.fingraph.FinGraph.rest;

import com.fingraph.FinGraph.dto.StockCompareInfoDTO;
import com.fingraph.FinGraph.dto.StockCompareResponseDTO;
import com.fingraph.FinGraph.service.StockCompareService;
import com.fingraph.FinGraph.service.StockService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.http.ResponseEntity;

import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

class StockControllerTest {

    @Mock
    private StockService stockService;

    @Mock
    private StockCompareService stockCompareService;

    @InjectMocks
    private StockController stockController;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void testCompareStocksAPI() {
        StockCompareResponseDTO mockResponse = new StockCompareResponseDTO();
        mockResponse.setPeriod("1Y");
        
        StockCompareInfoDTO tcs = new StockCompareInfoDTO();
        tcs.setSymbol("TCS");
        tcs.setPeriodReturn(12.4);
        
        StockCompareInfoDTO infy = new StockCompareInfoDTO();
        infy.setSymbol("INFY");
        infy.setPeriodReturn(9.8);
        
        mockResponse.setStocks(Arrays.asList(tcs, infy));
        
        Map<String, Map<String, Double>> correlation = new HashMap<>();
        Map<String, Double> tcsCorr = new HashMap<>();
        tcsCorr.put("TCS", 1.0);
        tcsCorr.put("INFY", 0.85);
        correlation.put("TCS", tcsCorr);
        
        Map<String, Double> infyCorr = new HashMap<>();
        infyCorr.put("TCS", 0.85);
        infyCorr.put("INFY", 1.0);
        correlation.put("INFY", infyCorr);
        
        mockResponse.setCorrelationMatrix(correlation);

        when(stockCompareService.compareStocks(anyList(), anyString())).thenReturn(mockResponse);

        ResponseEntity<StockCompareResponseDTO> response = stockController.compareStocks(Arrays.asList("TCS", "INFY"), "1Y");
        
        assertNotNull(response);
        assertEquals(200, response.getStatusCode().value());
        assertNotNull(response.getBody());
        assertEquals("1Y", response.getBody().getPeriod());
        assertEquals(2, response.getBody().getStocks().size());
        assertEquals("TCS", response.getBody().getStocks().get(0).getSymbol());
        assertEquals(1.0, response.getBody().getCorrelationMatrix().get("TCS").get("TCS"));
        assertEquals(0.85, response.getBody().getCorrelationMatrix().get("TCS").get("INFY"));
    }
}
