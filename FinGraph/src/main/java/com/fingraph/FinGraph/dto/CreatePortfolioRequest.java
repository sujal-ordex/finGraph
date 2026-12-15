package com.fingraph.FinGraph.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class CreatePortfolioRequest {
    @NotBlank(message = "Portfolio name cannot be empty")
    private String name;

    @NotNull(message = "Initial cash cannot be null")
    @DecimalMin(value = "0.01", message = "Initial cash must be greater than 0")
    private BigDecimal initialCash;
}
