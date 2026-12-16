import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { searchStocks, getExploreData } from '../services/stocks';
import Navbar from '../components/Navbar';
import { formatCurrency } from '../utils/formatters';

const StockCard = ({ stock, onClick }) => {
  const isPositive = (stock.changePercent || 0) >= 0;
  return (
    <div className="col">
      <div
        onClick={() => onClick(stock.symbol)}
        className="fg-card fg-card-hover p-3 h-100 d-flex flex-column justify-content-between"
        style={{ cursor: 'pointer' }}
      >
        <div className="d-flex justify-content-between align-items-start mb-3">
          <div className="min-w-0 pe-2">
            <h6 className="fw-bold mb-1 text-truncate">{stock.symbol}</h6>
            <p className="small text-muted mb-0 text-truncate" title={stock.companyName}>
              {stock.companyName}
            </p>
            {stock.sector && (
              <span className="badge bg-light text-secondary border mt-1" style={{ fontSize: '0.65rem' }}>
                {stock.sector}
              </span>
            )}
          </div>
          <span
            className={`badge ${
              isPositive ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'
            }`}
          >
            <i className={`fa-solid ${isPositive ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down'}`}></i>
          </span>
        </div>

        <div>
          <div className="fs-5 fw-bold">
            {formatCurrency(stock.currentPrice, 'INR')}
          </div>
          <div className={`small fw-medium ${isPositive ? 'fg-gain' : 'fg-loss'}`}>
            {isPositive ? '+' : ''}
            {stock.change?.toFixed(2) || '0.00'} ({isPositive ? '+' : ''}
            {stock.changePercent?.toFixed(2) || '0.00'}%)
          </div>
        </div>
      </div>
    </div>
  );
};

const ResearchToolCard = ({ title, description, iconClass, to }) => (
  <div className="col-sm-6">
    <Link
      to={to}
      className="fg-card fg-card-hover p-3 h-100 d-flex flex-column justify-content-between text-decoration-none text-dark"
    >
      <div>
        <div
          className="bg-light border rounded d-inline-flex align-items-center justify-content-center mb-3"
          style={{ width: '42px', height: '42px' }}
        >
          <i className={`${iconClass} text-primary-brand`}></i>
        </div>
        <h6 className="fw-bold mb-1">{title}</h6>
        <p className="small text-muted mb-3">{description}</p>
      </div>
      <div className="small fw-semibold text-primary-brand">
        Open tool <i className="fa-solid fa-arrow-right ms-1"></i>
      </div>
    </Link>
  </div>
);

export default function StockResearch() {
  const navigate = useNavigate();

  const [keyword, setKeyword] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);

  const [exploreData, setExploreData] = useState(null);
  const [exploreLoading, setExploreLoading] = useState(true);
  const [exploreError, setExploreError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    const loadExploreData = async () => {
      setExploreLoading(true);
      try {
        const data = await getExploreData({ signal: controller.signal });
        if (!controller.signal.aborted) {
          setExploreData(data);
        }
      } catch (err) {
        if (err.name !== 'AbortError' && !controller.signal.aborted) {
          setExploreError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setExploreLoading(false);
        }
      }
    };

    loadExploreData();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const fetchResults = async () => {
      if (!searchQuery.trim()) {
        setSearchResults([]);
        return;
      }

      setIsSearching(true);
      setSearchError(null);
      try {
        const data = await searchStocks(searchQuery, { signal: controller.signal });
        if (!controller.signal.aborted) {
          setSearchResults(data);
        }
      } catch (err) {
        if (err.name !== 'AbortError' && !controller.signal.aborted) {
          setSearchError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    };

    fetchResults();
    return () => controller.abort();
  }, [searchQuery]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSearchQuery(keyword);
  };

  const handleStockClick = (symbol) => {
    navigate(`/stocks/${encodeURIComponent(symbol)}`);
  };

  const renderSection = (title, stocks) => {
    if (!stocks || stocks.length === 0) return null;
    return (
      <section className="mb-5">
        <h5 className="fw-bold mb-3">{title}</h5>
        <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-4 row-cols-xl-5 g-3">
          {stocks.map((stock) => (
            <StockCard key={stock.symbol} stock={stock} onClick={handleStockClick} />
          ))}
        </div>
      </section>
    );
  };

  const sectors = exploreData?.sectors || [];

  return (
    <div className="min-vh-100 pb-5">
      <Navbar />

      <main className="container py-4">
        {/* Market Overview */}
        <section className="mb-4">
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-3">
            <div>
              <h4 className="fw-bold mb-0">NIFTY 50 Universe (NSE • EOD)</h4>
              <p className="small text-muted mb-0">
                End-of-day Indian equities stored locally in MySQL &bull; Simulated INR paper trading
              </p>
            </div>
            <Link to="/market-graph" className="btn btn-outline-primary btn-sm">
              <i className="fa-solid fa-circle-nodes me-1"></i> Explore NIFTY 50 Correlation Graph
            </Link>
          </div>

          <div className="row g-3">
            <div className="col-sm-6 col-lg-3">
              <div className="fg-card p-3">
                <div className="small text-muted fw-medium mb-1">Universe Coverage</div>
                <div className="fs-4 fw-bold">{exploreData?.universeSize ?? 50} Stocks</div>
                <div className="small text-muted">NSE NIFTY 50 (INR)</div>
              </div>
            </div>
            <div className="col-sm-6 col-lg-3">
              <div className="fg-card p-3">
                <div className="small text-muted fw-medium mb-1">Latest EOD Session</div>
                <div className="fs-4 fw-bold">{exploreData?.latestTradingDay || '--'}</div>
                <div className="small text-muted">Official NSE Bhavcopy</div>
              </div>
            </div>
            <div className="col-sm-6 col-lg-3">
              <div className="fg-card p-3">
                <div className="small text-muted fw-medium mb-1">Advancers</div>
                <div className="fs-4 fw-bold fg-gain">{exploreData?.advancers ?? '--'}</div>
                <div className="small text-muted">Closed positive vs prior EOD</div>
              </div>
            </div>
            <div className="col-sm-6 col-lg-3">
              <div className="fg-card p-3">
                <div className="small text-muted fw-medium mb-1">Decliners</div>
                <div className="fs-4 fw-bold fg-loss">{exploreData?.decliners ?? '--'}</div>
                <div className="small text-muted">Closed negative vs prior EOD</div>
              </div>
            </div>
          </div>
        </section>

        {/* Search Input */}
        <section className="mb-4">
          <form onSubmit={handleSearchSubmit}>
            <div className="input-group input-group-lg">
              <span className="input-group-text bg-white text-muted">
                <i className="fa-solid fa-magnifying-glass"></i>
              </span>
              <input
                type="text"
                className="form-control"
                placeholder="Search NIFTY 50 by symbol, company name, or sector (e.g. TCS, HDFC, Information Technology)..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => {
                    setKeyword('');
                    setSearchQuery('');
                  }}
                >
                  Clear
                </button>
              )}
              <button type="submit" className="btn btn-primary px-4 fw-medium">
                Search
              </button>
            </div>
          </form>
        </section>

        {/* Search Results */}
        {searchQuery.trim() && (
          <section className="fg-card overflow-hidden mb-5">
            <div className="px-4 py-3 bg-light border-bottom d-flex justify-content-between align-items-center">
              <h6 className="fw-bold mb-0">Search Results</h6>
              <span className="small text-muted">"{searchQuery}"</span>
            </div>

            {isSearching && (
              <div className="p-5 text-center">
                <div className="spinner-border text-primary mb-2" role="status"></div>
                <p className="text-muted small mb-0">Searching NIFTY 50 universe...</p>
              </div>
            )}

            {!isSearching && searchError && (
              <div className="p-5 text-center text-danger">
                <i className="fa-solid fa-triangle-exclamation fs-3 mb-2"></i>
                <p className="mb-0 fw-medium">{searchError}</p>
              </div>
            )}

            {!isSearching && !searchError && searchResults.length === 0 && (
              <div className="p-5 text-center text-muted">
                No NIFTY 50 stocks found matching "{searchQuery}".
              </div>
            )}

            {!isSearching && !searchError && searchResults.length > 0 && (
              <div className="list-group list-group-flush">
                {searchResults.map((stock, idx) => (
                  <button
                    key={`${stock.symbol}-${idx}`}
                    type="button"
                    onClick={() => handleStockClick(stock.symbol)}
                    className="list-group-item list-group-item-action d-flex justify-content-between align-items-center py-3 px-4"
                  >
                    <div className="d-flex align-items-center gap-3">
                      <div className="bg-light border rounded p-2 text-primary-brand">
                        <i className="fa-regular fa-building"></i>
                      </div>
                      <div className="text-start">
                        <div className="fw-bold">{stock.symbol}</div>
                        <div className="small text-muted">{stock.companyName}</div>
                      </div>
                    </div>
                    <div className="text-end">
                      {stock.sector && (
                        <span className="badge bg-light text-dark border me-2">{stock.sector}</span>
                      )}
                      <span className="badge bg-light text-dark border mb-1">
                        {stock.exchange || 'NSE'} &bull; {stock.currency || 'INR'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Explore Sections */}
        {!searchQuery.trim() && (
          <>
            {exploreLoading ? (
              <div className="py-5 text-center">
                <div className="spinner-border text-primary mb-3" role="status"></div>
                <p className="text-muted">Loading NIFTY 50 market snapshot...</p>
              </div>
            ) : exploreError ? (
              <div className="fg-card p-5 text-center">
                <i className="fa-solid fa-triangle-exclamation text-danger fs-1 mb-3"></i>
                <h5 className="fw-bold">Failed to load market data</h5>
                <p className="text-muted mb-0">{exploreError}</p>
              </div>
            ) : exploreData ? (
              <div>
                {renderSection('Top Gainers (EOD)', exploreData.topGainers)}
                {renderSection('Top Losers (EOD)', exploreData.topLosers)}
                {renderSection('Most Active by Volume', exploreData.mostActive)}
                {renderSection('NIFTY 50 Sample Universe', exploreData.popularStocks)}

                <div className="row g-4 mt-2">
                  <div className="col-lg-5">
                    <h5 className="fw-bold mb-3">NSE Sectors (Equal-Weight EOD Change)</h5>
                    <div className="d-flex flex-column gap-2">
                      {sectors.map((sector, i) => {
                        const isPos = (sector.changePercent || 0) >= 0;
                        return (
                          <div
                            key={i}
                            className="fg-card px-3 py-2 d-flex justify-content-between align-items-center"
                          >
                            <div>
                              <span className="fw-medium">{sector.name}</span>
                              <span className="small text-muted ms-2">({sector.stockCount})</span>
                            </div>
                            <span className={`small fw-bold ${isPos ? 'fg-gain' : 'fg-loss'}`}>
                              {isPos ? '+' : ''}
                              {sector.changePercent?.toFixed(2) || '0.00'}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="col-lg-7">
                    <h5 className="fw-bold mb-3">Graph &amp; Portfolio Tools</h5>
                    <div className="row g-3">
                      <ResearchToolCard
                        title="NIFTY 50 Market Graph"
                        description="Explore the 50-stock Minimum Spanning Tree coloured by NSE sector, Brandes hubs, Dijkstra paths, and 3Y rolling MSTs."
                        iconClass="fa-solid fa-circle-nodes"
                        to="/market-graph"
                      />
                      <ResearchToolCard
                        title="Compare Stocks"
                        description="Side-by-side return, volatility, drawdown, and pairwise correlation matrix for 2–4 NSE equities."
                        iconClass="fa-solid fa-scale-balanced"
                        to="/compare"
                      />
                      <ResearchToolCard
                        title="Paper Trading Portfolio"
                        description="Buy and sell NIFTY 50 stocks at server-enforced EOD prices with realised and unrealised P&L tracking."
                        iconClass="fa-solid fa-briefcase"
                        to="/portfolio"
                      />
                      <ResearchToolCard
                        title="Portfolio Dashboard"
                        description="Unified summary of portfolio valuation, Sharpe ratio, risk metrics, and hidden correlation concentration."
                        iconClass="fa-solid fa-gauge"
                        to="/dashboard"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}
