package com.fingraph.FinGraph.service;

import com.fingraph.FinGraph.dao.HoldingDAO;
import com.fingraph.FinGraph.dao.PortfolioDAO;
import com.fingraph.FinGraph.dao.StockDAO;
import com.fingraph.FinGraph.dao.TransactionDAO;
import com.fingraph.FinGraph.dto.CreatePortfolioRequest;
import com.fingraph.FinGraph.dto.PortfolioResponse;
import com.fingraph.FinGraph.dto.TradeRequest;
import com.fingraph.FinGraph.entity.Holding;
import com.fingraph.FinGraph.entity.Portfolio;
import com.fingraph.FinGraph.entity.Stock;
import com.fingraph.FinGraph.entity.Transaction;
import com.fingraph.FinGraph.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.security.access.AccessDeniedException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class PortfolioServiceTest {

    @Mock
    private PortfolioDAO portfolioDAO;

    @Mock
    private HoldingDAO holdingDAO;

    @Mock
    private TransactionDAO transactionDAO;

    @Mock
    private StockDAO stockDAO;

    @InjectMocks
    private PortfolioService portfolioService;

    private User testUser;
    private Portfolio testPortfolio;
    private Stock testStock;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);

        testUser = new User();
        testUser.setUserId(1L);

        testPortfolio = new Portfolio();
        testPortfolio.setId(10L);
        testPortfolio.setUser(testUser);
        testPortfolio.setName("Test Portfolio");
        testPortfolio.setCashBalance(new BigDecimal("10000.00"));

        testStock = new Stock();
        testStock.setId(100L);
        testStock.setSymbol("TCS");
    }

    @Test
    void testCreatePortfolio() {
        CreatePortfolioRequest request = new CreatePortfolioRequest();
        request.setName("My Port");
        request.setInitialCash(new BigDecimal("5000"));

        when(portfolioDAO.save(any(Portfolio.class))).thenAnswer(i -> {
            Portfolio p = i.getArgument(0);
            p.setId(11L);
            return p;
        });

        PortfolioResponse response = portfolioService.createPortfolio(testUser, request);

        assertNotNull(response);
        assertEquals(11L, response.getId());
        assertEquals("My Port", response.getName());
        assertEquals(new BigDecimal("5000"), response.getCashBalance());
    }

    @Test
    void testBuyStock_Success() {
        TradeRequest req = new TradeRequest();
        req.setSymbol("TCS");
        req.setQuantity(10);
        req.setPrice(new BigDecimal("3000"));

        when(portfolioDAO.findByIdAndUser(10L, testUser)).thenReturn(Optional.of(testPortfolio));
        when(stockDAO.findBySymbol("TCS")).thenReturn(Optional.of(testStock));
        when(holdingDAO.findByPortfolioIdAndStockId(10L, 100L)).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class, () -> {
            portfolioService.buyStock(10L, testUser, req);
        });
    }

    @Test
    void testBuyStock_InsufficientCash() {
        TradeRequest req = new TradeRequest();
        req.setSymbol("TCS");
        req.setQuantity(10);
        req.setPrice(new BigDecimal("3000.00"));

        when(portfolioDAO.findByIdAndUser(10L, testUser)).thenReturn(Optional.of(testPortfolio));
        when(stockDAO.findBySymbol("TCS")).thenReturn(Optional.of(testStock));

        assertThrows(IllegalArgumentException.class, () -> {
            portfolioService.buyStock(10L, testUser, req);
        });
    }
    
    @Test
    void testBuyStock_Successful() {
        testPortfolio.setCashBalance(new BigDecimal("50000.00"));
        
        TradeRequest req = new TradeRequest();
        req.setSymbol("TCS");
        req.setQuantity(10);
        req.setPrice(new BigDecimal("3000.00"));

        when(portfolioDAO.findByIdAndUser(10L, testUser)).thenReturn(Optional.of(testPortfolio));
        when(stockDAO.findBySymbol("TCS")).thenReturn(Optional.of(testStock));
        when(holdingDAO.findByPortfolioIdAndStockId(10L, 100L)).thenReturn(Optional.empty());

        portfolioService.buyStock(10L, testUser, req);
        
        assertEquals(new BigDecimal("20000.00"), testPortfolio.getCashBalance());
        verify(portfolioDAO, times(1)).save(testPortfolio);
        verify(holdingDAO, times(1)).save(any(Holding.class));
        verify(transactionDAO, times(1)).save(any(Transaction.class));
    }

    @Test
    void testBuyStock_ExistingHolding() {
        testPortfolio.setCashBalance(new BigDecimal("50000.00"));
        
        Holding existing = new Holding();
        existing.setPortfolio(testPortfolio);
        existing.setStock(testStock);
        existing.setQuantity(10);
        existing.setAverageBuyPrice(new BigDecimal("3000.00"));

        TradeRequest req = new TradeRequest();
        req.setSymbol("TCS");
        req.setQuantity(5);
        req.setPrice(new BigDecimal("3200.00"));

        when(portfolioDAO.findByIdAndUser(10L, testUser)).thenReturn(Optional.of(testPortfolio));
        when(stockDAO.findBySymbol("TCS")).thenReturn(Optional.of(testStock));
        when(holdingDAO.findByPortfolioIdAndStockId(10L, 100L)).thenReturn(Optional.of(existing));

        portfolioService.buyStock(10L, testUser, req);

        assertEquals(15, existing.getQuantity());
        assertEquals(new BigDecimal("3066.6667"), existing.getAverageBuyPrice());
    }

    @Test
    void testSellStock_Success() {
        Holding existing = new Holding();
        existing.setPortfolio(testPortfolio);
        existing.setStock(testStock);
        existing.setQuantity(15);
        existing.setAverageBuyPrice(new BigDecimal("3066.6667"));

        TradeRequest req = new TradeRequest();
        req.setSymbol("TCS");
        req.setQuantity(5);
        req.setPrice(new BigDecimal("3500.00"));

        when(portfolioDAO.findByIdAndUser(10L, testUser)).thenReturn(Optional.of(testPortfolio));
        when(stockDAO.findBySymbol("TCS")).thenReturn(Optional.of(testStock));
        when(holdingDAO.findByPortfolioIdAndStockId(10L, 100L)).thenReturn(Optional.of(existing));

        portfolioService.sellStock(10L, testUser, req);

        // Cash was 10000, 5 * 3500 = 17500 => 27500
        assertEquals(new BigDecimal("27500.00"), testPortfolio.getCashBalance());
        assertEquals(10, existing.getQuantity());
        verify(transactionDAO, times(1)).save(any(Transaction.class));
    }
    
    @Test
    void testSellStock_MoreThanOwned() {
        Holding existing = new Holding();
        existing.setQuantity(10);

        TradeRequest req = new TradeRequest();
        req.setSymbol("TCS");
        req.setQuantity(15);
        req.setPrice(new BigDecimal("3500.00"));

        when(portfolioDAO.findByIdAndUser(10L, testUser)).thenReturn(Optional.of(testPortfolio));
        when(stockDAO.findBySymbol("TCS")).thenReturn(Optional.of(testStock));
        when(holdingDAO.findByPortfolioIdAndStockId(10L, 100L)).thenReturn(Optional.of(existing));

        assertThrows(IllegalArgumentException.class, () -> {
            portfolioService.sellStock(10L, testUser, req);
        });
    }

    @Test
    void testUnauthorizedPortfolio() {
        when(portfolioDAO.findByIdAndUser(10L, testUser)).thenReturn(Optional.empty());
        
        TradeRequest req = new TradeRequest();
        req.setSymbol("TCS");
        req.setQuantity(10);
        req.setPrice(new BigDecimal("3000.00"));

        assertThrows(AccessDeniedException.class, () -> {
            portfolioService.buyStock(10L, testUser, req);
        });
    }
}
