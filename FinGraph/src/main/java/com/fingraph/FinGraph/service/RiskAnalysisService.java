package com.fingraph.FinGraph.service;

import com.fingraph.FinGraph.dao.HoldingDAO;
import com.fingraph.FinGraph.dao.PortfolioDAO;
import com.fingraph.FinGraph.dao.StockPriceDAO;
import com.fingraph.FinGraph.dto.RiskAnalysisResponse;
import com.fingraph.FinGraph.dto.RiskHoldingDTO;
import com.fingraph.FinGraph.dto.StockQuoteDTO;
import com.fingraph.FinGraph.entity.Holding;
import com.fingraph.FinGraph.entity.Portfolio;
import com.fingraph.FinGraph.entity.Stock;
import com.fingraph.FinGraph.entity.StockPrice;
import com.fingraph.FinGraph.entity.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class RiskAnalysisService {

    private final PortfolioDAO portfolioDAO;
    private final HoldingDAO holdingDAO;
    private final StockPriceDAO stockPriceDAO;
    private final CorrelationService correlationService;
    private final StockService stockService;

    @Value("${fingraph.risk-free-rate:0.05}")
    private double riskFreeRate;

    public RiskAnalysisService(PortfolioDAO portfolioDAO, HoldingDAO holdingDAO,
                               StockPriceDAO stockPriceDAO, CorrelationService correlationService,
                               StockService stockService) {
        this.portfolioDAO = portfolioDAO;
        this.holdingDAO = holdingDAO;
        this.stockPriceDAO = stockPriceDAO;
        this.correlationService = correlationService;
        this.stockService = stockService;
    }

    @Transactional(readOnly = true)
    public RiskAnalysisResponse analyzePortfolio(Long portfolioId, User user, String period) {
        // 1. Verify ownership
        Portfolio portfolio = portfolioDAO.findByIdAndUser(portfolioId, user)
                .orElseThrow(() -> new RuntimeException("Portfolio not found or unauthorized"));

        // 2. Get Holdings
        List<Holding> holdings = holdingDAO.findByPortfolioId(portfolioId);
        if (holdings == null || holdings.isEmpty()) {
            return RiskAnalysisResponse.builder()
                    .portfolioId(portfolioId)
                    .period(period)
                    .hasHoldings(false)
                    .message("Portfolio has no holdings to analyze.")
                    .build();
        }

        // 3. Current Prices & Total Value
        Map<String, Double> currentPrices = new HashMap<>();
        Map<String, Double> allocations = new HashMap<>();
        double totalPortfolioValue = 0.0;

        for (Holding holding : holdings) {
            String symbol = holding.getStock().getSymbol();
            StockQuoteDTO quote = stockService.getCurrentQuote(holding.getStock());
            double price = quote.getPrice();
            currentPrices.put(symbol, price);
            double holdingValue = holding.getQuantity() * price;
            allocations.put(symbol, holdingValue);
            totalPortfolioValue += holdingValue;
        }

        // Calculate Allocation %
        for (Map.Entry<String, Double> entry : allocations.entrySet()) {
            allocations.put(entry.getKey(), totalPortfolioValue > 0 ? entry.getValue() / totalPortfolioValue : 0.0);
        }

        // 4. Fetch Historical Data
        LocalDate startDate = getStartDateForPeriod(period);
        Map<String, Map<LocalDate, Double>> priceSeriesMap = new HashMap<>();
        for (Holding holding : holdings) {
            String symbol = holding.getStock().getSymbol();
            List<StockPrice> prices = stockPriceDAO.findByStockIdAndPriceDateGreaterThanEqualOrderByPriceDateAsc(
                    holding.getStock().getId(), startDate);
            
            Map<LocalDate, Double> pMap = new HashMap<>();
            for (StockPrice sp : prices) {
                pMap.put(sp.getPriceDate(), sp.getClosePrice());
            }
            priceSeriesMap.put(symbol, pMap);
        }

        // Find Common Dates
        Set<LocalDate> commonDates = null;
        for (String sym : priceSeriesMap.keySet()) {
            Set<LocalDate> dates = priceSeriesMap.get(sym).keySet();
            if (commonDates == null) {
                commonDates = new HashSet<>(dates);
            } else {
                commonDates.retainAll(dates);
            }
        }

        if (commonDates == null || commonDates.size() < 2) {
            return RiskAnalysisResponse.builder()
                    .portfolioId(portfolioId)
                    .period(period)
                    .hasHoldings(true)
                    .message("Insufficient historical data to analyze portfolio.")
                    .build();
        }

        List<LocalDate> sortedDates = new ArrayList<>(commonDates);
        Collections.sort(sortedDates);

        // 5. Asset Returns & Volatility
        Map<String, List<Double>> assetReturns = new HashMap<>();
        Map<String, Double> assetVolatility = new HashMap<>();
        Map<String, Double> assetTotalReturn = new HashMap<>();

        for (String sym : priceSeriesMap.keySet()) {
            List<Double> rets = new ArrayList<>();
            Map<LocalDate, Double> pMap = priceSeriesMap.get(sym);
            
            double firstPrice = pMap.get(sortedDates.get(0));
            double lastPrice = pMap.get(sortedDates.get(sortedDates.size() - 1));
            assetTotalReturn.put(sym, (lastPrice - firstPrice) / firstPrice);

            for (int i = 1; i < sortedDates.size(); i++) {
                double prev = pMap.get(sortedDates.get(i - 1));
                double curr = pMap.get(sortedDates.get(i));
                rets.add((curr - prev) / prev);
            }
            assetReturns.put(sym, rets);
            
            double stdDev = calculateStdDev(rets);
            // Annualize volatility
            assetVolatility.put(sym, stdDev * Math.sqrt(252));
        }

        // 6. Portfolio Return
        double portfolioTotalReturn = 0.0;
        for (String sym : assetTotalReturn.keySet()) {
            portfolioTotalReturn += allocations.get(sym) * assetTotalReturn.get(sym);
        }

        // 7. Portfolio Volatility & Daily Returns
        List<Double> portfolioDailyReturns = new ArrayList<>();
        for (int i = 0; i < sortedDates.size() - 1; i++) {
            double dailyRet = 0.0;
            for (String sym : assetReturns.keySet()) {
                dailyRet += allocations.get(sym) * assetReturns.get(sym).get(i);
            }
            portfolioDailyReturns.add(dailyRet);
        }
        
        double portStdDev = calculateStdDev(portfolioDailyReturns);
        double portfolioVolatility = portStdDev * Math.sqrt(252);

        // 8. Maximum Drawdown
        double maxDrawdown = 0.0;
        double runningPeak = 100.0;
        double currentValue = 100.0;
        
        for (double dRet : portfolioDailyReturns) {
            currentValue = currentValue * (1 + dRet);
            if (currentValue > runningPeak) {
                runningPeak = currentValue;
            }
            double drawdown = (currentValue - runningPeak) / runningPeak;
            if (drawdown < maxDrawdown) {
                maxDrawdown = drawdown;
            }
        }

        // 9. Sharpe Ratio
        // Using Annualized Return? If 1Y, totalReturn is annualized.
        // Let's assume period scales or just use totalReturn.
        double sharpeRatio = portfolioVolatility > 0 ? 
                (portfolioTotalReturn - riskFreeRate) / portfolioVolatility : 0.0;

        // 10. Correlation Matrix (reuse service)
        Map<String, Map<String, Double>> correlationMatrix = correlationService.calculateCorrelationMatrix(priceSeriesMap);

        // Build Response
        List<RiskHoldingDTO> holdingDTOs = holdings.stream().map(h -> {
            String sym = h.getStock().getSymbol();
            return RiskHoldingDTO.builder()
                    .symbol(sym)
                    .allocation(roundToTwo(allocations.get(sym) * 100)) // percentage
                    .volatility(roundToTwo(assetVolatility.get(sym) * 100)) // percentage
                    .dataAvailable(true)
                    .build();
        }).collect(Collectors.toList());

        return RiskAnalysisResponse.builder()
                .portfolioId(portfolioId)
                .period(period)
                .hasHoldings(true)
                .message("Success")
                .portfolioReturn(roundToTwo(portfolioTotalReturn * 100))
                .portfolioVolatility(roundToTwo(portfolioVolatility * 100))
                .maximumDrawdown(roundToTwo(maxDrawdown * 100))
                .sharpeRatio(roundToTwo(sharpeRatio))
                .holdings(holdingDTOs)
                .correlationMatrix(correlationMatrix)
                .build();
    }

    private LocalDate getStartDateForPeriod(String period) {
        LocalDate now = LocalDate.now();
        if (period == null) return now.minusYears(1);
        switch (period.toUpperCase()) {
            case "1M": return now.minusMonths(1);
            case "3M": return now.minusMonths(3);
            case "6M": return now.minusMonths(6);
            case "1Y": return now.minusYears(1);
            case "3Y": return now.minusYears(3);
            case "5Y": return now.minusYears(5);
            default: return now.minusYears(1);
        }
    }

    private double calculateStdDev(List<Double> returns) {
        if (returns == null || returns.isEmpty()) return 0.0;
        double mean = returns.stream().mapToDouble(Double::doubleValue).average().orElse(0.0);
        double variance = returns.stream()
                .mapToDouble(r -> Math.pow(r - mean, 2))
                .average().orElse(0.0);
        return Math.sqrt(variance);
    }

    private BigDecimal roundToTwo(double value) {
        if (Double.isNaN(value) || Double.isInfinite(value)) return BigDecimal.ZERO;
        return BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP);
    }
}
