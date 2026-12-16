# FinGraph Architecture, API Flow & Entity Relationship Documentation

> **Scope Statement:** FinGraph is an **end-of-day (EOD) paper-trading and portfolio-risk tool for NIFTY 50 Indian equities (INR)**, focused on graph-based correlation analysis. All runtime Spring Boot services read exclusively from MySQL, populated by an offline/nightly NSE EOD ingestion script (`scripts/ingest_nse_eod.mjs`).

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Backend Architecture](#2-backend-architecture)
3. [Package Structure](#3-package-structure)
4. [Complete API Documentation](#4-complete-api-documentation)
5. [Offline EOD Data Ingestion (`scripts/ingest_nse_eod.mjs`)](#5-offline-eod-data-ingestion)
6. [Stock Business Logic & Calculations](#6-stock-business-logic--calculations)
7. [Graph Algorithms (`fingraph` Engine)](#7-graph-algorithms)
8. [Entity Relationship Documentation](#8-entity-relationship-documentation)
9. [Database Architecture](#9-database-architecture)
10. [End-to-End Application Flows](#10-end-to-end-application-flows)
11. [Security & Authentication](#11-security--authentication)
12. [Dependencies & Configuration](#12-dependencies--configuration)
13. [Complete System Flow Diagram](#13-complete-system-flow-diagram)

---

## 1. Project Overview

**FinGraph** is a full-stack Indian equity research, paper-trading portfolio management, and graph-theoretic risk analysis platform built around the **NIFTY 50** universe.

- **Backend Stack:** Java 17, Spring Boot `4.1.1` (`spring-boot-starter-webmvc`, `spring-boot-starter-data-jpa`, `spring-boot-starter-security`, `spring-boot-starter-validation`), Hibernate ORM, MySQL (`mysql-connector-j`), `jjwt` `0.13.0`, Jackson Databind, Lombok.
- **Market Data Ingestion:** Standalone Node.js script (`scripts/ingest_nse_eod.mjs`) fetching NSE NIFTY 50 constituents (`ind_nifty50list.csv`), 3-year split-adjusted historical OHLCV (`.NS`), and daily NSE UDiFF Bhavcopy ZIPs into MySQL.
- **Frontend Stack:** React 19 (Vite 8), React Router 7, Bootstrap 5, Recharts, `react-force-graph-2d`.
- **Application Entry Point:** `com.fingraph.FinGraph.FinGraphApplication` running on `${PORT:8080}` with active profile `${SPRING_PROFILES_ACTIVE:dev}`.

### Core Capabilities
1. **Authentication & Profiles:** Local username/password signup & login with BCrypt hashing and stateless HMAC-SHA JWTs, plus optional profile management (`firstName`, `lastName`, `bio`).
2. **NIFTY 50 EOD Research & Discovery:** MySQL-backed stock search (by symbol, company name, or NSE sector), stock detail quotes & 3-year OHLCV charts, market breadth, and equal-weight sector performance.
3. **Stock Comparison:** Side-by-side comparison (`2–4` NIFTY 50 stocks) computing period return, sample annualized volatility, maximum drawdown, 52-week range, and pairwise Pearson correlation.
4. **Paper-Trading Engine (INR, Server-Enforced EOD Price):** Virtual INR portfolios storing `initialCapital` and `realizedPnl`, executing `BUY` / `SELL` orders strictly at the latest MySQL EOD close price, tracking weighted average cost and unrealised/realised P&L.
5. **Portfolio Risk & Graph Network Analytics:** Annualized Sharpe ratio (`6.5%` India 91-day T-bill proxy), Kruskal's MST (Union-by-Rank + Path Compression), Brandes betweenness centrality, Dijkstra shortest paths, Threshold BFS vs. Girvan–Newman communities, Single-Linkage MST cuts, hidden multi-stock concentration detection, and 3-year rolling-window MSTs.

---

## 2. Backend Architecture

### 2.1 Layered Architecture

1. **Security Layer (`security`):** `JwtAuthFilter` (`OncePerRequestFilter`) intercepts protected requests, validates the Bearer JWT via `AuthUtil`, loads `User` via `UserDAO`, and populates `SecurityContextHolder`.
2. **REST Controller Layer (`rest`, `fingraph.controller`):** `@RestController` endpoints handle HTTP requests, Bean Validation (`@Valid`), ownership verification, and `ResponseEntity<T>` serialization.
3. **Exception Handling Layer (`error`):** `GlobalExceptionHandler` (`@ControllerAdvice`) maps `IllegalArgumentException`, `IllegalStateException`, `AuthenticationException`, `AccessDeniedException`, `MethodArgumentNotValidException`, and `Exception` into structured JSON responses.
4. **Service & Graph Engine Layer (`service`, `fingraph.service`):** Executes transactional trading rules, quantitative finance calculations, and pure-Java graph algorithms.
5. **Data Access Layer (`dao`):** Spring Data JPA `JpaRepository` interfaces executing parameterized queries and JPQL `JOIN FETCH` bulk loads against MySQL.
6. **Persistence Layer (`entity`):** Hibernate JPA entities (`User`, `UserProfile`, `Portfolio`, `Holding`, `Stock`, `StockPrice`, `Transaction`) plus in-memory graph models (`GraphEdge`, `Community`) and DTOs (`dto`, `fingraph.dto`).

### 2.2 Component Architecture Diagram

```mermaid
flowchart TB
    FE["React Frontend (Vite / Port 5173)"]

    subgraph SpringSecurity["Security Layer"]
        WSC["WebSecurityConfig (SecurityFilterChain + CORS)"]
        JAF["JwtAuthFilter (OncePerRequestFilter)"]
        AU["AuthUtil (JJWT HMAC-SHA)"]
        EP["JwtAuthenticationEntryPoint / CustomAccessDeniedHandler"]
    end

    subgraph Controllers["REST Controller Layer"]
        AC["AuthController (/auth)"]
        UPC["UserProfileController (/api/v1/profile)"]
        SC["StockController (/api/v1/stocks)"]
        PC["PortfolioController (/api/portfolios)"]
        RAC["RiskAnalysisController (/api/portfolios)"]
        FGC["FinGraphController (/api/v1/portfolios)"]
        MGC["MarketGraphController (/api/v1/market-graph)"]
        DC["DashboardController (/api/v1/dashboard)"]
    end

    subgraph Services["Business & Quantitative Service Layer"]
        AS["AuthService"]
        UPS["UserProfileService"]
        SS["StockService"]
        SCS["StockCompareService"]
        CS["CorrelationService"]
        PS["PortfolioService"]
        RAS["RiskAnalysisService"]
        DS["DashboardService"]
        subgraph GraphEngine["FinGraph Engine (fingraph.service)"]
            FGS["FinGraphService"]
            MGS["MarketGraphService"]
            MST["MstService (Kruskal + Union-by-Rank DSU)"]
            CDS["CommunityDetectionService (BFS + Girvan-Newman)"]
            GAS["GraphAnalyticsService (Brandes + Dijkstra)"]
            CES["CommunityExposureService"]
        end
    end

    subgraph Persistence["JPA / Hibernate Layer (dao + entity)"]
        UDAO["UserDAO / UserProfileDAO"]
        SDAO["StockDAO / StockPriceDAO"]
        PDAO["PortfolioDAO / HoldingDAO / TransactionDAO"]
    end

    DB[("MySQL Database (fingraph)")]
    ING["scripts/ingest_nse_eod.mjs (Offline / Nightly)"]

    FE -->|"HTTP + Bearer JWT"| WSC
    WSC --> JAF --> AU
    JAF --> Controllers
    WSC -.->|"401 / 403"| EP

    AC --> AS --> UDAO
    UPC --> UPS --> UDAO
    SC --> SS --> SDAO
    SC --> SCS --> CS
    SCS --> SDAO
    PC --> PS --> PDAO
    PS --> SDAO
    RAC --> RAS --> SS
    RAS --> CS
    RAS --> PDAO
    RAS --> SDAO
    DC --> DS --> PS
    DS --> RAS
    DS --> FGS
    FGC --> FGS
    MGC --> MGS
    FGS & MGS --> CS & MST & CDS & GAS
    FGS --> CES
    FGS --> PDAO
    FGS & MGS --> SDAO

    Persistence -->|"Spring Data JPA / Hibernate"| DB
    ING -->|"Backfill & Nightly Bhavcopy Upsert"| DB
```

---

## 3. Package Structure

Base package: `com.fingraph.FinGraph` (`FinGraph/src/main/java/com/fingraph/FinGraph`)

| Package | Responsibility | Classes |
|---|---|---|
| `com.fingraph.FinGraph` | Spring Boot entry point | `FinGraphApplication` |
| `com.fingraph.FinGraph.config` | Spring beans (`AuthenticationManager`, `PasswordEncoder`, `RestTemplate`, `ObjectMapper`) | `AppConfig` |
| `com.fingraph.FinGraph.security` | Stateless JWT auth, CORS, security chain | `WebSecurityConfig`, `JwtAuthFilter`, `AuthUtil`, `AuthService`, `CustomUserDetailsService`, `JwtAuthenticationEntryPoint`, `CustomAccessDeniedHandler` |
| `com.fingraph.FinGraph.rest` | Core REST controllers | `AuthController`, `UserProfileController`, `StockController`, `PortfolioController`, `RiskAnalysisController`, `DashboardController` |
| `com.fingraph.FinGraph.service` | Domain & quantitative services | `StockService`, `StockCompareService`, `CorrelationService`, `PortfolioService`, `RiskAnalysisService`, `DashboardService`, `UserProfileService` |
| `com.fingraph.FinGraph.dao` | Spring Data JPA repositories | `UserDAO`, `UserProfileDAO`, `StockDAO`, `StockPriceDAO`, `PortfolioDAO`, `HoldingDAO`, `TransactionDAO` |
| `com.fingraph.FinGraph.entity` | JPA `@Entity` classes | `User`, `UserProfile`, `Stock`, `StockPrice`, `Portfolio`, `Holding`, `Transaction` |
| `com.fingraph.FinGraph.dto` | Request / response DTOs | `LoginDTO`, `SignupDTO`, `UserProfileDTO`, `StockSearchResponseDTO`, `StockDetailDTO`, `StockQuoteDTO`, `StockPriceDTO`, `StockCardDTO`, `SectorSummaryDTO`, `StockExploreResponseDTO`, `StockCompareInfoDTO`, `StockCompareResponseDTO`, `CreatePortfolioRequest`, `TradeRequest`, `PortfolioResponse`, `PortfolioHoldingResponse`, `PortfolioTransactionResponse`, `RiskAnalysisResponse`, `RiskHoldingDTO`, `DashboardResponseDTO`, `HoldingDTO`, `TransactionDTO`, `RiskHighlightDTO`, `FinGraphHighlightDTO` |
| `com.fingraph.FinGraph.error` | Global REST exception handler | `GlobalExceptionHandler` |
| `com.fingraph.FinGraph.fingraph.controller` | Graph REST controllers | `FinGraphController`, `MarketGraphController` |
| `com.fingraph.FinGraph.fingraph.service` | Graph construction, MST, centrality, Dijkstra, clustering, exposure | `FinGraphService`, `MarketGraphService`, `MstService`, `CommunityDetectionService`, `GraphAnalyticsService`, `CommunityExposureService` |
| `com.fingraph.FinGraph.fingraph.model` | In-memory graph models | `GraphEdge`, `Community`, `GraphNode` *(unused)* |
| `com.fingraph.FinGraph.fingraph.dto` | Graph response DTOs | `FinGraphAnalysisDTO`, `MarketGraphAnalysisDTO`, `GraphNodeMetricsDTO`, `ShortestPathResponseDTO`, `RollingMstResponseDTO`, `RollingMstPointDTO`, `CorrelationMatrixRowDTO`, `MstEdgeDTO`, `CommunityDTO` |

---

## 4. Complete API Documentation

| Module | Controller | Base Path | Auth |
|---|---|---|---|
| Authentication | `AuthController` | `/auth` | Public (`permitAll`) |
| User Profile | `UserProfileController` | `/api/v1/profile` | Bearer JWT |
| NIFTY 50 Stocks & Compare | `StockController` | `/api/v1/stocks` | Bearer JWT |
| Portfolio & Paper Trading | `PortfolioController` | `/api/portfolios` | Bearer JWT |
| Portfolio Risk Analysis | `RiskAnalysisController` | `/api/portfolios/{portfolioId}/risk-analysis` | Bearer JWT |
| Portfolio FinGraph | `FinGraphController` | `/api/v1/portfolios/{portfolioId}/fingraph` | Bearer JWT |
| Whole-Market NIFTY 50 Graph | `MarketGraphController` | `/api/v1/market-graph` | Bearer JWT |
| Dashboard Summary | `DashboardController` | `/api/v1/dashboard` | Bearer JWT |

### 4.1 Authentication & Profile
- **`POST /auth/signup`**: Registers a local user (`username`, optional `email`, `password` BCrypt-hashed) with `role="USER"`, `authProvider="LOCAL"`. Returns `SignupDTO` (`password=null`).
- **`POST /auth/login`**: Authenticates via `AuthenticationManager` and returns `LoginDTO` containing signed 24-hour JWT.
- **`GET /api/v1/profile` & `PUT /api/v1/profile`**: Reads/updates optional `UserProfileDTO` (`firstName`, `lastName`, `bio`).

### 4.2 NIFTY 50 Stocks & Comparison (`StockController`)
All lookups read strictly from MySQL (`exchange = "NSE"`, `currency = "INR"`). Legacy suffixes (`.BSE`, `.NS`) are normalized cleanly via `StockService.normalizeSymbol`.
- **`GET /api/v1/stocks/explore`**: Returns `StockExploreResponseDTO` with `popularStocks`, `topGainers` (top 5), `topLosers` (top 5), `mostActive` (top 5 by volume), `sectors` (`SectorSummaryDTO` equal-weight average EOD % change per NSE sector), `latestTradingDay`, `universeSize`, `advancers`, and `decliners`.
- **`GET /api/v1/stocks/search?query=...`**: Searches MySQL `stocks` across `symbol`, `companyName`, and `sector` (case-insensitive).
- **`GET /api/v1/stocks/{symbol}`**: Returns `StockDetailDTO` (`symbol`, `companyName`, `exchange`, `sector`, `industry`, `currency`, `region`, `quote`). Throws `IllegalArgumentException` (`400`) if the symbol is not in the NIFTY 50 MySQL universe.
- **`GET /api/v1/stocks/{symbol}/quote`**: Returns `StockQuoteDTO` computed from the latest 2 `stock_prices` rows in MySQL.
- **`GET /api/v1/stocks/{symbol}/history`**: Returns full chronologically ascending `List<StockPriceDTO>` (`date`, `open`, `high`, `low`, `close`, `adjustedClose`, `volume`) from MySQL.
- **`GET /api/v1/stocks/compare?symbols=TCS,INFY&period=1Y`**: Compares `2–4` unique stocks (`1M`, `3M`, `6M`, `1Y`, `2Y`, `3Y`, `5Y`) returning `StockCompareResponseDTO` with per-stock `currentPrice`, `periodReturn`, `volatility`, `maxDrawdown`, `high52Week`, `low52Week`, and `correlationMatrix`.

### 4.3 Portfolio & Paper Trading (`PortfolioController`)
Every endpoint verifies ownership via `portfolioDAO.findByIdAndUser(portfolioId, user)`.
- **`POST /api/portfolios`**: Creates a portfolio with `name`, `initialCapital = initialCash`, `cashBalance = initialCash`, and `realizedPnl = 0`.
- **`GET /api/portfolios` & `GET /api/portfolios/{portfolioId}`**: Returns `PortfolioResponse` with `initialCapital`, `cashBalance`, `investedAmount`, `holdingsMarketValue`, `totalValue`, `unrealizedPnl`, `realizedPnl`, `totalPnl`, and enriched `holdings` (`PortfolioHoldingResponse` including `sector`, `currentPrice`, `marketValue`, `unrealizedPnl`, `unrealizedPnlPercent`, `latestTradingDay`).
- **`POST /api/portfolios/{portfolioId}/buy`**: Executes a buy for `{ symbol, quantity }` at the **server-resolved latest EOD close** (`resolveServerEodPrice` — any client-supplied `price` is ignored). Validates `cashBalance >= totalAmount`, updates `holdings` weighted average buy price, and inserts a `"BUY"` `Transaction`.
- **`POST /api/portfolios/{portfolioId}/sell`**: Executes a sell for `{ symbol, quantity }` at the **server-resolved latest EOD close**, computes `realizedOnTrade = (executionPrice - averageBuyPrice) * quantity`, adds it to `portfolio.realizedPnl`, credits `cashBalance`, decrements/deletes `Holding`, and inserts a `"SELL"` `Transaction`.
- **`GET /api/portfolios/{portfolioId}/holdings` & `/transactions`**: Returns current holdings or transaction ledger (`createdAt` descending).

### 4.4 Risk Analysis, Portfolio FinGraph & Whole-Market Graph
- **`GET /api/portfolios/{portfolioId}/risk-analysis?period=1Y`** (`RiskAnalysisController`): Returns `RiskAnalysisResponse` with `portfolioReturn`, `annualizedReturn`, `portfolioVolatility`, `maximumDrawdown`, `sharpeRatio`, per-holding `RiskHoldingDTO`, and `correlationMatrix`.
- **`GET /api/v1/portfolios/{portfolioId}/fingraph?period=1Y&correlationThreshold=0.70`** (`FinGraphController`): Returns `FinGraphAnalysisDTO` with `averageCorrelation`, `totalMstDistance`, `correlationMatrix`, `mstEdges`, `nodeMetrics` (degree, weighted degree, Brandes betweenness), `communities` (Threshold BFS), `girvanNewmanCommunities`, `hiddenConcentrationDetected` (multi-stock clusters $\ge 2$ holdings), and `singleStockConcentrationDetected`.
- **`GET /api/v1/market-graph?period=1Y&threshold=0.45&k=6`** (`MarketGraphController`): Returns `MarketGraphAnalysisDTO` for all 50 NIFTY 50 stocks with MST edges, node metrics, `topHubs`, `thresholdCommunities`, `girvanNewmanCommunities`, `singleLinkageClusters`, modularity $Q$, and sector purity scores.
- **`GET /api/v1/market-graph/shortest-path?from=TCS&to=HDFCBANK&period=1Y&minCorr=0.35`**: Returns `ShortestPathResponseDTO` with Dijkstra's shortest path on the filtered correlation network, the unique MST backbone path, and direct correlation.
- **`GET /api/v1/market-graph/rolling?windowDays=60&stepDays=15`**: Returns `RollingMstResponseDTO` with sliding-window `averageCorrelation`, `totalMstLength`, `maxEdgeDistance`, and `topHubSymbol` across 3 years of MySQL history.
- **`GET /api/v1/dashboard`** (`DashboardController`): Aggregates the user's primary portfolio valuation/P&L, holdings, recent transactions, 1Y `riskHighlights`, and 1Y `finGraphHighlights`.

---

## 5. Offline EOD Data Ingestion

`scripts/ingest_nse_eod.mjs` keeps external market-data fetching decoupled from the Java runtime:
1. **Constituent Sync (`fetchNifty50Constituents`):** Downloads `ind_nifty50list.csv` from `nsearchives.nseindia.com`, populates `stocks` (`exchange='NSE'`, `currency='INR'`, `region='India'`, `sector`, `industry`, `status='ACTIVE'`), and migrates any legacy `.BSE` symbol rows in-place.
2. **Historical Backfill (`--mode=backfill --years=3`):** Fetches 3 years of daily split-adjusted OHLCV + `adjclose` from Yahoo Finance `.NS` chart API, overlays the latest official NSE Bhavcopy, batch-upserts into `stock_prices`, and logs any single-day price jumps $> 35\%$ (such as corporate demergers).
3. **Nightly Import (`--mode=daily --auto-latest`):** Downloads NSE's UDiFF Equity Bhavcopy ZIP (`BhavCopy_NSE_CM_0_0_0_YYYYMMDD_F_0000.csv.zip`), extracts the CSV in-memory via `node:zlib`, filters `SctySrs == 'EQ'` for the 50 NIFTY 50 symbols, and upserts EOD bars into `stock_prices`.

---

## 6. Stock Business Logic & Calculations

1. **Daily Simple Return:** $r_t = \frac{P_t - P_{t-1}}{P_{t-1}}$ using `adjustedClose` (fallback `closePrice`).
2. **Sample Volatility & Annualization (`RiskAnalysisService`, `StockCompareService`):**
   $$\sigma_{\text{annual}} = \sqrt{\frac{1}{n - 1} \sum_{t=1}^{n} (r_t - \bar{r})^2} \times \sqrt{252}$$
3. **Portfolio Compound Annualized Return & Sharpe Ratio (`RiskAnalysisService`):**
   $$R_{\text{annual}} = \left(\prod_{t=1}^{T} (1 + r_{p,t})\right)^{\frac{252}{T}} - 1, \qquad \text{Sharpe} = \frac{R_{\text{annual}} - R_f}{\sigma_{\text{annual}}}$$
   with configurable `@Value("${fingraph.risk-free-rate:0.065}")`.
4. **Maximum Drawdown:** $\text{MDD} = \min_t \frac{V_t - \max_{s \le t} V_s}{\max_{s \le t} V_s}$.
5. **Pairwise Pearson Correlation (`CorrelationService`):** Aligns common trading dates via set intersection (`retainAll`) across all symbols, computes daily returns, and evaluates:
   $$\rho_{X,Y} = \frac{n\sum x_i y_i - (\sum x_i)(\sum y_i)}{\sqrt{(n\sum x_i^2 - (\sum x_i)^2)(n\sum y_i^2 - (\sum y_i)^2)}}$$
6. **Weighted Average Cost & Realised P&L (`PortfolioService`):**
   - Buy: $P_{\text{avg,new}} = \frac{P_{\text{avg,old}} Q_{\text{old}} + P_{\text{EOD}} Q_{\text{buy}}}{Q_{\text{old}} + Q_{\text{buy}}}$ (scale 4, `HALF_UP`).
   - Sell: $\text{RealisedP\&L} \mathrel{+}= (P_{\text{EOD}} - P_{\text{avg,old}}) \times Q_{\text{sell}}$.

---

## 7. Graph Algorithms

1. **Graph Construction (`FinGraphService`, `MarketGraphService`):**
   Upper-triangle unique pairs $(u, v)$ with Mantegna distance $d(u, v) = \sqrt{2(1 - \rho_{uv})} \in [0, 2]$.
2. **Kruskal's MST + DSU (`MstService`):**
   Sorts edges ascending by $d$ and merges components using **Union-by-Rank + Path Compression** (`O(E log E)`). Cutting the $k - 1$ heaviest MST edges yields `singleLinkageClusters`.
3. **Community Detection (`CommunityDetectionService`):**
   - **Threshold BFS (`detectCommunities`):** Connected components on edges with $\rho \ge \text{threshold}$ (`O(V + E)`).
   - **Girvan–Newman (`detectCommunitiesGirvanNewman`):** Iteratively removes the highest edge-betweenness bridge (computed via Brandes BFS) and picks the partition maximizing Newman–Girvan modularity $Q$ (or stopping at $k$ clusters).
   - **Sector Purity (`calculateSectorPurity`):** Evaluates agreement between empirical communities and NSE industry sectors.
4. **Centrality & Shortest Paths (`GraphAnalyticsService`):**
   - **Brandes' Betweenness Centrality (`computeMstCentrality`):** `O(V^2)` on the MST using BFS shortest-path counts and dependency back-propagation, alongside MST degree and weighted degree $\sum \frac{1}{1 + d_e}$.
   - **Dijkstra Shortest Path (`findShortestPath`):** `O((V + E) log V)` on both the filtered correlation network ($\rho \ge \text{minCorr} \cup \text{MST}$) and the MST backbone.
5. **Rolling-Window MST (`MarketGraphService.analyzeRollingMst`):**
   Slides a 60-day return window by 15-day steps over 3 years of aligned NIFTY 50 closes, tracking mean correlation, total MST length, and top hub stock over time.

---

## 8. Entity Relationship Documentation

Physical naming strategy: `PhysicalNamingStrategyStandardImpl`.

```mermaid
erDiagram
    USERS {
        BIGINT user_id PK
        VARCHAR username UK
        VARCHAR email
        VARCHAR password_hash
        VARCHAR auth_provider
        VARCHAR provider_subject
        VARCHAR role
        VARCHAR status
        DATETIME created_at
        DATETIME updated_at
    }
    USER_PROFILES {
        BIGINT user_profile_id PK
        BIGINT user_id FK
        VARCHAR first_name
        VARCHAR last_name
        VARCHAR bio
    }
    PORTFOLIOS {
        BIGINT id PK
        BIGINT user_id FK
        VARCHAR name
        DECIMAL initial_capital
        DECIMAL cash_balance
        DECIMAL realized_pnl
        DATETIME created_at
        DATETIME updated_at
    }
    STOCKS {
        BIGINT id PK
        VARCHAR symbol
        VARCHAR company_name
        VARCHAR exchange
        VARCHAR sector
        VARCHAR industry
        VARCHAR currency
        VARCHAR region
        VARCHAR provider_symbol
        VARCHAR status
    }
    HOLDINGS {
        BIGINT id PK
        BIGINT portfolio_id FK
        BIGINT stock_id FK
        INT quantity
        DECIMAL average_buy_price
        DATETIME created_at
        DATETIME updated_at
    }
    STOCK_PRICES {
        BIGINT id PK
        BIGINT stock_id FK
        DATE price_date
        DOUBLE open_price
        DOUBLE high_price
        DOUBLE low_price
        DOUBLE close_price
        DOUBLE adjusted_close
        BIGINT volume
    }
    TRANSACTIONS {
        BIGINT id PK
        BIGINT portfolio_id FK
        BIGINT stock_id FK
        VARCHAR transaction_type
        INT quantity
        DECIMAL price
        DECIMAL total_amount
        DATETIME created_at
    }

    USERS ||--o| USER_PROFILES : "has optional profile"
    USERS ||--o{ PORTFOLIOS : "owns"
    PORTFOLIOS ||--o{ HOLDINGS : "contains"
    STOCKS ||--o{ HOLDINGS : "held in"
    PORTFOLIOS ||--o{ TRANSACTIONS : "records"
    STOCKS ||--o{ TRANSACTIONS : "traded in"
    STOCKS ||--o{ STOCK_PRICES : "has daily EOD history"
```

---

## 9. Database Architecture

- **Authoritative Offline Store:** `stocks` (50 NIFTY 50 NSE equities) and `stock_prices` (unique `(stock_id, price_date)` EOD bars) are populated by `scripts/ingest_nse_eod.mjs`.
- **Transactional User Store:** `users`, `user_profiles`, `portfolios`, `holdings` (unique `(portfolio_id, stock_id)`), and `transactions` are managed atomically via `@Transactional` Spring Data JPA services.
- **In-Memory Analytics Cache:** `MarketGraphService` caches whole-market MST and rolling-window results in `ConcurrentHashMap` keyed by `(latestPriceDate, params)`.

---

## 10. End-to-End Application Flows

1. **Authentication Flow:** `Login.jsx` / `Signup.jsx` → `POST /auth/login` or `/auth/signup` → `JwtAuthFilter` attaches `User` on all `/api/**` calls via `Authorization: Bearer <token>`.
2. **NIFTY 50 Research Flow:** `StockResearch.jsx` calls `GET /api/v1/stocks/explore` and `/search`; clicking any stock opens `StockDetail.jsx` which calls `GET /api/v1/stocks/{symbol}` and `/history` directly from MySQL (zero external API latency).
3. **EOD Paper Trade Flow:** `TradeModal.jsx` sends `{ symbol, quantity }` → `PortfolioController` → `PortfolioService.buyStock` / `sellStock` resolves the latest MySQL EOD close, updates cash/holdings/realised P&L, and writes `transactions`.
4. **Portfolio Risk & FinGraph Flow:** `RiskAnalysis.jsx` and `FinGraphAnalysis.jsx` query MySQL history for holdings, compute annualized Sharpe/volatility/drawdown, Kruskal MST, Brandes centrality, Threshold BFS vs. Girvan–Newman communities, and multi-stock vs. single-stock concentration.
5. **Whole-Market Graph Flow:** `MarketGraph.jsx` fetches `/api/v1/market-graph`, `/shortest-path`, and `/rolling` to visualize the 50-stock MST coloured by NSE sector, hub centrality, Dijkstra paths, and 3-year rolling MST dynamics.

---

## 11. Security & Authentication

- **Stateless Security (`WebSecurityConfig`):** `SessionCreationPolicy.STATELESS`, CSRF disabled, CORS enabled (`allowedOriginPatterns = ["*"]`, `allowCredentials = true`), `/auth/**` and `/public/**` permitted, all other endpoints require authentication.
- **JWT (`AuthUtil`):** Signed with HMAC-SHA (`jwt.secret`), carrying `sub` (`username`), `userId`, `iat`, and `exp` (24 hours default).
- **Error Responses:** `401` via `JwtAuthenticationEntryPoint`, `403` via `CustomAccessDeniedHandler`, structured validation/business errors via `GlobalExceptionHandler`.

---

## 12. Dependencies & Configuration

- **Maven (`FinGraph/pom.xml`):** Java 17, Spring Boot `4.1.1`, `spring-boot-starter-webmvc`, `spring-boot-starter-data-jpa`, `spring-boot-starter-security`, `spring-boot-starter-validation`, `mysql-connector-j`, `jjwt-*` `0.13.0`, `jackson-databind`, `lombok`. No external graph/math libraries are used; all algorithms are implemented in pure Java.
- **Configuration (`application*.properties`):** Environment-variable driven (`FRONTEND_URL`, `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `JWT_SECRET`, `RISK_FREE_RATE`) with zero committed third-party credentials.

---

## 13. Complete System Flow Diagram

```mermaid
flowchart LR
    Script["scripts/ingest_nse_eod.mjs\n(NSE CSV + Bhavcopy + 3Y .NS)"] -->|"Upsert"| DB[("MySQL (fingraph)")]
    DB -->|"Read-only EOD Data"| Spring["Spring Boot Backend\n(REST + Risk + Graph Engine)"]
    Spring <-->|"Atomic Trades & Portfolios"| DB
    React["React SPA\n(Explore, Market Graph, Compare,\nPortfolio, Risk, FinGraph, Dashboard)"] <-->|"JSON + Bearer JWT"| Spring
```
