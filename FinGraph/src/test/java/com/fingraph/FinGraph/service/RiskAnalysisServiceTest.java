package com.fingraph.FinGraph.service;

import com.fingraph.FinGraph.dao.HoldingDAO;
import com.fingraph.FinGraph.dao.PortfolioDAO;
import com.fingraph.FinGraph.dao.StockPriceDAO;
import com.fingraph.FinGraph.dto.RiskAnalysisResponse;
import com.fingraph.FinGraph.dto.StockQuoteDTO;
import com.fingraph.FinGraph.entity.Holding;
import com.fingraph.FinGraph.entity.Portfolio;
import com.fingraph.FinGraph.entity.Stock;
import com.fingraph.FinGraph.entity.StockPrice;
import com.fingraph.FinGraph.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
public class RiskAnalysisServiceTest {

    @Mock
    private PortfolioDAO portfolioDAO;

    @Mock
    private HoldingDAO holdingDAO;

    @Mock
    private StockPriceDAO stockPriceDAO;

    @Mock
    private CorrelationService correlationService;

    @Mock
    private StockService stockService;

    @InjectMocks
    private RiskAnalysisService riskAnalysisService;

    private User testUser;
    private Portfolio testPortfolio;

    @BeforeEach
    void setUp() {
        testUser = new User();
        testUser.setUserId(1L);

        testPortfolio = new Portfolio();
        testPortfolio.setId(1L);
        testPortfolio.setUser(testUser);
    }

    @Test
    void testUnauthorizedPortfolio() {
        when(portfolioDAO.findByIdAndUser(1L, testUser)).thenReturn(Optional.empty());

        assertThrows(RuntimeException.class, () -> 
            riskAnalysisService.analyzePortfolio(1L, testUser, "1Y"));
    }

    @Test
    void testEmptyPortfolio() {
        when(portfolioDAO.findByIdAndUser(1L, testUser)).thenReturn(Optional.of(testPortfolio));
        when(holdingDAO.findByPortfolioId(1L)).thenReturn(Collections.emptyList());

        RiskAnalysisResponse response = riskAnalysisService.analyzePortfolio(1L, testUser, "1Y");
        assertFalse(response.isHasHoldings());
        assertEquals("Portfolio has no holdings to analyze.", response.getMessage());
    }

    @Test
    void testInsufficientHistoricalData() {
        when(portfolioDAO.findByIdAndUser(1L, testUser)).thenReturn(Optional.of(testPortfolio));
        
        Stock stock = new Stock();
        stock.setId(1L);
        stock.setSymbol("TCS");
        Holding holding = new Holding();
        holding.setStock(stock);
        holding.setQuantity(10);
        
        when(holdingDAO.findByPortfolioId(1L)).thenReturn(List.of(holding));
        when(stockService.getCurrentQuote(stock)).thenReturn(StockQuoteDTO.builder().price(100.0).build());
        when(stockPriceDAO.findByStockIdAndPriceDateGreaterThanEqualOrderByPriceDateAsc(eq(1L), any(LocalDate.class)))
            .thenReturn(Collections.emptyList());

        RiskAnalysisResponse response = riskAnalysisService.analyzePortfolio(1L, testUser, "1Y");
        assertTrue(response.isHasHoldings());
        assertEquals("Insufficient historical data to analyze portfolio.", response.getMessage());
    }

    @Test
    void testRiskAnalysisCalculations() {
        // Setup User & Portfolio
        when(portfolioDAO.findByIdAndUser(1L, testUser)).thenReturn(Optional.of(testPortfolio));

        // Setup Stocks
        Stock tcs = new Stock(); tcs.setId(1L); tcs.setSymbol("TCS");
        Stock infy = new Stock(); infy.setId(2L); infy.setSymbol("INFY");

        // Setup Holdings
        Holding holding1 = new Holding(); holding1.setStock(tcs); holding1.setQuantity(10); // $1000
        Holding holding2 = new Holding(); holding2.setStock(infy); holding2.setQuantity(20); // $1000
        when(holdingDAO.findByPortfolioId(1L)).thenReturn(Arrays.asList(holding1, holding2));

        // Setup Current Prices (50% allocation each)
        when(stockService.getCurrentQuote(tcs)).thenReturn(StockQuoteDTO.builder().price(100.0).build());
        when(stockService.getCurrentQuote(infy)).thenReturn(StockQuoteDTO.builder().price(50.0).build());

        // Setup Historical Prices
        LocalDate d1 = LocalDate.now().minusDays(3);
        LocalDate d2 = LocalDate.now().minusDays(2);
        LocalDate d3 = LocalDate.now().minusDays(1);
        
        // TCS: 100 -> 120 -> 90
        List<StockPrice> tcsPrices = Arrays.asList(
            StockPrice.builder().stock(tcs).priceDate(d1).closePrice(100.0).build(),
            StockPrice.builder().stock(tcs).priceDate(d2).closePrice(120.0).build(),
            StockPrice.builder().stock(tcs).priceDate(d3).closePrice(90.0).build()
        );
        
        // INFY: 50 -> 55 -> 60
        List<StockPrice> infyPrices = Arrays.asList(
            StockPrice.builder().stock(infy).priceDate(d1).closePrice(50.0).build(),
            StockPrice.builder().stock(infy).priceDate(d2).closePrice(55.0).build(),
            StockPrice.builder().stock(infy).priceDate(d3).closePrice(60.0).build()
        );

        when(stockPriceDAO.findByStockIdAndPriceDateGreaterThanEqualOrderByPriceDateAsc(eq(1L), any(LocalDate.class)))
            .thenReturn(tcsPrices);
        when(stockPriceDAO.findByStockIdAndPriceDateGreaterThanEqualOrderByPriceDateAsc(eq(2L), any(LocalDate.class)))
            .thenReturn(infyPrices);

        Map<String, Map<String, Double>> mockCorr = new HashMap<>();
        mockCorr.put("TCS", Map.of("TCS", 1.0, "INFY", -0.5));
        mockCorr.put("INFY", Map.of("TCS", -0.5, "INFY", 1.0));
        when(correlationService.calculateCorrelationMatrix(any())).thenReturn(mockCorr);

        // Execute
        RiskAnalysisResponse response = riskAnalysisService.analyzePortfolio(1L, testUser, "1M");

        // Verify Allocations (10*100 = 1000, 20*50 = 1000 -> 50% each)
        assertNotNull(response);
        assertEquals(2, response.getHoldings().size());
        assertEquals(new BigDecimal("50.00"), response.getHoldings().get(0).getAllocation());
        assertEquals(new BigDecimal("50.00"), response.getHoldings().get(1).getAllocation());

        // Verify Correlation Reused
        assertEquals(1.0, response.getCorrelationMatrix().get("TCS").get("TCS"));
        
        // Return Calculations check
        // TCS return: (90-100)/100 = -10%
        // INFY return: (60-50)/50 = 20%
        // Portfolio return = 0.5*(-0.1) + 0.5*(0.2) = 0.05 = 5%
        assertEquals(new BigDecimal("5.00"), response.getPortfolioReturn());
    }
}
