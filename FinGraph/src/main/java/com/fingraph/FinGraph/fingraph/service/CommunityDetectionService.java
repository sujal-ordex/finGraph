package com.fingraph.FinGraph.fingraph.service;

import com.fingraph.FinGraph.fingraph.model.Community;
import com.fingraph.FinGraph.fingraph.model.GraphEdge;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class CommunityDetectionService {

    public List<Community> detectCommunities(List<GraphEdge> allEdges, Set<String> nodes, double threshold) {
        Map<String, List<String>> adjList = new HashMap<>();
        for (String node : nodes) {
            adjList.put(node, new ArrayList<>());
        }

        // Build adjacency list only for edges that pass the threshold
        for (GraphEdge edge : allEdges) {
            if (edge.getCorrelation() >= threshold) {
                adjList.get(edge.getSource()).add(edge.getTarget());
                adjList.get(edge.getTarget()).add(edge.getSource());
            }
        }

        Set<String> visited = new HashSet<>();
        List<Community> communities = new ArrayList<>();
        int communityId = 1;

        for (String node : nodes) {
            if (!visited.contains(node)) {
                Community community = new Community();
                community.setId(communityId++);
                
                // BFS
                Queue<String> queue = new LinkedList<>();
                queue.add(node);
                visited.add(node);

                while (!queue.isEmpty()) {
                    String current = queue.poll();
                    community.addSymbol(current);

                    for (String neighbor : adjList.get(current)) {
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
