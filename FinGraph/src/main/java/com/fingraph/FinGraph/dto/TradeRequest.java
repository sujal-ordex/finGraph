package com.fingraph.FinGraph.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class TradeRequest {
    @NotBlank(message = "Symbol cannot be empty")
    private String symbol;

    @NotNull(message = "Quantity cannot be null")
    @Min(value = 1, message = "Quantity must be at least 1")
    private Integer quantity;

    /**
     * Ignored by the server: trade execution price is always determined
     * authoritatively from the latest EOD close in MySQL.
     */
    private BigDecimal price;
}
