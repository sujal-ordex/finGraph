package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.dao.StockDAO;
import com.fingraph.FinGraph.dao.StockPriceDAO;
import com.fingraph.FinGraph.entity.Stock;
import com.fingraph.FinGraph.entity.StockPrice;
import com.fingraph.FinGraph.fingraph.dto.*;
import com.fingraph.FinGraph.fingraph.model.Community;
import com.fingraph.FinGraph.fingraph.model.GraphEdge;
import com.fingraph.FinGraph.service.CorrelationService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
public class MarketGraphService {

    private static final String EXCHANGE = "NSE";

    private final StockDAO stockDAO;
    private final StockPriceDAO stockPriceDAO;
    private final CorrelationService correlationService;
    private final MstService mstService;
    private final CommunityDetectionService communityDetectionService;
    private final GraphAnalyticsService graphAnalyticsService;

    private final Map<String, MarketGraphAnalysisDTO> marketGraphCache = new ConcurrentHashMap<>();
    private final Map<String, RollingMstResponseDTO> rollingCache = new ConcurrentHashMap<>();

    public MarketGraphService(
            StockDAO stockDAO,
            StockPriceDAO stockPriceDAO,
            CorrelationService correlationService,
            MstService mstService,
            CommunityDetectionService communityDetectionService,
            GraphAnalyticsService graphAnalyticsService) {
        this.stockDAO = stockDAO;
        this.stockPriceDAO = stockPriceDAO;
        this.correlationService = correlationService;
        this.mstService = mstService;
        this.communityDetectionService = communityDetectionService;
        this.graphAnalyticsService = graphAnalyticsService;
    }

    @Transactional(readOnly = true)
    public MarketGraphAnalysisDTO analyzeMarket(String period, double threshold, int kClusters) {
        String normalizedPeriod = period == null ? "1Y" : period.trim().toUpperCase();
        int clampedK = Math.max(2, Math.min(15, kClusters));
        double clampedThreshold = Math.max(0.0, Math.min(0.95, threshold));

        LocalDate latestDate = stockPriceDAO.findLatestPriceDateByExchange(EXCHANGE).orElse(LocalDate.now());
        String cacheKey = latestDate + "|" + normalizedPeriod + "|" + clampedThreshold + "|" + clampedK;
        MarketGraphAnalysisDTO cached = marketGraphCache.get(cacheKey);
        if (cached != null) return cached;

        MarketGraphContext ctx = buildMarketContext(normalizedPeriod, latestDate);

        List<GraphEdge> mst = mstService.calculateMst(ctx.allEdges, ctx.symbols);
        double totalMstDistance = round4(mst.stream().mapToDouble(GraphEdge::getDistance).sum());

        List<Community> thresholdComms = communityDetectionService.detectCommunities(ctx.allEdges, ctx.symbols, clampedThreshold);
        List<Community> gnComms = communityDetectionService.detectCommunitiesGirvanNewman(ctx.allEdges, ctx.symbols, clampedThreshold, clampedK);
        List<Community> slClusters = mstService.singleLinkageClusters(mst, ctx.symbols, clampedK);

        Map<String, GraphAnalyticsService.NodeCentrality> centralities =
                graphAnalyticsService.computeMstCentrality(ctx.symbols, mst);

        Map<String, Integer> symToThresh = mapSymbolToCommunity(thresholdComms);
        Map<String, Integer> symToGn = mapSymbolToCommunity(gnComms);
        Map<String, Integer> symToSl = mapSymbolToCommunity(slClusters);

        List<GraphNodeMetricsDTO> nodeMetrics = ctx.sortedSymbols.stream()
                .map(sym -> {
                    GraphAnalyticsService.NodeCentrality c = centralities.getOrDefault(sym,
                            new GraphAnalyticsService.NodeCentrality(0, 0.0, 0.0));
                    return GraphNodeMetricsDTO.builder()
                            .symbol(sym)
                            .companyName(ctx.symbolToName.get(sym))
                            .sector(ctx.symbolToSector.get(sym))
                            .degree(c.degree)
                            .weightedDegree(c.weightedDegree)
                            .betweennessCentrality(c.betweennessCentrality)
                            .communityId(symToThresh.getOrDefault(sym, 0))
                            .girvanNewmanCommunityId(symToGn.getOrDefault(sym, 0))
                            .singleLinkageClusterId(symToSl.getOrDefault(sym, 0))
                            .build();
                })
                .collect(Collectors.toList());

        List<GraphNodeMetricsDTO> topHubs = nodeMetrics.stream()
                .sorted(Comparator.comparingDouble(GraphNodeMetricsDTO::getBetweennessCentrality).reversed()
                        .thenComparing(Comparator.comparingDouble(GraphNodeMetricsDTO::getWeightedDegree).reversed()))
                .limit(10)
                .collect(Collectors.toList());

        List<MstEdgeDTO> mstEdgeDTOs = mst.stream()
                .map(e -> MstEdgeDTO.builder()
                        .source(e.getSource())
                        .target(e.getTarget())
                        .correlation(round4(e.getCorrelation()))
                        .distance(round4(e.getDistance()))
                        .build())
                .collect(Collectors.toList());

        List<String> sectors = ctx.symbolToSector.values().stream()
                .filter(Objects::nonNull)
                .distinct()
                .sorted()
                .collect(Collectors.toList());

        MarketGraphAnalysisDTO result = MarketGraphAnalysisDTO.builder()
                .period(normalizedPeriod)
                .latestTradingDay(latestDate.toString())
                .stocksAnalyzed(ctx.symbols.size())
                .correlationThreshold(clampedThreshold)
                .kClusters(clampedK)
                .averageCorrelation(ctx.averageCorrelation)
                .totalMstDistance(totalMstDistance)
                .thresholdModularity(round4(communityDetectionService.computeModularity(thresholdComms, ctx.allEdges, ctx.symbols, clampedThreshold)))
                .girvanNewmanModularity(round4(communityDetectionService.computeModularity(gnComms, ctx.allEdges, ctx.symbols, clampedThreshold)))
                .thresholdSectorPurity(communityDetectionService.calculateSectorPurity(thresholdComms, ctx.symbolToSector))
                .girvanNewmanSectorPurity(communityDetectionService.calculateSectorPurity(gnComms, ctx.symbolToSector))
                .singleLinkageSectorPurity(communityDetectionService.calculateSectorPurity(slClusters, ctx.symbolToSector))
                .sectors(sectors)
                .nodes(nodeMetrics)
                .mstEdges(mstEdgeDTOs)
                .topHubs(topHubs)
                .thresholdCommunities(toMarketCommunityDTOs(thresholdComms, ctx.symbolToSector))
                .girvanNewmanCommunities(toMarketCommunityDTOs(gnComms, ctx.symbolToSector))
                .singleLinkageClusters(toMarketCommunityDTOs(slClusters, ctx.symbolToSector))
                .build();

        marketGraphCache.put(cacheKey, result);
        return result;
    }

    @Transactional(readOnly = true)
    public ShortestPathResponseDTO findShortestPath(String fromSymbol, String toSymbol, String period, double minCorr) {
        String normalizedPeriod = period == null ? "1Y" : period.trim().toUpperCase();
        LocalDate latestDate = stockPriceDAO.findLatestPriceDateByExchange(EXCHANGE).orElse(LocalDate.now());
        MarketGraphContext ctx = buildMarketContext(normalizedPeriod, latestDate);

        String src = normalizeSymbol(fromSymbol);
        String dst = normalizeSymbol(toSymbol);
        List<GraphEdge> mst = mstService.calculateMst(ctx.allEdges, ctx.symbols);

        return graphAnalyticsService.findShortestPath(ctx.symbols, ctx.allEdges, mst, src, dst, normalizedPeriod, minCorr);
    }

    @Transactional(readOnly = true)
    public RollingMstResponseDTO analyzeRollingMst(int windowDays, int stepDays) {
        int win = Math.max(20, Math.min(252, windowDays));
        int step = Math.max(5, Math.min(60, stepDays));

        LocalDate latestDate = stockPriceDAO.findLatestPriceDateByExchange(EXCHANGE).orElse(LocalDate.now());
        String cacheKey = latestDate + "|" + win + "|" + step;
        RollingMstResponseDTO cached = rollingCache.get(cacheKey);
        if (cached != null) return cached;

        LocalDate startDate = latestDate.minusYears(3);
        List<StockPrice> allPrices = stockPriceDAO.findAllByExchangeAndDateFrom(EXCHANGE, startDate);
        if (allPrices.isEmpty()) {
            return RollingMstResponseDTO.builder()
                    .windowDays(win)
                    .stepDays(step)
                    .stocksIncluded(0)
                    .totalWindows(0)
                    .points(List.of())
                    .build();
        }

        // Build per-stock price map and filter to stocks with substantial coverage
        Map<String, Map<LocalDate, Double>> seriesBySymbol = new TreeMap<>();
        for (StockPrice sp : allPrices) {
            Double effective = sp.getAdjustedClose() != null ? sp.getAdjustedClose() : sp.getClosePrice();
            if (effective == null || effective <= 0) continue;
            seriesBySymbol.computeIfAbsent(sp.getStock().getSymbol(), k -> new HashMap<>())
                    .put(sp.getPriceDate(), effective);
        }

        // Find common trading dates across all stocks
        Set<LocalDate> commonDates = null;
        for (Map<LocalDate, Double> m : seriesBySymbol.values()) {
            if (commonDates == null) commonDates = new HashSet<>(m.keySet());
            else commonDates.retainAll(m.keySet());
        }

        if (commonDates == null || commonDates.size() <= win) {
            return RollingMstResponseDTO.builder()
                    .windowDays(win)
                    .stepDays(step)
                    .stocksIncluded(seriesBySymbol.size())
                    .totalWindows(0)
                    .points(List.of())
                    .build();
        }

        List<LocalDate> sortedDates = new ArrayList<>(commonDates);
        Collections.sort(sortedDates);

        // Precompute daily returns matrix: symbols x (T - 1)
        List<String> symbols = new ArrayList<>(seriesBySymbol.keySet());
        Set<String> symbolSet = new LinkedHashSet<>(symbols);
        int nSyms = symbols.size();
        int nReturns = sortedDates.size() - 1;
        double[][] returns = new double[nSyms][nReturns];

        for (int s = 0; s < nSyms; s++) {
            Map<LocalDate, Double> pMap = seriesBySymbol.get(symbols.get(s));
            for (int t = 0; t < nReturns; t++) {
                double pPrev = pMap.get(sortedDates.get(t));
                double pCurr = pMap.get(sortedDates.get(t + 1));
                returns[s][t] = (pCurr - pPrev) / pPrev;
            }
        }

        List<RollingMstPointDTO> points = new ArrayList<>();
        for (int start = 0; start + win <= nReturns; start += step) {
            int end = start + win;
            List<GraphEdge> edges = new ArrayList<>();
            double corrSum = 0.0;
            int pairCount = 0;

            for (int i = 0; i < nSyms; i++) {
                for (int j = i + 1; j < nSyms; j++) {
                    double corr = pearsonSlice(returns[i], returns[j], start, end);
                    double clamped = Math.max(-1.0, Math.min(1.0, corr));
                    double dist = Math.sqrt(2.0 * (1.0 - clamped));
                    edges.add(new GraphEdge(symbols.get(i), symbols.get(j), clamped, dist));
                    corrSum += clamped;
                    pairCount++;
                }
            }

            List<GraphEdge> mst = mstService.calculateMst(edges, symbolSet);
            double totalLength = mst.stream().mapToDouble(GraphEdge::getDistance).sum();
            double maxEdge = mst.stream().mapToDouble(GraphEdge::getDistance).max().orElse(0.0);
            double avgCorr = pairCount > 0 ? corrSum / pairCount : 0.0;

            Map<String, GraphAnalyticsService.NodeCentrality> centralities =
                    graphAnalyticsService.computeMstCentrality(symbolSet, mst);
            String topHub = "";
            double topBetw = -1.0;
            for (Map.Entry<String, GraphAnalyticsService.NodeCentrality> entry : centralities.entrySet()) {
                if (entry.getValue().betweennessCentrality > topBetw) {
                    topBetw = entry.getValue().betweennessCentrality;
                    topHub = entry.getKey();
                }
            }

            points.add(RollingMstPointDTO.builder()
                    .windowStart(sortedDates.get(start).toString())
                    .windowEnd(sortedDates.get(end).toString())
                    .averageCorrelation(round4(avgCorr))
                    .totalMstLength(round4(totalLength))
                    .maxEdgeDistance(round4(maxEdge))
                    .topHubSymbol(topHub)
                    .topHubBetweenness(round4(topBetw))
                    .build());
        }

        RollingMstResponseDTO response = RollingMstResponseDTO.builder()
                .windowDays(win)
                .stepDays(step)
                .stocksIncluded(nSyms)
                .totalWindows(points.size())
                .points(points)
                .build();

        rollingCache.put(cacheKey, response);
        return response;
    }

    private MarketGraphContext buildMarketContext(String period, LocalDate latestDate) {
        LocalDate startDate = calculateStartDate(period, latestDate);
        List<Stock> stocks = stockDAO.findByExchangeOrderBySymbolAsc(EXCHANGE);
        if (stocks.isEmpty()) stocks = stockDAO.findAll();

        List<StockPrice> prices = stockPriceDAO.findAllByExchangeAndDateFrom(EXCHANGE, startDate);

        Map<String, String> symbolToSector = new HashMap<>();
        Map<String, String> symbolToName = new HashMap<>();
        for (Stock s : stocks) {
            symbolToSector.put(s.getSymbol(), s.getSector() != null ? s.getSector() : "Other");
            symbolToName.put(s.getSymbol(), s.getCompanyName());
        }

        Map<String, Map<LocalDate, Double>> priceSeriesMap = new HashMap<>();
        for (StockPrice sp : prices) {
            Double effective = sp.getAdjustedClose() != null ? sp.getAdjustedClose() : sp.getClosePrice();
            if (effective != null && effective > 0) {
                priceSeriesMap.computeIfAbsent(sp.getStock().getSymbol(), k -> new HashMap<>())
                        .put(sp.getPriceDate(), effective);
            }
        }

        if (priceSeriesMap.size() < 2) {
            throw new IllegalStateException("Insufficient market price history in MySQL for whole-market graph.");
        }

        Map<String, Map<String, Double>> corrMatrix = correlationService.calculateCorrelationMatrix(priceSeriesMap);
        List<String> sortedSymbols = new ArrayList<>(corrMatrix.keySet());
        Collections.sort(sortedSymbols);
        Set<String> symbols = new LinkedHashSet<>(sortedSymbols);

        List<GraphEdge> allEdges = new ArrayList<>();
        for (String source : sortedSymbols) {
            Map<String, Double> row = corrMatrix.get(source);
            for (Map.Entry<String, Double> entry : row.entrySet()) {
                String target = entry.getKey();
                Double corr = entry.getValue();
                if (source.compareTo(target) < 0 && corr != null) {
                    double clamped = Math.max(-1.0, Math.min(1.0, corr));
                    double dist = Math.sqrt(2.0 * (1.0 - clamped));
                    allEdges.add(new GraphEdge(source, target, clamped, dist));
                }
            }
        }

        double avgCorr = allEdges.isEmpty()
                ? 0.0
                : round4(allEdges.stream().mapToDouble(GraphEdge::getCorrelation).average().orElse(0.0));

        return new MarketGraphContext(symbols, sortedSymbols, symbolToSector, symbolToName, allEdges, avgCorr);
    }

    private double pearsonSlice(double[] x, double[] y, int start, int end) {
        int n = end - start;
        if (n <= 1) return 0.0;
        double sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
        for (int i = start; i < end; i++) {
            double xi = x[i];
            double yi = y[i];
            sumX += xi;
            sumY += yi;
            sumXY += xi * yi;
            sumX2 += xi * xi;
            sumY2 += yi * yi;
        }
        double num = n * sumXY - sumX * sumY;
        double den = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
        return den == 0 ? 0.0 : num / den;
    }

    private List<CommunityDTO> toMarketCommunityDTOs(List<Community> communities, Map<String, String> symbolToSector) {
        List<CommunityDTO> list = new ArrayList<>();
        for (Community c : communities) {
            List<String> stocks = new ArrayList<>(c.getSymbols());
            Collections.sort(stocks);

            Map<String, Integer> sectorCounts = new HashMap<>();
            for (String s : stocks) {
                String sec = symbolToSector.getOrDefault(s, "Other");
                sectorCounts.put(sec, sectorCounts.getOrDefault(sec, 0) + 1);
            }
            String dominant = sectorCounts.entrySet().stream()
                    .max(Map.Entry.comparingByValue())
                    .map(Map.Entry::getKey)
                    .orElse("Mixed");

            list.add(CommunityDTO.builder()
                    .communityId(c.getId())
                    .stocks(stocks)
                    .portfolioStocks(stocks)
                    .stockCount(stocks.size())
                    .portfolioStockCount(stocks.size())
                    .portfolioExposure(stocks.size() / 50.0)
                    .concentrationLevel(stocks.size() >= 10 ? "HIGH" : (stocks.size() >= 5 ? "MEDIUM" : "LOW"))
                    .concentrationType("COMMUNITY")
                    .dominantSector(dominant)
                    .build());
        }
        list.sort((a, b) -> Integer.compare(b.getStockCount(), a.getStockCount()));
        return list;
    }

    private Map<String, Integer> mapSymbolToCommunity(List<Community> communities) {
        Map<String, Integer> map = new HashMap<>();
        for (Community c : communities) {
            for (String s : c.getSymbols()) map.put(s, c.getId());
        }
        return map;
    }

    private LocalDate calculateStartDate(String period, LocalDate refDate) {
        switch (period) {
            case "1M": return refDate.minusMonths(1);
            case "3M": return refDate.minusMonths(3);
            case "6M": return refDate.minusMonths(6);
            case "2Y": return refDate.minusYears(2);
            case "3Y": return refDate.minusYears(3);
            default: return refDate.minusYears(1);
        }
    }

    private String normalizeSymbol(String raw) {
        if (raw == null) return "";
        String cleaned = raw.trim().toUpperCase();
        if (cleaned.endsWith(".BSE")) cleaned = cleaned.substring(0, cleaned.length() - 4);
        else if (cleaned.endsWith(".NS")) cleaned = cleaned.substring(0, cleaned.length() - 3);
        return cleaned;
    }

    private double round4(double val) {
        if (Double.isNaN(val) || Double.isInfinite(val)) return 0.0;
        return Math.round(val * 10000.0) / 10000.0;
    }

    private static class MarketGraphContext {
        final Set<String> symbols;
        final List<String> sortedSymbols;
        final Map<String, String> symbolToSector;
        final Map<String, String> symbolToName;
        final List<GraphEdge> allEdges;
        final double averageCorrelation;

        MarketGraphContext(
                Set<String> symbols,
                List<String> sortedSymbols,
                Map<String, String> symbolToSector,
                Map<String, String> symbolToName,
                List<GraphEdge> allEdges,
                double averageCorrelation) {
            this.symbols = symbols;
            this.sortedSymbols = sortedSymbols;
            this.symbolToSector = symbolToSector;
            this.symbolToName = symbolToName;
            this.allEdges = allEdges;
            this.averageCorrelation = averageCorrelation;
        }
    }
}
