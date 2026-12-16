package com.fingraph.FinGraph.service;

import com.fingraph.FinGraph.dao.HoldingDAO;
import com.fingraph.FinGraph.dao.PortfolioDAO;
import com.fingraph.FinGraph.dao.StockDAO;
import com.fingraph.FinGraph.dao.StockPriceDAO;
import com.fingraph.FinGraph.dao.TransactionDAO;
import com.fingraph.FinGraph.dto.*;
import com.fingraph.FinGraph.entity.Holding;
import com.fingraph.FinGraph.entity.Portfolio;
import com.fingraph.FinGraph.entity.Stock;
import com.fingraph.FinGraph.entity.StockPrice;
import com.fingraph.FinGraph.entity.Transaction;
import com.fingraph.FinGraph.entity.User;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class PortfolioService {

    @Autowired
    private PortfolioDAO portfolioDAO;

    @Autowired
    private HoldingDAO holdingDAO;

    @Autowired
    private TransactionDAO transactionDAO;

    @Autowired
    private StockDAO stockDAO;

    @Autowired
    private StockPriceDAO stockPriceDAO;

    @Transactional
    public PortfolioResponse createPortfolio(User user, CreatePortfolioRequest request) {
        Portfolio portfolio = Portfolio.builder()
                .user(user)
                .name(request.getName())
                .initialCapital(request.getInitialCash())
                .cashBalance(request.getInitialCash())
                .realizedPnl(BigDecimal.ZERO)
                .build();

        portfolio = portfolioDAO.save(portfolio);
        return mapToPortfolioResponse(portfolio);
    }

    public List<PortfolioResponse> getPortfolios(User user) {
        return portfolioDAO.findByUser(user).stream()
                .map(this::mapToPortfolioResponse)
                .collect(Collectors.toList());
    }

    public PortfolioResponse getPortfolio(Long portfolioId, User user) {
        Portfolio portfolio = getPortfolioAndVerifyOwner(portfolioId, user);
        return mapToPortfolioResponse(portfolio);
    }

    @Transactional
    public void buyStock(Long portfolioId, User user, TradeRequest request) {
        Portfolio portfolio = getPortfolioAndVerifyOwner(portfolioId, user);
        Stock stock = resolveStock(request.getSymbol());
        BigDecimal executionPrice = resolveServerEodPrice(stock);

        BigDecimal totalAmount = executionPrice.multiply(BigDecimal.valueOf(request.getQuantity()))
                .setScale(4, RoundingMode.HALF_UP);

        if (portfolio.getCashBalance().compareTo(totalAmount) < 0) {
            throw new IllegalArgumentException("Insufficient cash");
        }

        portfolio.setCashBalance(portfolio.getCashBalance().subtract(totalAmount));
        portfolioDAO.save(portfolio);

        Holding holding = holdingDAO.findByPortfolioIdAndStockId(portfolioId, stock.getId())
                .orElse(null);

        if (holding == null) {
            holding = Holding.builder()
                    .portfolio(portfolio)
                    .stock(stock)
                    .quantity(request.getQuantity())
                    .averageBuyPrice(executionPrice)
                    .build();
        } else {
            Integer existingQuantity = holding.getQuantity();
            BigDecimal existingAvgPrice = holding.getAverageBuyPrice();

            Integer newQuantity = existingQuantity + request.getQuantity();

            BigDecimal existingTotalValue = existingAvgPrice.multiply(BigDecimal.valueOf(existingQuantity));
            BigDecimal newTotalValue = existingTotalValue.add(totalAmount);

            BigDecimal newAvgPrice = newTotalValue.divide(BigDecimal.valueOf(newQuantity), 4, RoundingMode.HALF_UP);

            holding.setQuantity(newQuantity);
            holding.setAverageBuyPrice(newAvgPrice);
        }
        holdingDAO.save(holding);

        Transaction transaction = Transaction.builder()
                .portfolio(portfolio)
                .stock(stock)
                .type("BUY")
                .quantity(request.getQuantity())
                .price(executionPrice)
                .totalAmount(totalAmount)
                .build();
        transactionDAO.save(transaction);
    }

    @Transactional
    public void sellStock(Long portfolioId, User user, TradeRequest request) {
        Portfolio portfolio = getPortfolioAndVerifyOwner(portfolioId, user);
        Stock stock = resolveStock(request.getSymbol());

        Holding holding = holdingDAO.findByPortfolioIdAndStockId(portfolioId, stock.getId())
                .orElseThrow(() -> new IllegalArgumentException("Holding not found"));

        if (holding.getQuantity() < request.getQuantity()) {
            throw new IllegalArgumentException("Insufficient quantity to sell");
        }

        BigDecimal executionPrice = resolveServerEodPrice(stock);
        BigDecimal totalAmount = executionPrice.multiply(BigDecimal.valueOf(request.getQuantity()))
                .setScale(4, RoundingMode.HALF_UP);

        // Realized P&L = (sell price - average cost) * sold quantity
        BigDecimal realizedOnTrade = executionPrice.subtract(holding.getAverageBuyPrice())
                .multiply(BigDecimal.valueOf(request.getQuantity()))
                .setScale(4, RoundingMode.HALF_UP);
        BigDecimal existingRealized = portfolio.getRealizedPnl() != null ? portfolio.getRealizedPnl() : BigDecimal.ZERO;
        portfolio.setRealizedPnl(existingRealized.add(realizedOnTrade));

        portfolio.setCashBalance(portfolio.getCashBalance().add(totalAmount));
        portfolioDAO.save(portfolio);

        int newQuantity = holding.getQuantity() - request.getQuantity();
        if (newQuantity == 0) {
            holdingDAO.delete(holding);
        } else {
            holding.setQuantity(newQuantity);
            holdingDAO.save(holding);
        }

        Transaction transaction = Transaction.builder()
                .portfolio(portfolio)
                .stock(stock)
                .type("SELL")
                .quantity(request.getQuantity())
                .price(executionPrice)
                .totalAmount(totalAmount)
                .build();
        transactionDAO.save(transaction);
    }

    public List<PortfolioHoldingResponse> getHoldings(Long portfolioId, User user) {
        Portfolio portfolio = getPortfolioAndVerifyOwner(portfolioId, user);

        return holdingDAO.findByPortfolioId(portfolio.getId()).stream()
                .map(this::mapToHoldingResponse)
                .collect(Collectors.toList());
    }

    public List<PortfolioTransactionResponse> getTransactions(Long portfolioId, User user) {
        Portfolio portfolio = getPortfolioAndVerifyOwner(portfolioId, user);

        return transactionDAO.findByPortfolioIdOrderByCreatedAtDesc(portfolio.getId()).stream()
                .map(this::mapToTransactionResponse)
                .collect(Collectors.toList());
    }

    private Stock resolveStock(String rawSymbol) {
        if (rawSymbol == null || rawSymbol.isBlank()) {
            throw new IllegalArgumentException("Stock symbol is required");
        }
        String normalized = rawSymbol.trim().toUpperCase();
        if (normalized.endsWith(".BSE")) {
            normalized = normalized.substring(0, normalized.length() - 4);
        } else if (normalized.endsWith(".NS")) {
            normalized = normalized.substring(0, normalized.length() - 3);
        }
        return stockDAO.findBySymbol(normalized)
                .orElseThrow(() -> new IllegalArgumentException("Stock not found in NIFTY 50 universe"));
    }

    private BigDecimal resolveServerEodPrice(Stock stock) {
        List<StockPrice> latestPrices = stockPriceDAO.findTop2ByStockIdOrderByPriceDateDesc(stock.getId());
        if (latestPrices == null || latestPrices.isEmpty() || latestPrices.get(0).getClosePrice() == null) {
            throw new IllegalArgumentException("No EOD price available for " + stock.getSymbol());
        }
        return BigDecimal.valueOf(latestPrices.get(0).getClosePrice()).setScale(4, RoundingMode.HALF_UP);
    }

    private Portfolio getPortfolioAndVerifyOwner(Long portfolioId, User user) {
        return portfolioDAO.findByIdAndUser(portfolioId, user)
                .orElseThrow(() -> new org.springframework.security.access.AccessDeniedException("Portfolio not found or unauthorized"));
    }

    private PortfolioResponse mapToPortfolioResponse(Portfolio portfolio) {
        List<PortfolioHoldingResponse> holdings = holdingDAO.findByPortfolioId(portfolio.getId())
                .stream()
                .map(this::mapToHoldingResponse)
                .collect(Collectors.toList());

        BigDecimal investedAmount = holdings.stream()
                .map(PortfolioHoldingResponse::getInvestedValue)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal holdingsMarketValue = holdings.stream()
                .map(PortfolioHoldingResponse::getMarketValue)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal unrealizedPnl = holdings.stream()
                .map(PortfolioHoldingResponse::getUnrealizedPnl)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal realizedPnl = portfolio.getRealizedPnl() != null ? portfolio.getRealizedPnl() : BigDecimal.ZERO;
        BigDecimal totalPnl = unrealizedPnl.add(realizedPnl);
        BigDecimal totalValue = portfolio.getCashBalance().add(holdingsMarketValue);
        BigDecimal initialCapital = portfolio.getInitialCapital() != null
                ? portfolio.getInitialCapital()
                : portfolio.getCashBalance().add(investedAmount).subtract(realizedPnl);

        return PortfolioResponse.builder()
                .id(portfolio.getId())
                .name(portfolio.getName())
                .initialCapital(initialCapital)
                .cashBalance(portfolio.getCashBalance())
                .investedAmount(investedAmount)
                .holdingsMarketValue(holdingsMarketValue)
                .totalValue(totalValue)
                .unrealizedPnl(unrealizedPnl)
                .realizedPnl(realizedPnl)
                .totalPnl(totalPnl)
                .holdings(holdings)
                .build();
    }

    private PortfolioHoldingResponse mapToHoldingResponse(Holding holding) {
        Stock stock = holding.getStock();
        List<StockPrice> latestPrices = stockPriceDAO.findTop2ByStockIdOrderByPriceDateDesc(stock.getId());

        BigDecimal currentPrice = holding.getAverageBuyPrice();
        String latestDay = null;
        if (latestPrices != null && !latestPrices.isEmpty() && latestPrices.get(0).getClosePrice() != null) {
            currentPrice = BigDecimal.valueOf(latestPrices.get(0).getClosePrice()).setScale(4, RoundingMode.HALF_UP);
            if (latestPrices.get(0).getPriceDate() != null) {
                latestDay = latestPrices.get(0).getPriceDate().toString();
            }
        }

        BigDecimal qty = BigDecimal.valueOf(holding.getQuantity());
        BigDecimal investedValue = holding.getAverageBuyPrice().multiply(qty).setScale(4, RoundingMode.HALF_UP);
        BigDecimal marketValue = currentPrice.multiply(qty).setScale(4, RoundingMode.HALF_UP);
        BigDecimal unrealizedPnl = marketValue.subtract(investedValue).setScale(4, RoundingMode.HALF_UP);
        BigDecimal unrealizedPnlPercent = investedValue.compareTo(BigDecimal.ZERO) > 0
                ? unrealizedPnl.divide(investedValue, 6, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(100))
                        .setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        return PortfolioHoldingResponse.builder()
                .symbol(stock.getSymbol())
                .name(stock.getCompanyName())
                .sector(stock.getSector())
                .quantity(holding.getQuantity())
                .averageBuyPrice(holding.getAverageBuyPrice())
                .currentPrice(currentPrice)
                .investedValue(investedValue)
                .marketValue(marketValue)
                .unrealizedPnl(unrealizedPnl)
                .unrealizedPnlPercent(unrealizedPnlPercent)
                .latestTradingDay(latestDay)
                .build();
    }

    private PortfolioTransactionResponse mapToTransactionResponse(Transaction transaction) {
        return PortfolioTransactionResponse.builder()
                .id(transaction.getId())
                .symbol(transaction.getStock().getSymbol())
                .type(transaction.getType())
                .quantity(transaction.getQuantity())
                .price(transaction.getPrice())
                .totalAmount(transaction.getTotalAmount())
                .createdAt(transaction.getCreatedAt())
                .build();
    }
}
