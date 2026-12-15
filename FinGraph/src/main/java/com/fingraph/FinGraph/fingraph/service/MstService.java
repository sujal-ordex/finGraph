package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.fingraph.model.GraphEdge;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
public class MstService {

    public List<GraphEdge> calculateMst(List<GraphEdge> edges, Set<String> nodes) {
        if (nodes.isEmpty()) return new ArrayList<>();

        // Sort edges by distance ascending
        List<GraphEdge> sortedEdges = new ArrayList<>(edges);
        Collections.sort(sortedEdges);

        Map<String, String> parent = new HashMap<>();
        for (String node : nodes) {
            parent.put(node, node);
        }

        List<GraphEdge> mst = new ArrayList<>();

        for (GraphEdge edge : sortedEdges) {
            String rootA = find(parent, edge.getSource());
            String rootB = find(parent, edge.getTarget());

            if (!rootA.equals(rootB)) {
                mst.add(edge);
                union(parent, rootA, rootB);
            }

            if (mst.size() == nodes.size() - 1) {
                break;
            }
        }

        return mst;
    }

    private String find(Map<String, String> parent, String i) {
        if (parent.get(i).equals(i)) {
            return i;
        }
        String p = find(parent, parent.get(i));
        parent.put(i, p); // Path compression
        return p;
    }

    private void union(Map<String, String> parent, String i, String j) {
        String rootI = find(parent, i);
        String rootJ = find(parent, j);
        if (!rootI.equals(rootJ)) {
            parent.put(rootI, rootJ);
        }
    }
}
