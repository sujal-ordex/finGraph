package com.fingraph.FinGraph.service;

import com.fingraph.FinGraph.dao.StockDAO;
import com.fingraph.FinGraph.dao.StockPriceDAO;
import com.fingraph.FinGraph.dto.*;
import com.fingraph.FinGraph.entity.Stock;
import com.fingraph.FinGraph.entity.StockPrice;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class StockService {

    private static final String DEFAULT_EXCHANGE = "NSE";
    private static final String DEFAULT_CURRENCY = "INR";

    private final StockDAO stockDAO;
    private final StockPriceDAO stockPriceDAO;

    public StockService(StockDAO stockDAO, StockPriceDAO stockPriceDAO) {
        this.stockDAO = stockDAO;
        this.stockPriceDAO = stockPriceDAO;
    }

    public String normalizeSymbol(String rawSymbol) {
        if (rawSymbol == null) return "";
        String cleaned = rawSymbol.trim().toUpperCase();
        if (cleaned.endsWith(".BSE")) {
            cleaned = cleaned.substring(0, cleaned.length() - 4);
        } else if (cleaned.endsWith(".NS")) {
            cleaned = cleaned.substring(0, cleaned.length() - 3);
        }
        return cleaned;
    }

    @Transactional(readOnly = true)
    public Stock requireStock(String rawSymbol) {
        String normalized = normalizeSymbol(rawSymbol);
        return stockDAO.findBySymbol(normalized)
                .orElseThrow(() -> new IllegalArgumentException("Stock not found in NIFTY 50 universe: " + rawSymbol));
    }

    @Transactional(readOnly = true)
    public List<StockSearchResponseDTO> searchStocks(String query) {
        if (query == null || query.trim().isEmpty()) {
            return List.of();
        }
        String q = query.trim();
        List<Stock> dbStocks = stockDAO
                .findBySymbolContainingIgnoreCaseOrCompanyNameContainingIgnoreCaseOrSectorContainingIgnoreCase(q, q, q);

        return dbStocks.stream()
                .sorted(Comparator.comparing(Stock::getSymbol))
                .map(s -> StockSearchResponseDTO.builder()
                        .symbol(s.getSymbol())
                        .companyName(s.getCompanyName())
                        .sector(s.getSector())
                        .exchange(s.getExchange() != null ? s.getExchange() : DEFAULT_EXCHANGE)
                        .currency(DEFAULT_CURRENCY)
                        .region(s.getRegion() != null ? s.getRegion() : "India")
                        .matchScore("1.0")
                        .build())
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public StockDetailDTO getStockDetails(String symbol) {
        Stock stock = requireStock(symbol);
        StockQuoteDTO quote = getCurrentQuote(stock);

        return StockDetailDTO.builder()
                .symbol(stock.getSymbol())
                .companyName(stock.getCompanyName())
                .exchange(stock.getExchange() != null ? stock.getExchange() : DEFAULT_EXCHANGE)
                .sector(stock.getSector())
                .industry(stock.getIndustry())
                .currency(DEFAULT_CURRENCY)
                .region(stock.getRegion() != null ? stock.getRegion() : "India")
                .quote(quote)
                .build();
    }

    @Transactional(readOnly = true)
    public StockQuoteDTO getCurrentQuote(Stock stock) {
        List<StockPrice> latestPrices = stockPriceDAO.findTop2ByStockIdOrderByPriceDateDesc(stock.getId());
        if (latestPrices.isEmpty()) {
            return null;
        }

        StockPrice latest = latestPrices.get(0);
        Double currentPrice = latest.getClosePrice();
        Double change = 0.0;
        String changePercentStr = "0.00%";

        if (latestPrices.size() > 1) {
            StockPrice previous = latestPrices.get(1);
            if (previous.getClosePrice() != null && previous.getClosePrice() > 0.0 && currentPrice != null) {
                change = currentPrice - previous.getClosePrice();
                double changePercent = (change / previous.getClosePrice()) * 100.0;
                changePercentStr = String.format(Locale.US, "%.2f%%", changePercent);
            }
        }

        return StockQuoteDTO.builder()
                .symbol(stock.getSymbol())
                .price(currentPrice)
                .change(change)
                .changePercent(changePercentStr)
                .volume(latest.getVolume())
                .latestTradingDay(latest.getPriceDate().toString())
                .currency(DEFAULT_CURRENCY)
                .build();
    }

    @Transactional(readOnly = true)
    public StockQuoteDTO getCurrentQuote(String symbol) {
        Stock stock = requireStock(symbol);
        return getCurrentQuote(stock);
    }

    @Transactional(readOnly = true)
    public List<StockPriceDTO> getHistoricalPrices(String symbol) {
        Stock stock = requireStock(symbol);
        List<StockPrice> dbPrices = stockPriceDAO.findByStockIdOrderByPriceDateAsc(stock.getId());
        return dbPrices.stream()
                .map(sp -> StockPriceDTO.builder()
                        .date(sp.getPriceDate())
                        .open(sp.getOpenPrice())
                        .high(sp.getHighPrice())
                        .low(sp.getLowPrice())
                        .close(sp.getClosePrice())
                        .adjustedClose(sp.getAdjustedClose())
                        .volume(sp.getVolume())
                        .build())
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public StockExploreResponseDTO getExploreData() {
        List<Stock> allStocks = stockDAO.findByExchangeOrderBySymbolAsc(DEFAULT_EXCHANGE);
        if (allStocks.isEmpty()) {
            allStocks = stockDAO.findAll();
        }

        List<StockCardDTO> cards = new ArrayList<>();
        Map<String, List<Double>> sectorChanges = new LinkedHashMap<>();
        LocalDate latestDate = null;
        int advancers = 0;
        int decliners = 0;

        for (Stock stock : allStocks) {
            List<StockPrice> latestPrices = stockPriceDAO.findTop2ByStockIdOrderByPriceDateDesc(stock.getId());
            if (latestPrices.isEmpty()) continue;

            StockPrice latest = latestPrices.get(0);
            if (latestDate == null || latest.getPriceDate().isAfter(latestDate)) {
                latestDate = latest.getPriceDate();
            }

            Double currentPrice = latest.getClosePrice();
            double change = 0.0;
            double changePercent = 0.0;

            if (latestPrices.size() > 1) {
                StockPrice previous = latestPrices.get(1);
                if (previous.getClosePrice() != null && previous.getClosePrice() > 0.0 && currentPrice != null) {
                    change = currentPrice - previous.getClosePrice();
                    changePercent = (change / previous.getClosePrice()) * 100.0;
                }
            }

            if (change > 0) advancers++;
            else if (change < 0) decliners++;

            String sector = stock.getSector() != null && !stock.getSector().isBlank() ? stock.getSector() : "Other";
            sectorChanges.computeIfAbsent(sector, k -> new ArrayList<>()).add(changePercent);

            cards.add(StockCardDTO.builder()
                    .symbol(stock.getSymbol())
                    .companyName(stock.getCompanyName())
                    .sector(sector)
                    .currentPrice(currentPrice)
                    .change(change)
                    .changePercent(changePercent)
                    .volume(latest.getVolume())
                    .latestTradingDay(latest.getPriceDate().toString())
                    .source("NSE EOD")
                    .currency(DEFAULT_CURRENCY)
                    .build());
        }

        List<StockCardDTO> topGainers = cards.stream()
                .filter(c -> c.getChangePercent() != null && c.getChangePercent() > 0)
                .sorted(Comparator.comparing(StockCardDTO::getChangePercent).reversed())
                .limit(5)
                .collect(Collectors.toList());

        List<StockCardDTO> topLosers = cards.stream()
                .filter(c -> c.getChangePercent() != null && c.getChangePercent() < 0)
                .sorted(Comparator.comparing(StockCardDTO::getChangePercent))
                .limit(5)
                .collect(Collectors.toList());

        List<StockCardDTO> mostActive = cards.stream()
                .filter(c -> c.getVolume() != null)
                .sorted(Comparator.comparing(StockCardDTO::getVolume).reversed())
                .limit(5)
                .collect(Collectors.toList());

        List<StockCardDTO> popular = cards.stream()
                .limit(10)
                .collect(Collectors.toList());

        List<SectorSummaryDTO> sectorSummaries = sectorChanges.entrySet().stream()
                .map(entry -> {
                    double avg = entry.getValue().stream().mapToDouble(Double::doubleValue).average().orElse(0.0);
                    return SectorSummaryDTO.builder()
                            .name(entry.getKey())
                            .stockCount(entry.getValue().size())
                            .changePercent(Math.round(avg * 100.0) / 100.0)
                            .build();
                })
                .sorted(Comparator.comparing(SectorSummaryDTO::getChangePercent).reversed())
                .collect(Collectors.toList());

        return StockExploreResponseDTO.builder()
                .popularStocks(popular)
                .topGainers(topGainers)
                .topLosers(topLosers)
                .mostActive(mostActive)
                .sectors(sectorSummaries)
                .latestTradingDay(latestDate != null ? latestDate.toString() : null)
                .universeSize(cards.size())
                .advancers(advancers)
                .decliners(decliners)
                .build();
    }
}
