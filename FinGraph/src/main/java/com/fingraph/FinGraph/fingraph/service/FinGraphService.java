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
import com.fingraph.FinGraph.fingraph.dto.GraphNodeMetricsDTO;
import com.fingraph.FinGraph.fingraph.dto.MstEdgeDTO;
import com.fingraph.FinGraph.fingraph.model.Community;
import com.fingraph.FinGraph.fingraph.model.GraphEdge;
import com.fingraph.FinGraph.service.CorrelationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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

    @Autowired
    private GraphAnalyticsService graphAnalyticsService;

    @Transactional(readOnly = true)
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
        Map<String, String> symbolToSector = new HashMap<>();
        Map<String, String> symbolToName = new HashMap<>();
        for (Stock s : distinctStocks) {
            symbolToSector.put(s.getSymbol(), s.getSector());
            symbolToName.put(s.getSymbol(), s.getCompanyName());
        }

        Map<String, Map<LocalDate, Double>> priceSeriesMap = new HashMap<>();
        for (Stock stock : distinctStocks) {
            List<StockPrice> prices = stockPriceDAO.findByStockIdAndPriceDateGreaterThanEqualOrderByPriceDateAsc(stock.getId(), startDate);
            Map<LocalDate, Double> priceMap = new HashMap<>();
            for (StockPrice sp : prices) {
                Double effective = sp.getAdjustedClose() != null ? sp.getAdjustedClose() : sp.getClosePrice();
                if (effective != null && effective > 0) {
                    priceMap.put(sp.getPriceDate(), effective);
                }
            }
            priceSeriesMap.put(stock.getSymbol(), priceMap);
        }

        Map<String, Map<String, Double>> correlationMatrix = correlationService.calculateCorrelationMatrix(priceSeriesMap);

        List<GraphEdge> allEdges = new ArrayList<>();
        List<CorrelationMatrixRowDTO> matrixRows = new ArrayList<>();

        List<String> sortedSymbols = new ArrayList<>(correlationMatrix.keySet());
        Collections.sort(sortedSymbols);

        for (String source : sortedSymbols) {
            Map<String, Double> correlations = correlationMatrix.get(source);
            matrixRows.add(CorrelationMatrixRowDTO.builder()
                    .symbol(source)
                    .correlations(correlations)
                    .build());

            for (Map.Entry<String, Double> colEntry : correlations.entrySet()) {
                String target = colEntry.getKey();
                Double corr = colEntry.getValue();

                if (source.compareTo(target) < 0 && corr != null) {
                    double clamped = Math.max(-1.0, Math.min(1.0, corr));
                    double distance = Math.sqrt(2.0 * (1.0 - clamped));
                    if (Double.isNaN(distance)) distance = 0.0;
                    allEdges.add(new GraphEdge(source, target, clamped, distance));
                }
            }
        }

        double averageCorrelation = allEdges.isEmpty()
                ? 0.0
                : Math.round(allEdges.stream().mapToDouble(GraphEdge::getCorrelation).average().orElse(0.0) * 10000.0) / 10000.0;

        List<GraphEdge> mstGraphEdges = mstService.calculateMst(allEdges, stockSymbols);
        double totalMstDistance = Math.round(mstGraphEdges.stream().mapToDouble(GraphEdge::getDistance).sum() * 10000.0) / 10000.0;

        List<MstEdgeDTO> mstEdges = mstGraphEdges.stream()
                .map(e -> MstEdgeDTO.builder()
                        .source(e.getSource())
                        .target(e.getTarget())
                        .correlation(e.getCorrelation())
                        .distance(Math.round(e.getDistance() * 10000.0) / 10000.0)
                        .build())
                .collect(Collectors.toList());

        List<Community> detectedCommunities = communityDetectionService.detectCommunities(allEdges, stockSymbols, correlationThreshold);
        List<Community> gnCommunities = communityDetectionService.detectCommunitiesGirvanNewman(allEdges, stockSymbols, correlationThreshold, 0);

        List<CommunityDTO> communityDTOs = communityExposureService.calculateExposure(detectedCommunities, portfolioWeights, symbolToSector);
        List<CommunityDTO> gnCommunityDTOs = communityExposureService.calculateExposure(gnCommunities, portfolioWeights, symbolToSector);

        // Hidden concentration means multiple correlated holdings (>= 2) moving together exceed threshold
        boolean hasHiddenConcentration = communityDTOs.stream()
                .anyMatch(c -> "COMMUNITY".equals(c.getConcentrationType())
                        && ("HIGH".equals(c.getConcentrationLevel()) || "MEDIUM".equals(c.getConcentrationLevel())));

        boolean hasSingleStockConcentration = communityDTOs.stream()
                .anyMatch(c -> "SINGLE_STOCK".equals(c.getConcentrationType())
                        && ("HIGH".equals(c.getConcentrationLevel()) || "MEDIUM".equals(c.getConcentrationLevel())));

        Map<String, GraphAnalyticsService.NodeCentrality> centralities =
                graphAnalyticsService.computeMstCentrality(stockSymbols, mstGraphEdges);

        Map<String, Integer> symbolToThresholdComm = mapSymbolToCommunity(detectedCommunities);
        Map<String, Integer> symbolToGnComm = mapSymbolToCommunity(gnCommunities);

        List<GraphNodeMetricsDTO> nodeMetrics = sortedSymbols.stream()
                .map(sym -> {
                    GraphAnalyticsService.NodeCentrality c = centralities.getOrDefault(sym,
                            new GraphAnalyticsService.NodeCentrality(0, 0.0, 0.0));
                    return GraphNodeMetricsDTO.builder()
                            .symbol(sym)
                            .companyName(symbolToName.get(sym))
                            .sector(symbolToSector.get(sym))
                            .degree(c.degree)
                            .weightedDegree(c.weightedDegree)
                            .betweennessCentrality(c.betweennessCentrality)
                            .communityId(symbolToThresholdComm.getOrDefault(sym, 0))
                            .girvanNewmanCommunityId(symbolToGnComm.getOrDefault(sym, 0))
                            .build();
                })
                .collect(Collectors.toList());

        return FinGraphAnalysisDTO.builder()
                .portfolioId(portfolioId)
                .period(period)
                .stocksAnalyzed(stockSymbols.size())
                .correlationThreshold(correlationThreshold)
                .averageCorrelation(averageCorrelation)
                .totalMstDistance(totalMstDistance)
                .correlationMatrix(matrixRows)
                .mstEdges(mstEdges)
                .nodeMetrics(nodeMetrics)
                .communities(communityDTOs)
                .girvanNewmanCommunities(gnCommunityDTOs)
                .hiddenConcentrationDetected(hasHiddenConcentration)
                .singleStockConcentrationDetected(hasSingleStockConcentration)
                .build();
    }

    private Map<String, Integer> mapSymbolToCommunity(List<Community> communities) {
        Map<String, Integer> map = new HashMap<>();
        for (Community c : communities) {
            for (String s : c.getSymbols()) {
                map.put(s, c.getId());
            }
        }
        return map;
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
        if ("1M".equalsIgnoreCase(period)) return now.minusMonths(1);
        if ("3M".equalsIgnoreCase(period)) return now.minusMonths(3);
        if ("6M".equalsIgnoreCase(period)) return now.minusMonths(6);
        if ("2Y".equalsIgnoreCase(period)) return now.minusYears(2);
        if ("3Y".equalsIgnoreCase(period)) return now.minusYears(3);
        return now.minusYears(1);
    }
}
