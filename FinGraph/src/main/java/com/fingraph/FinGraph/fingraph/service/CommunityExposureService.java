package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.fingraph.dto.CommunityDTO;
import com.fingraph.FinGraph.fingraph.model.Community;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class CommunityExposureService {

    public List<CommunityDTO> calculateExposure(List<Community> communities, Map<String, Double> portfolioWeights) {
        return calculateExposure(communities, portfolioWeights, Map.of());
    }

    public List<CommunityDTO> calculateExposure(
            List<Community> communities,
            Map<String, Double> portfolioWeights,
            Map<String, String> symbolToSector) {
        List<CommunityDTO> result = new ArrayList<>();

        for (Community comm : communities) {
            double exposure = 0.0;
            List<String> communityStocksInPortfolio = new ArrayList<>();

            List<String> sortedStocks = new ArrayList<>(comm.getSymbols());
            Collections.sort(sortedStocks);

            for (String symbol : sortedStocks) {
                if (portfolioWeights.containsKey(symbol)) {
                    exposure += portfolioWeights.get(symbol);
                    communityStocksInPortfolio.add(symbol);
                }
            }

            if (!communityStocksInPortfolio.isEmpty()) {
                String concentrationLevel = determineConcentrationLevel(exposure);
                String concentrationType = communityStocksInPortfolio.size() >= 2 ? "COMMUNITY" : "SINGLE_STOCK";
                String dominantSector = resolveDominantSector(sortedStocks, symbolToSector);

                result.add(CommunityDTO.builder()
                        .communityId(comm.getId())
                        .stocks(sortedStocks)
                        .portfolioStocks(communityStocksInPortfolio)
                        .stockCount(sortedStocks.size())
                        .portfolioStockCount(communityStocksInPortfolio.size())
                        .portfolioExposure(exposure)
                        .concentrationLevel(concentrationLevel)
                        .concentrationType(concentrationType)
                        .dominantSector(dominantSector)
                        .build());
            }
        }

        result.sort((c1, c2) -> Double.compare(c2.getPortfolioExposure(), c1.getPortfolioExposure()));
        return result;
    }

    private String resolveDominantSector(List<String> stocks, Map<String, String> symbolToSector) {
        if (symbolToSector == null || symbolToSector.isEmpty()) return null;
        Map<String, Integer> counts = new HashMap<>();
        for (String s : stocks) {
            String sec = symbolToSector.get(s);
            if (sec != null && !sec.isBlank()) {
                counts.put(sec, counts.getOrDefault(sec, 0) + 1);
            }
        }
        return counts.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(null);
    }

    private String determineConcentrationLevel(double exposure) {
        if (exposure >= 0.50) {
            return "HIGH";
        } else if (exposure >= 0.30) {
            return "MEDIUM";
        } else {
            return "LOW";
        }
    }
}
