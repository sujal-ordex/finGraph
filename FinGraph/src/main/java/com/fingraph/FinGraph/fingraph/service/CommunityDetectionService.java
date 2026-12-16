package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.fingraph.model.Community;
import com.fingraph.FinGraph.fingraph.model.GraphEdge;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class CommunityDetectionService {

    /**
     * Threshold-based connected components using BFS.
     * Complexity: O(V + E).
     */
    public List<Community> detectCommunities(List<GraphEdge> allEdges, Set<String> nodes, double threshold) {
        Map<String, List<String>> adjList = new HashMap<>();
        for (String node : nodes) {
            adjList.put(node, new ArrayList<>());
        }

        for (GraphEdge edge : allEdges) {
            if (edge.getCorrelation() >= threshold
                    && adjList.containsKey(edge.getSource())
                    && adjList.containsKey(edge.getTarget())) {
                adjList.get(edge.getSource()).add(edge.getTarget());
                adjList.get(edge.getTarget()).add(edge.getSource());
            }
        }

        return extractConnectedComponents(adjList, nodes);
    }

    /**
     * Girvan-Newman community detection using Brandes BFS edge-betweenness.
     * Iteratively removes the highest edge-betweenness bridge edge from the thresholded graph
     * (or MST if the thresholded graph has fewer than V/2 edges), selecting the partition
     * with maximum Newman-Girvan modularity Q (or stopping at targetCommunities if specified > 0).
     *
     * Complexity: O(K * V * E) where K is the number of removed bridge edges.
     */
    public List<Community> detectCommunitiesGirvanNewman(
            List<GraphEdge> graphEdges,
            Set<String> nodes,
            double threshold,
            int targetCommunities) {
        if (nodes == null || nodes.isEmpty()) return new ArrayList<>();
        if (nodes.size() == 1) return extractConnectedComponents(Map.of(nodes.iterator().next(), List.of()), nodes);

        // Build base graph from edges passing threshold
        List<GraphEdge> activeEdges = new ArrayList<>();
        for (GraphEdge edge : graphEdges) {
            if (edge.getCorrelation() >= threshold
                    && nodes.contains(edge.getSource())
                    && nodes.contains(edge.getTarget())) {
                activeEdges.add(edge);
            }
        }

        // If threshold graph is empty, nothing can split further
        if (activeEdges.isEmpty()) {
            return detectCommunities(graphEdges, nodes, threshold);
        }

        Map<String, Set<String>> adj = buildAdjacencySet(nodes, activeEdges);
        // Keep original edges for modularity Q evaluation
        Map<String, Set<String>> originalAdj = copyAdjacency(adj);
        int m = activeEdges.size();

        List<Community> bestPartition = extractConnectedComponentsFromSets(adj, nodes);
        double bestModularity = computeModularity(bestPartition, originalAdj, m);

        int maxRemovals = activeEdges.size();
        for (int step = 0; step < maxRemovals; step++) {
            Map<String, Double> edgeBetweenness = computeEdgeBetweenness(adj, nodes);
            if (edgeBetweenness.isEmpty()) break;

            String bestEdgeKey = null;
            double maxBetw = -1.0;
            for (Map.Entry<String, Double> e : edgeBetweenness.entrySet()) {
                if (e.getValue() > maxBetw) {
                    maxBetw = e.getValue();
                    bestEdgeKey = e.getKey();
                }
            }
            if (bestEdgeKey == null) break;

            String[] parts = bestEdgeKey.split("\\|\\|");
            adj.get(parts[0]).remove(parts[1]);
            adj.get(parts[1]).remove(parts[0]);

            List<Community> current = extractConnectedComponentsFromSets(adj, nodes);
            if (targetCommunities > 0 && current.size() >= targetCommunities) {
                return current;
            }

            double q = computeModularity(current, originalAdj, m);
            if (q > bestModularity) {
                bestModularity = q;
                bestPartition = current;
            }
        }

        return bestPartition;
    }

    /**
     * Measures how well correlation communities align with NSE industry sectors:
     * Purity = (sum over communities of max sector count in community) / total nodes.
     */
    public double calculateSectorPurity(List<Community> communities, Map<String, String> symbolToSector) {
        if (communities == null || communities.isEmpty() || symbolToSector == null || symbolToSector.isEmpty()) {
            return 0.0;
        }
        int correct = 0;
        int total = 0;
        for (Community comm : communities) {
            Map<String, Integer> sectorCounts = new HashMap<>();
            for (String sym : comm.getSymbols()) {
                String sector = symbolToSector.getOrDefault(sym, "Other");
                sectorCounts.put(sector, sectorCounts.getOrDefault(sector, 0) + 1);
                total++;
            }
            int maxSector = sectorCounts.values().stream().mapToInt(Integer::intValue).max().orElse(0);
            correct += maxSector;
        }
        return total > 0 ? Math.round(((double) correct / total) * 10000.0) / 10000.0 : 0.0;
    }

    public double computeModularity(List<Community> communities, List<GraphEdge> edges, Set<String> nodes, double threshold) {
        List<GraphEdge> filtered = new ArrayList<>();
        for (GraphEdge e : edges) {
            if (e.getCorrelation() >= threshold && nodes.contains(e.getSource()) && nodes.contains(e.getTarget())) {
                filtered.add(e);
            }
        }
        if (filtered.isEmpty()) return 0.0;
        return computeModularity(communities, buildAdjacencySet(nodes, filtered), filtered.size());
    }

    private double computeModularity(List<Community> communities, Map<String, Set<String>> adj, int m) {
        if (m == 0) return 0.0;
        double twoM = 2.0 * m;
        double q = 0.0;

        for (Community c : communities) {
            List<String> syms = new ArrayList<>(c.getSymbols());
            for (String u : syms) {
                int degU = adj.getOrDefault(u, Set.of()).size();
                for (String v : syms) {
                    int degV = adj.getOrDefault(v, Set.of()).size();
                    double aUV = adj.getOrDefault(u, Set.of()).contains(v) ? 1.0 : 0.0;
                    q += (aUV - (degU * degV) / twoM);
                }
            }
        }
        return q / twoM;
    }

    private Map<String, Double> computeEdgeBetweenness(Map<String, Set<String>> adj, Set<String> nodes) {
        Map<String, Double> betweenness = new HashMap<>();

        for (String source : nodes) {
            Deque<String> stack = new ArrayDeque<>();
            Map<String, List<String>> predecessors = new HashMap<>();
            Map<String, Integer> sigma = new HashMap<>();
            Map<String, Integer> dist = new HashMap<>();

            for (String v : nodes) {
                predecessors.put(v, new ArrayList<>());
                sigma.put(v, 0);
                dist.put(v, -1);
            }

            sigma.put(source, 1);
            dist.put(source, 0);
            Queue<String> queue = new LinkedList<>();
            queue.add(source);

            while (!queue.isEmpty()) {
                String v = queue.poll();
                stack.push(v);
                int dv = dist.get(v);
                for (String w : adj.getOrDefault(v, Set.of())) {
                    if (dist.get(w) < 0) {
                        queue.add(w);
                        dist.put(w, dv + 1);
                    }
                    if (dist.get(w) == dv + 1) {
                        sigma.put(w, sigma.get(w) + sigma.get(v));
                        predecessors.get(w).add(v);
                    }
                }
            }

            Map<String, Double> delta = new HashMap<>();
            for (String v : nodes) delta.put(v, 0.0);

            while (!stack.isEmpty()) {
                String w = stack.pop();
                double coeff = (1.0 + delta.get(w)) / Math.max(1, sigma.get(w));
                for (String v : predecessors.get(w)) {
                    double flow = sigma.get(v) * coeff;
                    String key = edgeKey(v, w);
                    betweenness.put(key, betweenness.getOrDefault(key, 0.0) + flow);
                    delta.put(v, delta.get(v) + flow);
                }
            }
        }

        // Undirected graph: divide by 2
        betweenness.replaceAll((k, v) -> v / 2.0);
        return betweenness;
    }

    private String edgeKey(String u, String v) {
        return u.compareTo(v) < 0 ? u + "||" + v : v + "||" + u;
    }

    private Map<String, Set<String>> buildAdjacencySet(Set<String> nodes, List<GraphEdge> edges) {
        Map<String, Set<String>> adj = new HashMap<>();
        for (String node : nodes) adj.put(node, new LinkedHashSet<>());
        for (GraphEdge e : edges) {
            adj.get(e.getSource()).add(e.getTarget());
            adj.get(e.getTarget()).add(e.getSource());
        }
        return adj;
    }

    private Map<String, Set<String>> copyAdjacency(Map<String, Set<String>> adj) {
        Map<String, Set<String>> copy = new HashMap<>();
        for (Map.Entry<String, Set<String>> e : adj.entrySet()) {
            copy.put(e.getKey(), new LinkedHashSet<>(e.getValue()));
        }
        return copy;
    }

    private List<Community> extractConnectedComponents(Map<String, List<String>> adjList, Set<String> nodes) {
        Map<String, Set<String>> setAdj = new HashMap<>();
        for (String n : nodes) {
            setAdj.put(n, new LinkedHashSet<>(adjList.getOrDefault(n, List.of())));
        }
        return extractConnectedComponentsFromSets(setAdj, nodes);
    }

    private List<Community> extractConnectedComponentsFromSets(Map<String, Set<String>> adjList, Set<String> nodes) {
        Set<String> visited = new HashSet<>();
        List<Community> communities = new ArrayList<>();
        List<String> sortedNodes = new ArrayList<>(nodes);
        Collections.sort(sortedNodes);
        int communityId = 1;

        for (String node : sortedNodes) {
            if (!visited.contains(node)) {
                Community community = new Community();
                community.setId(communityId++);

                Queue<String> queue = new LinkedList<>();
                queue.add(node);
                visited.add(node);

                while (!queue.isEmpty()) {
                    String current = queue.poll();
                    community.addSymbol(current);

                    for (String neighbor : adjList.getOrDefault(current, Set.of())) {
                        if (!visited.contains(neighbor)) {
                            visited.add(neighbor);
                            queue.add(neighbor);
                        }
                    }
                }
                communities.add(community);
            }
        }
        return communities;
    }
}
