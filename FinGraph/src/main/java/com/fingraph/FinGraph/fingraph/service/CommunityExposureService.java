package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.fingraph.dto.CommunityDTO;
import com.fingraph.FinGraph.fingraph.model.Community;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class CommunityExposureService {

    public List<CommunityDTO> calculateExposure(List<Community> communities, Map<String, Double> portfolioWeights) {
        List<CommunityDTO> result = new ArrayList<>();

        for (Community comm : communities) {
            double exposure = 0.0;
            List<String> communityStocksInPortfolio = new ArrayList<>();
            
            for (String symbol : comm.getSymbols()) {
                if (portfolioWeights.containsKey(symbol)) {
                    exposure += portfolioWeights.get(symbol);
                    communityStocksInPortfolio.add(symbol);
                }
            }

            if (!communityStocksInPortfolio.isEmpty()) {
                String concentrationLevel = determineConcentrationLevel(exposure);
                result.add(CommunityDTO.builder()
                        .communityId(comm.getId())
                        .stocks(new ArrayList<>(comm.getSymbols()))
                        .stockCount(comm.getSymbols().size())
                        .portfolioExposure(exposure)
                        .concentrationLevel(concentrationLevel)
                        .build());
            }
        }

        // Sort by exposure descending
        result.sort((c1, c2) -> Double.compare(c2.getPortfolioExposure(), c1.getPortfolioExposure()));

        return result;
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
