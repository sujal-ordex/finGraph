package com.fingraph.FinGraph.service;

import com.fingraph.FinGraph.dao.StockDAO;
import com.fingraph.FinGraph.dao.StockPriceDAO;
import com.fingraph.FinGraph.dto.StockCompareInfoDTO;
import com.fingraph.FinGraph.dto.StockCompareResponseDTO;
import com.fingraph.FinGraph.entity.Stock;
import com.fingraph.FinGraph.entity.StockPrice;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class StockCompareService {

    private final StockDAO stockDAO;
    private final StockPriceDAO stockPriceDAO;
    private final CorrelationService correlationService;

    public StockCompareService(StockDAO stockDAO, StockPriceDAO stockPriceDAO, CorrelationService correlationService) {
        this.stockDAO = stockDAO;
        this.stockPriceDAO = stockPriceDAO;
        this.correlationService = correlationService;
    }

    @Transactional(readOnly = true)
    public StockCompareResponseDTO compareStocks(List<String> symbols, String period) {
        if (symbols == null || symbols.size() < 2 || symbols.size() > 4) {
            throw new IllegalArgumentException("Must provide between 2 and 4 stocks for comparison.");
        }

        Set<String> uniqueSymbols = new LinkedHashSet<>();
        for (String symbol : symbols) {
            if (symbol == null || symbol.trim().isEmpty()) {
                throw new IllegalArgumentException("Symbols cannot be empty.");
            }
            String cleaned = symbol.trim().toUpperCase();
            if (cleaned.endsWith(".BSE")) cleaned = cleaned.substring(0, cleaned.length() - 4);
            else if (cleaned.endsWith(".NS")) cleaned = cleaned.substring(0, cleaned.length() - 3);

            if (!uniqueSymbols.add(cleaned)) {
                throw new IllegalArgumentException("Duplicate symbols are not allowed: " + symbol);
            }
        }

        LocalDate now = LocalDate.now();
        LocalDate startDate = calculateStartDate(period, now);
        LocalDate oneYearAgo = now.minusYears(1);

        List<StockCompareInfoDTO> stocksInfo = new ArrayList<>();
        Map<String, Map<LocalDate, Double>> priceSeriesMap = new HashMap<>();

        for (String sym : uniqueSymbols) {
            Stock stock = stockDAO.findBySymbol(sym)
                    .orElseGet(() -> stockDAO.findByProviderSymbol(sym).orElse(null));
            if (stock == null) {
                throw new IllegalArgumentException("Stock not found in database: " + sym);
            }

            List<StockPrice> yearData = stockPriceDAO.findByStockIdAndPriceDateGreaterThanEqualOrderByPriceDateAsc(stock.getId(), oneYearAgo);
            List<StockPrice> periodData = stockPriceDAO.findByStockIdAndPriceDateGreaterThanEqualOrderByPriceDateAsc(stock.getId(), startDate);

            Map<LocalDate, Double> closePrices = periodData.stream()
                    .filter(sp -> sp.getAdjustedClose() != null || sp.getClosePrice() != null)
                    .collect(Collectors.toMap(
                            StockPrice::getPriceDate,
                            sp -> sp.getAdjustedClose() != null ? sp.getAdjustedClose() : sp.getClosePrice(),
                            (a, b) -> a));

            priceSeriesMap.put(sym, closePrices);
            stocksInfo.add(calculateMetrics(sym, stock.getCompanyName(), yearData, periodData));
        }

        Map<String, Map<String, Double>> correlationMatrix = correlationService.calculateCorrelationMatrix(priceSeriesMap);

        return StockCompareResponseDTO.builder()
                .period(period == null ? "1Y" : period)
                .stocks(stocksInfo)
                .correlationMatrix(correlationMatrix)
                .build();
    }

    private LocalDate calculateStartDate(String period, LocalDate now) {
        if (period == null) return now.minusYears(1);
        switch (period.toUpperCase()) {
            case "1M": return now.minusMonths(1);
            case "3M": return now.minusMonths(3);
            case "6M": return now.minusMonths(6);
            case "1Y": return now.minusYears(1);
            case "2Y": return now.minusYears(2);
            case "3Y": return now.minusYears(3);
            case "5Y": return now.minusYears(5);
            default: return now.minusYears(1);
        }
    }

    private StockCompareInfoDTO calculateMetrics(String symbol, String name, List<StockPrice> yearData, List<StockPrice> periodData) {
        Double currentPrice = null;
        Double periodReturn = null;
        Double volatility = null;
        Double maxDrawdown = null;
        Double high52 = null;
        Double low52 = null;

        if (yearData != null && !yearData.isEmpty()) {
            high52 = yearData.stream().map(StockPrice::getHighPrice).filter(Objects::nonNull).max(Double::compareTo).orElse(null);
            low52 = yearData.stream().map(StockPrice::getLowPrice).filter(Objects::nonNull).min(Double::compareTo).orElse(null);

            if (high52 == null) {
                high52 = yearData.stream().map(StockPrice::getClosePrice).filter(Objects::nonNull).max(Double::compareTo).orElse(null);
            }
            if (low52 == null) {
                low52 = yearData.stream().map(StockPrice::getClosePrice).filter(Objects::nonNull).min(Double::compareTo).orElse(null);
            }
        }

        if (periodData != null && !periodData.isEmpty()) {
            currentPrice = periodData.get(periodData.size() - 1).getClosePrice();
            Double startEffective = effectivePrice(periodData.get(0));
            Double endEffective = effectivePrice(periodData.get(periodData.size() - 1));

            if (startEffective != null && startEffective > 0 && endEffective != null) {
                periodReturn = ((endEffective - startEffective) / startEffective) * 100.0;
            }

            List<Double> returns = new ArrayList<>();
            Double maxPrice = null;
            double currentMaxDrawdown = 0.0;

            for (int i = 0; i < periodData.size(); i++) {
                Double close = effectivePrice(periodData.get(i));
                if (close != null) {
                    if (maxPrice == null || close > maxPrice) {
                        maxPrice = close;
                    }
                    if (maxPrice > 0) {
                        double drawdown = ((close - maxPrice) / maxPrice) * 100.0;
                        if (drawdown < currentMaxDrawdown) {
                            currentMaxDrawdown = drawdown;
                        }
                    }

                    if (i > 0) {
                        Double prevClose = effectivePrice(periodData.get(i - 1));
                        if (prevClose != null && prevClose > 0) {
                            returns.add((close - prevClose) / prevClose);
                        }
                    }
                }
            }
            maxDrawdown = currentMaxDrawdown;

            if (returns.size() > 1) {
                double mean = returns.stream().mapToDouble(d -> d).average().orElse(0.0);
                double variance = returns.stream().mapToDouble(d -> Math.pow(d - mean, 2)).sum() / (returns.size() - 1);
                double stdDev = Math.sqrt(variance);
                volatility = stdDev * Math.sqrt(252) * 100.0;
            }
        }

        return StockCompareInfoDTO.builder()
                .symbol(symbol)
                .name(name)
                .currentPrice(round(currentPrice))
                .periodReturn(round(periodReturn))
                .volatility(round(volatility))
                .maxDrawdown(round(maxDrawdown))
                .high52Week(round(high52))
                .low52Week(round(low52))
                .build();
    }

    private Double effectivePrice(StockPrice sp) {
        return sp.getAdjustedClose() != null ? sp.getAdjustedClose() : sp.getClosePrice();
    }

    private Double round(Double val) {
        if (val == null) return null;
        return Math.round(val * 10000.0) / 10000.0;
    }
}
