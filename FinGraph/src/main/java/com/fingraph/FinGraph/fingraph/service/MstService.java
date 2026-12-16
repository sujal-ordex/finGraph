package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.fingraph.model.Community;
import com.fingraph.FinGraph.fingraph.model.GraphEdge;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class MstService {

    /**
     * Computes a Minimum Spanning Tree using Kruskal's algorithm with
     * Disjoint Set Union (Union-by-Rank + Path Compression).
     *
     * Time complexity: O(E log E + V), dominated by sorting the E pairwise edges.
     */
    public List<GraphEdge> calculateMst(List<GraphEdge> edges, Set<String> nodes) {
        if (nodes == null || nodes.isEmpty()) return new ArrayList<>();

        List<GraphEdge> sortedEdges = new ArrayList<>(edges);
        Collections.sort(sortedEdges);

        Map<String, String> parent = new HashMap<>();
        Map<String, Integer> rank = new HashMap<>();
        for (String node : nodes) {
            parent.put(node, node);
            rank.put(node, 0);
        }

        List<GraphEdge> mst = new ArrayList<>();
        for (GraphEdge edge : sortedEdges) {
            if (!parent.containsKey(edge.getSource()) || !parent.containsKey(edge.getTarget())) {
                continue;
            }
            String rootA = find(parent, edge.getSource());
            String rootB = find(parent, edge.getTarget());

            if (!rootA.equals(rootB)) {
                mst.add(edge);
                unionByRank(parent, rank, rootA, rootB);
            }

            if (mst.size() == nodes.size() - 1) {
                break;
            }
        }

        return mst;
    }

    /**
     * Cutting the (k - 1) heaviest edges of the MST produces k clusters identical
     * to single-linkage hierarchical agglomerative clustering.
     */
    public List<Community> singleLinkageClusters(List<GraphEdge> mstEdges, Set<String> nodes, int k) {
        if (nodes == null || nodes.isEmpty()) return new ArrayList<>();
        int targetK = Math.max(1, Math.min(k, nodes.size()));

        // Sort MST edges ascending by distance and keep the (N - targetK) shortest edges
        List<GraphEdge> sortedMst = new ArrayList<>(mstEdges);
        Collections.sort(sortedMst);

        int edgesToKeep = Math.max(0, sortedMst.size() - (targetK - 1));
        Map<String, String> parent = new HashMap<>();
        Map<String, Integer> rank = new HashMap<>();
        for (String node : nodes) {
            parent.put(node, node);
            rank.put(node, 0);
        }

        for (int i = 0; i < edgesToKeep; i++) {
            GraphEdge edge = sortedMst.get(i);
            String rootA = find(parent, edge.getSource());
            String rootB = find(parent, edge.getTarget());
            if (!rootA.equals(rootB)) {
                unionByRank(parent, rank, rootA, rootB);
            }
        }

        Map<String, Community> grouped = new LinkedHashMap<>();
        List<String> sortedNodes = new ArrayList<>(nodes);
        Collections.sort(sortedNodes);
        int idCounter = 1;

        for (String node : sortedNodes) {
            String root = find(parent, node);
            Community comm = grouped.get(root);
            if (comm == null) {
                comm = new Community();
                comm.setId(idCounter++);
                grouped.put(root, comm);
            }
            comm.addSymbol(node);
        }

        return new ArrayList<>(grouped.values());
    }

    private String find(Map<String, String> parent, String i) {
        String p = parent.get(i);
        if (p == null) return i;
        if (!p.equals(i)) {
            parent.put(i, find(parent, p)); // Path compression
        }
        return parent.get(i);
    }

    private void unionByRank(Map<String, String> parent, Map<String, Integer> rank, String rootI, String rootJ) {
        if (rootI.equals(rootJ)) return;
        int rankI = rank.getOrDefault(rootI, 0);
        int rankJ = rank.getOrDefault(rootJ, 0);

        if (rankI < rankJ) {
            parent.put(rootI, rootJ);
        } else if (rankI > rankJ) {
            parent.put(rootJ, rootI);
        } else {
            parent.put(rootJ, rootI);
            rank.put(rootI, rankI + 1);
        }
    }
}
