package com.fingraph.FinGraph.service;

import com.fingraph.FinGraph.dao.StockDAO;
import com.fingraph.FinGraph.dao.StockPriceDAO;
import com.fingraph.FinGraph.dto.StockCompareResponseDTO;
import com.fingraph.FinGraph.entity.Stock;
import com.fingraph.FinGraph.entity.StockPrice;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

class StockCompareServiceTest {

    @Mock
    private StockDAO stockDAO;

    @Mock
    private StockPriceDAO stockPriceDAO;
    
    private CorrelationService correlationService = new CorrelationService();

    private StockCompareService stockCompareService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        stockCompareService = new StockCompareService(stockDAO, stockPriceDAO, correlationService);
    }

    @Test
    void testValidation_rejectOneStock() {
        assertThrows(IllegalArgumentException.class, () -> {
            stockCompareService.compareStocks(Collections.singletonList("TCS"), "1Y");
        });
    }

    @Test
    void testValidation_rejectFiveStocks() {
        assertThrows(IllegalArgumentException.class, () -> {
            stockCompareService.compareStocks(Arrays.asList("A", "B", "C", "D", "E"), "1Y");
        });
    }

    @Test
    void testValidation_rejectDuplicateStocks() {
        assertThrows(IllegalArgumentException.class, () -> {
            stockCompareService.compareStocks(Arrays.asList("TCS", "TCS"), "1Y");
        });
    }

    @Test
    void testValidation_rejectInvalidSymbol() {
        when(stockDAO.findByProviderSymbol("INVALID")).thenReturn(Optional.empty());
        when(stockDAO.findBySymbol("INVALID")).thenReturn(Optional.empty());
        
        assertThrows(IllegalArgumentException.class, () -> {
            stockCompareService.compareStocks(Arrays.asList("TCS", "INVALID"), "1Y");
        });
    }

    @Test
    void testMetricsCalculation() {
        Stock tcs = new Stock();
        tcs.setId(1L);
        tcs.setSymbol("TCS");
        tcs.setProviderSymbol("TCS");
        tcs.setCompanyName("Tata Consultancy Services");

        Stock infy = new Stock();
        infy.setId(2L);
        infy.setSymbol("INFY");
        infy.setProviderSymbol("INFY");
        infy.setCompanyName("Infosys");

        when(stockDAO.findByProviderSymbol("TCS")).thenReturn(Optional.of(tcs));
        when(stockDAO.findByProviderSymbol("INFY")).thenReturn(Optional.of(infy));

        LocalDate now = LocalDate.now();
        List<StockPrice> tcsPrices = Arrays.asList(
                createPrice(tcs, now.minusDays(3), 100.0, 110.0, 90.0, 100.0),
                createPrice(tcs, now.minusDays(2), 100.0, 115.0, 95.0, 110.0),
                createPrice(tcs, now.minusDays(1), 100.0, 105.0, 85.0, 90.0) // Return from 100 to 90 is -10%
        );
        // Max price was 110. Current is 90. Drawdown = (90 - 110)/110 = -18.18%
        
        List<StockPrice> infyPrices = Arrays.asList(
                createPrice(infy, now.minusDays(3), 200.0, 210.0, 190.0, 200.0),
                createPrice(infy, now.minusDays(2), 200.0, 215.0, 195.0, 210.0),
                createPrice(infy, now.minusDays(1), 200.0, 220.0, 190.0, 220.0) // Return +10%
        );

        when(stockPriceDAO.findByStockIdAndPriceDateGreaterThanEqualOrderByPriceDateAsc(eq(1L), any(LocalDate.class)))
                .thenReturn(tcsPrices);
        when(stockPriceDAO.findByStockIdAndPriceDateGreaterThanEqualOrderByPriceDateAsc(eq(2L), any(LocalDate.class)))
                .thenReturn(infyPrices);

        StockCompareResponseDTO response = stockCompareService.compareStocks(Arrays.asList("TCS", "INFY"), "1Y");

        assertNotNull(response);
        assertEquals(2, response.getStocks().size());
        
        assertEquals("TCS", response.getStocks().get(0).getSymbol());
        assertEquals(-10.0, response.getStocks().get(0).getPeriodReturn(), 0.01);
        assertEquals(-18.18, response.getStocks().get(0).getMaxDrawdown(), 0.1);
        assertEquals(115.0, response.getStocks().get(0).getHigh52Week());
        assertEquals(85.0, response.getStocks().get(0).getLow52Week());

        assertEquals("INFY", response.getStocks().get(1).getSymbol());
        assertEquals(10.0, response.getStocks().get(1).getPeriodReturn(), 0.01);
        assertEquals(0.0, response.getStocks().get(1).getMaxDrawdown(), 0.1);
    }

    private StockPrice createPrice(Stock stock, LocalDate date, double open, double high, double low, double close) {
        StockPrice sp = new StockPrice();
        sp.setStock(stock);
        sp.setPriceDate(date);
        sp.setOpenPrice(open);
        sp.setHighPrice(high);
        sp.setLowPrice(low);
        sp.setClosePrice(close);
        return sp;
    }
}
