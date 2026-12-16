package com.fingraph.FinGraph.service;

import com.fingraph.FinGraph.dao.HoldingDAO;
import com.fingraph.FinGraph.dao.PortfolioDAO;
import com.fingraph.FinGraph.dao.StockDAO;
import com.fingraph.FinGraph.dao.StockPriceDAO;
import com.fingraph.FinGraph.dao.TransactionDAO;
import com.fingraph.FinGraph.dto.CreatePortfolioRequest;
import com.fingraph.FinGraph.dto.PortfolioResponse;
import com.fingraph.FinGraph.dto.TradeRequest;
import com.fingraph.FinGraph.entity.Holding;
import com.fingraph.FinGraph.entity.Portfolio;
import com.fingraph.FinGraph.entity.Stock;
import com.fingraph.FinGraph.entity.StockPrice;
import com.fingraph.FinGraph.entity.Transaction;
import com.fingraph.FinGraph.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.security.access.AccessDeniedException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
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

    @Mock
    private StockPriceDAO stockPriceDAO;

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
        testPortfolio.setInitialCapital(new BigDecimal("10000.0000"));
        testPortfolio.setCashBalance(new BigDecimal("10000.0000"));
        testPortfolio.setRealizedPnl(BigDecimal.ZERO);

        testStock = new Stock();
        testStock.setId(100L);
        testStock.setSymbol("TCS");
        testStock.setCompanyName("Tata Consultancy Services Ltd.");
        testStock.setSector("Information Technology");
    }

    private void mockEodPrice(double closePrice) {
        StockPrice sp = StockPrice.builder()
                .stock(testStock)
                .priceDate(LocalDate.of(2026, 12, 15))
                .closePrice(closePrice)
                .build();
        when(stockPriceDAO.findTop2ByStockIdOrderByPriceDateDesc(100L)).thenReturn(List.of(sp));
    }

    @Test
    void testCreatePortfolioStoresInitialCapital() {
        CreatePortfolioRequest request = new CreatePortfolioRequest();
        request.setName("My Port");
        request.setInitialCash(new BigDecimal("100000"));

        when(portfolioDAO.save(any(Portfolio.class))).thenAnswer(i -> {
            Portfolio p = i.getArgument(0);
            p.setId(11L);
            return p;
        });

        PortfolioResponse response = portfolioService.createPortfolio(testUser, request);

        assertNotNull(response);
        assertEquals(11L, response.getId());
        assertEquals("My Port", response.getName());
        assertEquals(new BigDecimal("100000"), response.getInitialCapital());
        assertEquals(new BigDecimal("100000"), response.getCashBalance());
        assertEquals(BigDecimal.ZERO, response.getRealizedPnl());
    }

    @Test
    void testBuyStock_InsufficientCash() {
        TradeRequest req = new TradeRequest();
        req.setSymbol("TCS");
        req.setQuantity(10);
        // Client tries to spoof price = 1, server must enforce EOD price = 3000
        req.setPrice(new BigDecimal("1.00"));

        when(portfolioDAO.findByIdAndUser(10L, testUser)).thenReturn(Optional.of(testPortfolio));
        when(stockDAO.findBySymbol("TCS")).thenReturn(Optional.of(testStock));
        mockEodPrice(3000.0);

        assertThrows(IllegalArgumentException.class, () -> portfolioService.buyStock(10L, testUser, req));
    }

    @Test
    void testBuyStock_ServerEnforcesEodPriceOverClientPrice() {
        testPortfolio.setCashBalance(new BigDecimal("50000.0000"));

        TradeRequest req = new TradeRequest();
        req.setSymbol("TCS");
        req.setQuantity(10);
        req.setPrice(new BigDecimal("1.00")); // Tampered client price must be ignored

        when(portfolioDAO.findByIdAndUser(10L, testUser)).thenReturn(Optional.of(testPortfolio));
        when(stockDAO.findBySymbol("TCS")).thenReturn(Optional.of(testStock));
        when(holdingDAO.findByPortfolioIdAndStockId(10L, 100L)).thenReturn(Optional.empty());
        mockEodPrice(3000.0);

        portfolioService.buyStock(10L, testUser, req);

        assertEquals(new BigDecimal("20000.0000"), testPortfolio.getCashBalance());
        ArgumentCaptor<Transaction> txCaptor = ArgumentCaptor.forClass(Transaction.class);
        verify(transactionDAO).save(txCaptor.capture());
        assertEquals(new BigDecimal("3000.0000"), txCaptor.getValue().getPrice());
        assertEquals(new BigDecimal("30000.0000"), txCaptor.getValue().getTotalAmount());
    }

    @Test
    void testBuyStock_ExistingHoldingAverageCost() {
        testPortfolio.setCashBalance(new BigDecimal("50000.0000"));

        Holding existing = new Holding();
        existing.setPortfolio(testPortfolio);
        existing.setStock(testStock);
        existing.setQuantity(10);
        existing.setAverageBuyPrice(new BigDecimal("3000.0000"));

        TradeRequest req = new TradeRequest();
        req.setSymbol("TCS");
        req.setQuantity(5);

        when(portfolioDAO.findByIdAndUser(10L, testUser)).thenReturn(Optional.of(testPortfolio));
        when(stockDAO.findBySymbol("TCS")).thenReturn(Optional.of(testStock));
        when(holdingDAO.findByPortfolioIdAndStockId(10L, 100L)).thenReturn(Optional.of(existing));
        mockEodPrice(3200.0);

        portfolioService.buyStock(10L, testUser, req);

        assertEquals(15, existing.getQuantity());
        assertEquals(new BigDecimal("3066.6667"), existing.getAverageBuyPrice());
    }

    @Test
    void testSellStock_TracksRealizedPnl() {
        Holding existing = new Holding();
        existing.setPortfolio(testPortfolio);
        existing.setStock(testStock);
        existing.setQuantity(15);
        existing.setAverageBuyPrice(new BigDecimal("3000.0000"));

        TradeRequest req = new TradeRequest();
        req.setSymbol("TCS");
        req.setQuantity(5);
        req.setPrice(new BigDecimal("9999.00")); // Ignored by server

        when(portfolioDAO.findByIdAndUser(10L, testUser)).thenReturn(Optional.of(testPortfolio));
        when(stockDAO.findBySymbol("TCS")).thenReturn(Optional.of(testStock));
        when(holdingDAO.findByPortfolioIdAndStockId(10L, 100L)).thenReturn(Optional.of(existing));
        mockEodPrice(3500.0);

        portfolioService.sellStock(10L, testUser, req);

        // Cash was 10000 + 5 * 3500 = 27500; Realized P&L = 5 * (3500 - 3000) = 2500
        assertEquals(new BigDecimal("27500.0000"), testPortfolio.getCashBalance());
        assertEquals(new BigDecimal("2500.0000"), testPortfolio.getRealizedPnl());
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

        when(portfolioDAO.findByIdAndUser(10L, testUser)).thenReturn(Optional.of(testPortfolio));
        when(stockDAO.findBySymbol("TCS")).thenReturn(Optional.of(testStock));
        when(holdingDAO.findByPortfolioIdAndStockId(10L, 100L)).thenReturn(Optional.of(existing));

        assertThrows(IllegalArgumentException.class, () -> portfolioService.sellStock(10L, testUser, req));
    }

    @Test
    void testBuyUnknownStockFails() {
        TradeRequest req = new TradeRequest();
        req.setSymbol("UNKNOWN");
        req.setQuantity(1);

        when(portfolioDAO.findByIdAndUser(10L, testUser)).thenReturn(Optional.of(testPortfolio));
        when(stockDAO.findBySymbol("UNKNOWN")).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class, () -> portfolioService.buyStock(10L, testUser, req));
    }

    @Test
    void testUnauthorizedPortfolio() {
        when(portfolioDAO.findByIdAndUser(10L, testUser)).thenReturn(Optional.empty());

        TradeRequest req = new TradeRequest();
        req.setSymbol("TCS");
        req.setQuantity(10);

        assertThrows(AccessDeniedException.class, () -> portfolioService.buyStock(10L, testUser, req));
    }
}
