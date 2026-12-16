package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.fingraph.dto.MstEdgeDTO;
import com.fingraph.FinGraph.fingraph.dto.ShortestPathResponseDTO;
import com.fingraph.FinGraph.fingraph.model.GraphEdge;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class GraphAnalyticsService {

    public static class NodeCentrality {
        public final int degree;
        public final double weightedDegree;
        public final double betweennessCentrality;

        public NodeCentrality(int degree, double weightedDegree, double betweennessCentrality) {
            this.degree = degree;
            this.weightedDegree = weightedDegree;
            this.betweennessCentrality = betweennessCentrality;
        }
    }

    /**
     * Computes degree, weighted degree (sum of 1/(1 + distance)), and Brandes
     * normalized betweenness centrality on the MST.
     *
     * Complexity: O(V * (V + E_mst)) = O(V^2) since E_mst = V - 1.
     */
    public Map<String, NodeCentrality> computeMstCentrality(Set<String> nodes, List<GraphEdge> mstEdges) {
        Map<String, List<GraphEdge>> adj = new HashMap<>();
        for (String node : nodes) {
            adj.put(node, new ArrayList<>());
        }
        for (GraphEdge e : mstEdges) {
            if (adj.containsKey(e.getSource()) && adj.containsKey(e.getTarget())) {
                adj.get(e.getSource()).add(e);
                adj.get(e.getTarget()).add(new GraphEdge(e.getTarget(), e.getSource(), e.getCorrelation(), e.getDistance()));
            }
        }

        Map<String, Double> betweenness = new HashMap<>();
        for (String node : nodes) betweenness.put(node, 0.0);

        // Brandes' algorithm (unweighted BFS shortest paths on the tree)
        for (String s : nodes) {
            Deque<String> stack = new ArrayDeque<>();
            Map<String, List<String>> predecessors = new HashMap<>();
            Map<String, Integer> sigma = new HashMap<>();
            Map<String, Integer> dist = new HashMap<>();

            for (String v : nodes) {
                predecessors.put(v, new ArrayList<>());
                sigma.put(v, 0);
                dist.put(v, -1);
            }

            sigma.put(s, 1);
            dist.put(s, 0);
            Queue<String> queue = new LinkedList<>();
            queue.add(s);

            while (!queue.isEmpty()) {
                String v = queue.poll();
                stack.push(v);
                int dv = dist.get(v);
                for (GraphEdge edge : adj.get(v)) {
                    String w = edge.getTarget();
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
                    delta.put(v, delta.get(v) + sigma.get(v) * coeff);
                }
                if (!w.equals(s)) {
                    betweenness.put(w, betweenness.get(w) + delta.get(w));
                }
            }
        }

        int n = nodes.size();
        double normFactor = n > 2 ? ((n - 1) * (n - 2)) / 2.0 : 1.0;

        Map<String, NodeCentrality> result = new HashMap<>();
        for (String node : nodes) {
            List<GraphEdge> incident = adj.get(node);
            int degree = incident.size();
            double weightedDegree = incident.stream()
                    .mapToDouble(e -> 1.0 / (1.0 + Math.max(0.0, e.getDistance())))
                    .sum();
            // Brandes accumulates each undirected pair twice
            double normalizedBetw = n > 2 ? (betweenness.get(node) / 2.0) / normFactor : 0.0;
            result.put(node, new NodeCentrality(degree, round4(weightedDegree), round4(normalizedBetw)));
        }

        return result;
    }

    /**
     * Runs Dijkstra's shortest-path algorithm on both:
     * 1) Filtered correlation network (strong correlation edges rho >= minEdgeCorrelation, plus MST backbone for reachability)
     * 2) Minimum Spanning Tree (unique backbone path)
     *
     * Complexity: O((V + E) log V).
     */
    public ShortestPathResponseDTO findShortestPath(
            Set<String> nodes,
            List<GraphEdge> allEdges,
            List<GraphEdge> mstEdges,
            String source,
            String target,
            String period,
            double minEdgeCorrelation) {

        if (!nodes.contains(source) || !nodes.contains(target)) {
            throw new IllegalArgumentException("Source or target stock not found in analyzed universe.");
        }

        GraphEdge directEdge = allEdges.stream()
                .filter(e -> (e.getSource().equals(source) && e.getTarget().equals(target))
                        || (e.getSource().equals(target) && e.getTarget().equals(source)))
                .findFirst()
                .orElse(null);

        double directCorr = directEdge != null ? directEdge.getCorrelation() : (source.equals(target) ? 1.0 : 0.0);
        double directDist = directEdge != null ? directEdge.getDistance() : (source.equals(target) ? 0.0 : Math.sqrt(2.0));

        // Build filtered network: edges with corr >= minEdgeCorrelation union MST backbone
        Set<String> mstKeys = new HashSet<>();
        List<GraphEdge> networkEdges = new ArrayList<>();
        for (GraphEdge e : mstEdges) {
            mstKeys.add(edgeKey(e.getSource(), e.getTarget()));
            networkEdges.add(e);
        }
        for (GraphEdge e : allEdges) {
            if (e.getCorrelation() >= minEdgeCorrelation && !mstKeys.contains(edgeKey(e.getSource(), e.getTarget()))) {
                networkEdges.add(e);
            }
        }

        PathResult networkResult = dijkstra(nodes, networkEdges, source, target);
        PathResult mstResult = dijkstra(nodes, mstEdges, source, target);

        String summary = source.equals(target)
                ? "Same stock selected."
                : String.format(Locale.US,
                        "%s to %s: direct correlation %.2f (distance %.3f); MST path takes %d hop(s) via %s (total distance %.3f).",
                        source, target, directCorr, directDist,
                        mstResult.edges.size(), String.join(" -> ", mstResult.path), mstResult.totalDistance);

        return ShortestPathResponseDTO.builder()
                .source(source)
                .target(target)
                .period(period)
                .directCorrelation(round4(directCorr))
                .directDistance(round4(directDist))
                .networkPath(networkResult.path)
                .networkPathEdges(toDtos(networkResult.edges))
                .networkPathDistance(round4(networkResult.totalDistance))
                .mstPath(mstResult.path)
                .mstPathEdges(toDtos(mstResult.edges))
                .mstPathDistance(round4(mstResult.totalDistance))
                .reachable(!mstResult.path.isEmpty())
                .summary(summary)
                .build();
    }

    private PathResult dijkstra(Set<String> nodes, List<GraphEdge> edges, String source, String target) {
        Map<String, List<GraphEdge>> adj = new HashMap<>();
        for (String n : nodes) adj.put(n, new ArrayList<>());
        for (GraphEdge e : edges) {
            if (adj.containsKey(e.getSource()) && adj.containsKey(e.getTarget())) {
                adj.get(e.getSource()).add(e);
                adj.get(e.getTarget()).add(new GraphEdge(e.getTarget(), e.getSource(), e.getCorrelation(), e.getDistance()));
            }
        }

        Map<String, Double> dist = new HashMap<>();
        Map<String, String> prevNode = new HashMap<>();
        Map<String, GraphEdge> prevEdge = new HashMap<>();
        for (String n : nodes) dist.put(n, Double.POSITIVE_INFINITY);
        dist.put(source, 0.0);

        PriorityQueue<Map.Entry<String, Double>> pq = new PriorityQueue<>(Map.Entry.comparingByValue());
        pq.add(Map.entry(source, 0.0));
        Set<String> settled = new HashSet<>();

        while (!pq.isEmpty()) {
            Map.Entry<String, Double> curr = pq.poll();
            String u = curr.getKey();
            if (!settled.add(u)) continue;
            if (u.equals(target)) break;

            for (GraphEdge edge : adj.get(u)) {
                String v = edge.getTarget();
                if (settled.contains(v)) continue;
                double weight = Math.max(0.0001, edge.getDistance());
                double alt = dist.get(u) + weight;
                if (alt < dist.get(v)) {
                    dist.put(v, alt);
                    prevNode.put(v, u);
                    prevEdge.put(v, edge);
                    pq.add(Map.entry(v, alt));
                }
            }
        }

        if (Double.isInfinite(dist.get(target))) {
            return new PathResult(List.of(), List.of(), 0.0);
        }

        List<String> path = new ArrayList<>();
        List<GraphEdge> pathEdges = new ArrayList<>();
        String step = target;
        while (step != null) {
            path.add(step);
            GraphEdge e = prevEdge.get(step);
            if (e != null) {
                pathEdges.add(new GraphEdge(e.getSource(), e.getTarget(), e.getCorrelation(), e.getDistance()));
            }
            step = prevNode.get(step);
        }
        Collections.reverse(path);
        Collections.reverse(pathEdges);
        return new PathResult(path, pathEdges, dist.get(target));
    }

    private List<MstEdgeDTO> toDtos(List<GraphEdge> edges) {
        List<MstEdgeDTO> list = new ArrayList<>();
        for (GraphEdge e : edges) {
            list.add(MstEdgeDTO.builder()
                    .source(e.getSource())
                    .target(e.getTarget())
                    .correlation(round4(e.getCorrelation()))
                    .distance(round4(e.getDistance()))
                    .build());
        }
        return list;
    }

    private String edgeKey(String u, String v) {
        return u.compareTo(v) < 0 ? u + "||" + v : v + "||" + u;
    }

    private double round4(double val) {
        if (Double.isNaN(val) || Double.isInfinite(val)) return 0.0;
        return Math.round(val * 10000.0) / 10000.0;
    }

    private static class PathResult {
        final List<String> path;
        final List<GraphEdge> edges;
        final double totalDistance;

        PathResult(List<String> path, List<GraphEdge> edges, double totalDistance) {
            this.path = path;
            this.edges = edges;
            this.totalDistance = totalDistance;
        }
    }
}
