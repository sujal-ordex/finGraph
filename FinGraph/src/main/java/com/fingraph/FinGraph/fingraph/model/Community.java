package com.fingraph.FinGraph.fingraph.model;

import lombok.Data;
import java.util.HashSet;
import java.util.Set;

@Data
public class Community {
    private int id;
    private Set<String> symbols = new HashSet<>();
    
    public void addSymbol(String symbol) {
        symbols.add(symbol);
    }
}
