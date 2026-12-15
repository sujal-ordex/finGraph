package com.fingraph.FinGraph.dao;

import com.fingraph.FinGraph.entity.Portfolio;
import com.fingraph.FinGraph.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PortfolioDAO extends JpaRepository<Portfolio, Long> {
    List<Portfolio> findByUser(User user);
    Optional<Portfolio> findByIdAndUser(Long id, User user);
}
