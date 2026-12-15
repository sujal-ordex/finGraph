package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.dao.HoldingDAO;
import com.fingraph.FinGraph.dao.PortfolioDAO;
import com.fingraph.FinGraph.dao.StockPriceDAO;
import com.fingraph.FinGraph.entity.Holding;
import com.fingraph.FinGraph.entity.Portfolio;
import com.fingraph.FinGraph.entity.Stock;
import com.fingraph.FinGraph.entity.StockPrice;
import com.fingraph.FinGraph.entity.User;
import com.fingraph.FinGraph.fingraph.dto.CommunityDTO;
import com.fingraph.FinGraph.fingraph.dto.CorrelationMatrixRowDTO;
import com.fingraph.FinGraph.fingraph.dto.FinGraphAnalysisDTO;
import com.fingraph.FinGraph.fingraph.dto.MstEdgeDTO;
import com.fingraph.FinGraph.fingraph.model.Community;
import com.fingraph.FinGraph.fingraph.model.GraphEdge;
import com.fingraph.FinGraph.service.CorrelationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class FinGraphService {

    @Autowired
    private PortfolioDAO portfolioDAO;

    @Autowired
    private HoldingDAO holdingDAO;

    @Autowired
    private StockPriceDAO stockPriceDAO;

    @Autowired
    private CorrelationService correlationService;

    @Autowired
    private MstService mstService;

    @Autowired
    private CommunityDetectionService communityDetectionService;

    @Autowired
    private CommunityExposureService communityExposureService;

    public FinGraphAnalysisDTO analyzePortfolio(Long portfolioId, User user, String period, double correlationThreshold) {
        Portfolio portfolio = portfolioDAO.findByIdAndUser(portfolioId, user)
                .orElseThrow(() -> new IllegalArgumentException("Portfolio not found or unauthorized"));

        List<Holding> holdings = holdingDAO.findByPortfolioId(portfolio.getId());
        if (holdings.isEmpty()) {
            throw new IllegalArgumentException("Portfolio has no holdings");
        }

        LocalDate startDate = calculateStartDate(period);
        
        Map<String, Double> portfolioWeights = calculatePortfolioWeights(holdings);
        List<Stock> distinctStocks = holdings.stream().map(Holding::getStock).distinct().collect(Collectors.toList());
        Set<String> stockSymbols = distinctStocks.stream().map(Stock::getSymbol).collect(Collectors.toSet());

        // 1. Get prices for all stocks
        Map<String, Map<LocalDate, Double>> priceSeriesMap = new HashMap<>();
        for (Stock stock : distinctStocks) {
            List<StockPrice> prices = stockPriceDAO.findByStockIdAndPriceDateGreaterThanEqualOrderByPriceDateAsc(stock.getId(), startDate);
            Map<LocalDate, Double> priceMap = new HashMap<>();
            for (StockPrice sp : prices) {
                if (sp.getClosePrice() != null) {
                    priceMap.put(sp.getPriceDate(), sp.getClosePrice());
                }
            }
            priceSeriesMap.put(stock.getSymbol(), priceMap);
        }

        // 2. Calculate pairwise correlations using existing service
        Map<String, Map<String, Double>> correlationMatrix = correlationService.calculateCorrelationMatrix(priceSeriesMap);
        
        List<GraphEdge> allEdges = new ArrayList<>();
        List<CorrelationMatrixRowDTO> matrixRows = new ArrayList<>();
        
        for (Map.Entry<String, Map<String, Double>> rowEntry : correlationMatrix.entrySet()) {
            String source = rowEntry.getKey();
            Map<String, Double> correlations = rowEntry.getValue();
            
            matrixRows.add(CorrelationMatrixRowDTO.builder()
                    .symbol(source)
                    .correlations(correlations)
                    .build());
                    
            for (Map.Entry<String, Double> colEntry : correlations.entrySet()) {
                String target = colEntry.getKey();
                Double corr = colEntry.getValue();
                
                // Avoid duplicate edges (e.g., A-B and B-A) and self-loops (A-A)
                if (source.compareTo(target) < 0 && corr != null) {
                    double distance = Math.sqrt(2 * (1 - corr));
                    if (Double.isNaN(distance)) distance = 0.0;
                    allEdges.add(new GraphEdge(source, target, corr, distance));
                }
            }
        }

        // 3. Minimum Spanning Tree
        List<GraphEdge> mstGraphEdges = mstService.calculateMst(allEdges, stockSymbols);
        List<MstEdgeDTO> mstEdges = mstGraphEdges.stream()
                .map(e -> MstEdgeDTO.builder()
                        .source(e.getSource())
                        .target(e.getTarget())
                        .correlation(e.getCorrelation())
                        .distance(e.getDistance())
                        .build())
                .collect(Collectors.toList());

        // 4. Community Detection
        List<Community> detectedCommunities = communityDetectionService.detectCommunities(allEdges, stockSymbols, correlationThreshold);

        // 5. Community Exposure & Hidden Concentration
        List<CommunityDTO> communityDTOs = communityExposureService.calculateExposure(detectedCommunities, portfolioWeights);
        boolean hasHiddenConcentration = communityDTOs.stream()
                .anyMatch(c -> "HIGH".equals(c.getConcentrationLevel()) || "MEDIUM".equals(c.getConcentrationLevel()));

        return FinGraphAnalysisDTO.builder()
                .portfolioId(portfolioId)
                .period(period)
                .stocksAnalyzed(stockSymbols.size())
                .correlationThreshold(correlationThreshold)
                .correlationMatrix(matrixRows)
                .mstEdges(mstEdges)
                .communities(communityDTOs)
                .hiddenConcentrationDetected(hasHiddenConcentration)
                .build();
    }

    private Map<String, Double> calculatePortfolioWeights(List<Holding> holdings) {
        Map<String, Double> marketValues = new HashMap<>();
        double totalMarketValue = 0.0;

        for (Holding holding : holdings) {
            Stock stock = holding.getStock();
            List<StockPrice> latestPrices = stockPriceDAO.findTop2ByStockIdOrderByPriceDateDesc(stock.getId());
            double currentPrice = 0.0;
            if (!latestPrices.isEmpty() && latestPrices.get(0).getClosePrice() != null) {
                currentPrice = latestPrices.get(0).getClosePrice();
            } else if (holding.getAverageBuyPrice() != null) {
                currentPrice = holding.getAverageBuyPrice().doubleValue();
            }

            double value = currentPrice * holding.getQuantity();
            marketValues.put(stock.getSymbol(), marketValues.getOrDefault(stock.getSymbol(), 0.0) + value);
            totalMarketValue += value;
        }

        Map<String, Double> weights = new HashMap<>();
        if (totalMarketValue > 0) {
            for (Map.Entry<String, Double> entry : marketValues.entrySet()) {
                weights.put(entry.getKey(), entry.getValue() / totalMarketValue);
            }
        }
        return weights;
    }

    private LocalDate calculateStartDate(String period) {
        LocalDate now = LocalDate.now();
        if ("1M".equalsIgnoreCase(period)) {
            return now.minusMonths(1);
        } else if ("3M".equalsIgnoreCase(period)) {
            return now.minusMonths(3);
        } else if ("6M".equalsIgnoreCase(period)) {
            return now.minusMonths(6);
        } else if ("1Y".equalsIgnoreCase(period)) {
            return now.minusYears(1);
        }
        return now.minusYears(1);
    }
}
