package com.fingraph.FinGraph.service;

import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class CorrelationService {

    /**
     * Calculates the pairwise Pearson correlation matrix for the given price series.
     * Aligns the prices by date before calculating returns and correlations.
     * 
     * @param priceSeriesMap Map of symbol to a map of Date -> Close Price
     * @return Correlation matrix Map<Symbol1, Map<Symbol2, Correlation>>
     */
    public Map<String, Map<String, Double>> calculateCorrelationMatrix(Map<String, Map<LocalDate, Double>> priceSeriesMap) {
        Set<String> symbols = priceSeriesMap.keySet();
        
        // Step 1: Align prices by common trading dates
        Set<LocalDate> commonDates = null;
        for (String sym : symbols) {
            Set<LocalDate> dates = priceSeriesMap.get(sym).keySet();
            if (commonDates == null) {
                commonDates = new HashSet<>(dates);
            } else {
                commonDates.retainAll(dates);
            }
        }

        List<LocalDate> sortedDates = new ArrayList<>();
        if (commonDates != null) {
            sortedDates.addAll(commonDates);
            Collections.sort(sortedDates);
        }

        // Step 2 & 3: Convert prices into returns
        Map<String, List<Double>> returnsMap = new HashMap<>();
        for (String sym : symbols) {
            List<Double> returns = new ArrayList<>();
            Map<LocalDate, Double> priceMap = priceSeriesMap.get(sym);

            for (int i = 1; i < sortedDates.size(); i++) {
                Double current = priceMap.get(sortedDates.get(i));
                Double prev = priceMap.get(sortedDates.get(i - 1));
                if (current != null && prev != null && prev > 0) {
                    returns.add((current - prev) / prev);
                } else {
                    returns.add(0.0);
                }
            }
            returnsMap.put(sym, returns);
        }

        // Step 4: Calculate Pearson correlation
        Map<String, Map<String, Double>> matrix = new HashMap<>();
        List<String> symList = new ArrayList<>(symbols);
        for (String s1 : symList) {
            matrix.put(s1, new HashMap<>());
            for (String s2 : symList) {
                if (s1.equals(s2)) {
                    matrix.get(s1).put(s2, 1.0);
                } else {
                    double corr = pearsonCorrelation(returnsMap.get(s1), returnsMap.get(s2));
                    matrix.get(s1).put(s2, round(corr));
                }
            }
        }

        return matrix;
    }

    private double pearsonCorrelation(List<Double> x, List<Double> y) {
        if (x == null || y == null || x.isEmpty() || y.isEmpty() || x.size() != y.size()) {
            return 0.0;
        }
        int n = x.size();
        double sumX = 0.0, sumY = 0.0, sumXY = 0.0, sumX2 = 0.0, sumY2 = 0.0;
        for (int i = 0; i < n; i++) {
            double xi = x.get(i);
            double yi = y.get(i);
            sumX += xi;
            sumY += yi;
            sumXY += xi * yi;
            sumX2 += xi * xi;
            sumY2 += yi * yi;
        }

        double numerator = n * sumXY - sumX * sumY;
        double denominator = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
        if (denominator == 0) return 0.0;
        return numerator / denominator;
    }

    private Double round(Double val) {
        if (val == null) return null;
        return Math.round(val * 10000.0) / 10000.0;
    }
}
