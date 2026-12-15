package com.fingraph.FinGraph.service;

import com.fingraph.FinGraph.dao.HoldingDAO;
import com.fingraph.FinGraph.dao.PortfolioDAO;
import com.fingraph.FinGraph.dao.StockDAO;
import com.fingraph.FinGraph.dao.TransactionDAO;
import com.fingraph.FinGraph.dto.*;
import com.fingraph.FinGraph.entity.Holding;
import com.fingraph.FinGraph.entity.Portfolio;
import com.fingraph.FinGraph.entity.Stock;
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

    @Transactional
    public PortfolioResponse createPortfolio(User user, CreatePortfolioRequest request) {
        Portfolio portfolio = Portfolio.builder()
                .user(user)
                .name(request.getName())
                .cashBalance(request.getInitialCash())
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
        
        Stock stock = stockDAO.findBySymbol(request.getSymbol())
                .orElseThrow(() -> new IllegalArgumentException("Stock not found"));

        BigDecimal totalAmount = request.getPrice().multiply(BigDecimal.valueOf(request.getQuantity()));

        if (portfolio.getCashBalance().compareTo(totalAmount) < 0) {
            throw new IllegalArgumentException("Insufficient cash");
        }

        // Reduce cash
        portfolio.setCashBalance(portfolio.getCashBalance().subtract(totalAmount));
        portfolioDAO.save(portfolio);

        // Update holding
        Holding holding = holdingDAO.findByPortfolioIdAndStockId(portfolioId, stock.getId())
                .orElse(null);

        if (holding == null) {
            holding = Holding.builder()
                    .portfolio(portfolio)
                    .stock(stock)
                    .quantity(request.getQuantity())
                    .averageBuyPrice(request.getPrice())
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

        // Create transaction
        Transaction transaction = Transaction.builder()
                .portfolio(portfolio)
                .stock(stock)
                .type("BUY")
                .quantity(request.getQuantity())
                .price(request.getPrice())
                .totalAmount(totalAmount)
                .build();
        transactionDAO.save(transaction);
    }

    @Transactional
    public void sellStock(Long portfolioId, User user, TradeRequest request) {
        Portfolio portfolio = getPortfolioAndVerifyOwner(portfolioId, user);
        
        Stock stock = stockDAO.findBySymbol(request.getSymbol())
                .orElseThrow(() -> new IllegalArgumentException("Stock not found"));

        Holding holding = holdingDAO.findByPortfolioIdAndStockId(portfolioId, stock.getId())
                .orElseThrow(() -> new IllegalArgumentException("Holding not found"));

        if (holding.getQuantity() < request.getQuantity()) {
            throw new IllegalArgumentException("Insufficient quantity to sell");
        }

        BigDecimal totalAmount = request.getPrice().multiply(BigDecimal.valueOf(request.getQuantity()));

        // Increase cash
        portfolio.setCashBalance(portfolio.getCashBalance().add(totalAmount));
        portfolioDAO.save(portfolio);

        // Reduce holding
        int newQuantity = holding.getQuantity() - request.getQuantity();
        if (newQuantity == 0) {
            holdingDAO.delete(holding);
        } else {
            holding.setQuantity(newQuantity);
            holdingDAO.save(holding);
        }

        // Create transaction
        Transaction transaction = Transaction.builder()
                .portfolio(portfolio)
                .stock(stock)
                .type("SELL")
                .quantity(request.getQuantity())
                .price(request.getPrice())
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

    private Portfolio getPortfolioAndVerifyOwner(Long portfolioId, User user) {
        Portfolio portfolio = portfolioDAO.findByIdAndUser(portfolioId, user)
                .orElseThrow(() -> new org.springframework.security.access.AccessDeniedException("Portfolio not found or unauthorized"));
        return portfolio;
    }

    private PortfolioResponse mapToPortfolioResponse(Portfolio portfolio) {
        List<PortfolioHoldingResponse> holdings = holdingDAO.findByPortfolioId(portfolio.getId())
                .stream()
                .map(this::mapToHoldingResponse)
                .collect(Collectors.toList());

        return PortfolioResponse.builder()
                .id(portfolio.getId())
                .name(portfolio.getName())
                .cashBalance(portfolio.getCashBalance())
                .holdings(holdings)
                .build();
    }

    private PortfolioHoldingResponse mapToHoldingResponse(Holding holding) {
        return PortfolioHoldingResponse.builder()
                .symbol(holding.getStock().getSymbol())
                .name(holding.getStock().getCompanyName())
                .quantity(holding.getQuantity())
                .averageBuyPrice(holding.getAverageBuyPrice())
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
