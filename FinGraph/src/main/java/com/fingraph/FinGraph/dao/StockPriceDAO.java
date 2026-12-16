package com.fingraph.FinGraph.dao;

import com.fingraph.FinGraph.entity.StockPrice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface StockPriceDAO extends JpaRepository<StockPrice, Long> {
    List<StockPrice> findByStockIdOrderByPriceDateAsc(Long stockId);

    List<StockPrice> findTop2ByStockIdOrderByPriceDateDesc(Long stockId);

    Optional<StockPrice> findByStockIdAndPriceDate(Long stockId, LocalDate priceDate);

    List<StockPrice> findByStockIdAndPriceDateGreaterThanEqualOrderByPriceDateAsc(Long stockId, LocalDate priceDate);

    @Query("SELECT sp FROM StockPrice sp JOIN FETCH sp.stock s WHERE s.exchange = :exchange AND sp.priceDate >= :startDate ORDER BY sp.priceDate ASC")
    List<StockPrice> findAllByExchangeAndDateFrom(@Param("exchange") String exchange, @Param("startDate") LocalDate startDate);

    @Query("SELECT MAX(sp.priceDate) FROM StockPrice sp JOIN sp.stock s WHERE s.exchange = :exchange")
    Optional<LocalDate> findLatestPriceDateByExchange(@Param("exchange") String exchange);
}
