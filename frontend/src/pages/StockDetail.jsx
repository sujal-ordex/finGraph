import { useEffect, useState, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getStockDetails, getStockHistory } from '../services/stocks';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import Navbar from '../components/Navbar';
import { useCompare } from '../context/CompareContext';
import TradeModal from '../components/portfolio/TradeModal';
import { formatCurrency } from '../utils/formatters';

export default function StockDetail() {
  const { symbol } = useParams();
  const { compareList, addToCompare, removeFromCompare } = useCompare();

  const [details, setDetails] = useState(null);
  const [history, setHistory] = useState([]);
  const [range, setRange] = useState('1Y');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [tradeModal, setTradeModal] = useState({ isOpen: false, type: 'BUY', stock: null });
  const [activePortfolio, setActivePortfolio] = useState(null);
  const [fetchingPortfolio, setFetchingPortfolio] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    const fetchData = async () => {
      setLoading(true);
      setError(null);
      try {
        const [detailsData, historyData] = await Promise.all([
          getStockDetails(symbol, { signal: controller.signal }),
          getStockHistory(symbol, { signal: controller.signal }),
        ]);
        if (!controller.signal.aborted) {
          setDetails(detailsData);
          setHistory(historyData);
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    if (symbol) {
      fetchData();
    }

    return () => {
      controller.abort();
    };
  }, [symbol]);

  const handleBuyClick = async () => {
    setFetchingPortfolio(true);
    try {
      const { getPortfolios } = await import('../services/portfolio');
      const ports = await getPortfolios();
      if (ports && ports.length > 0) {
        setActivePortfolio(ports[0]);
        setTradeModal({
          isOpen: true,
          type: 'BUY',
          stock: { symbol: details.symbol, currentPrice: details.quote?.price },
        });
      } else {
        alert("You don't have a portfolio yet. Please create one on the Portfolio page.");
      }
    } catch (err) {
      alert('Failed to load portfolio: ' + err.message);
    } finally {
      setFetchingPortfolio(false);
    }
  };

  const chartData = useMemo(() => {
    if (!history || history.length === 0) return [];
    const sorted = [...history].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );
    const latest = new Date(sorted[sorted.length - 1].date);
    const cutoff = new Date(latest);
    if (range === '3M') cutoff.setMonth(cutoff.getMonth() - 3);
    else if (range === '6M') cutoff.setMonth(cutoff.getMonth() - 6);
    else if (range === '1Y') cutoff.setFullYear(cutoff.getFullYear() - 1);
    else cutoff.setFullYear(cutoff.getFullYear() - 5);

    return sorted
      .filter((item) => new Date(item.date) >= cutoff)
      .map((item) => ({
        date: item.date,
        price: item.close,
        open: item.open,
        high: item.high,
        low: item.low,
        volume: item.volume,
      }));
  }, [history, range]);

  if (loading) {
    return (
      <div className="min-vh-100 d-flex flex-column">
        <Navbar />
        <div className="flex-grow-1 d-flex flex-column align-items-center justify-content-center">
          <div className="spinner-border text-primary mb-3" role="status"></div>
          <p className="text-muted">Loading stock data for {symbol}...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-vh-100 d-flex flex-column">
        <Navbar />
        <div className="container py-5">
          <Link to="/explore" className="text-decoration-none text-muted small d-inline-block mb-3">
            <i className="fa-solid fa-arrow-left me-1"></i> Back to Explore
          </Link>
          <div className="fg-card p-5 text-center">
            <i className="fa-solid fa-triangle-exclamation text-danger fs-1 mb-3"></i>
            <h4 className="fw-bold mb-2">Error Loading Stock</h4>
            <p className="text-muted mb-0">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!details) return null;

  const quote = details.quote || {};
  const isPositive = (quote.change || 0) >= 0;

  return (
    <div className="min-vh-100 pb-5">
      <Navbar />

      <main className="container py-4">
        <div className="mb-3">
          <Link to="/explore" className="text-decoration-none text-muted small">
            <i className="fa-solid fa-arrow-left me-1"></i> Back to Explore
          </Link>
        </div>

        {/* Header Card */}
        <div className="fg-card p-4 mb-4">
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-end gap-3">
            <div className="d-flex align-items-center gap-3">
              <div className="bg-light border rounded p-3 text-primary-brand">
                <i className="fa-regular fa-building fs-3"></i>
              </div>
              <div>
                <h2 className="fw-bold mb-1">{details.companyName || details.symbol}</h2>
                <div className="d-flex flex-wrap align-items-center gap-2 text-muted small">
                  <span className="badge bg-light text-dark border">{details.symbol}</span>
                  <span>&bull;</span>
                  <span>{details.exchange || 'NSE'}</span>
                  {details.sector && (
                    <>
                      <span>&bull;</span>
                      <span className="badge bg-primary-subtle text-primary-emphasis">{details.sector}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="text-md-end">
              <div className="fs-2 fw-bold">{formatCurrency(quote.price, 'INR')}</div>
              {quote.change !== undefined && (
                <div className={`fw-medium mb-1 ${isPositive ? 'fg-gain' : 'fg-loss'}`}>
                  <i className={`fa-solid ${isPositive ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down'} me-1`}></i>
                  {isPositive ? '+' : ''}
                  {quote.change.toFixed(2)} ({quote.changePercent})
                </div>
              )}
              <div className="small text-muted mb-3">
                Latest EOD Session: {quote.latestTradingDay || '--'}
              </div>

              <div className="d-flex flex-wrap justify-content-md-end gap-2">
                <button
                  type="button"
                  onClick={handleBuyClick}
                  disabled={fetchingPortfolio || !quote.price}
                  className="btn btn-success fw-semibold px-4"
                >
                  {fetchingPortfolio ? 'Loading...' : 'Buy at EOD Close'}
                </button>

                {compareList.includes(details.symbol) ? (
                  <button
                    type="button"
                    onClick={() => removeFromCompare(details.symbol)}
                    className="btn btn-outline-secondary d-flex align-items-center gap-2"
                  >
                    <i className="fa-solid fa-check text-success"></i>
                    <span>In Compare</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const res = addToCompare(details.symbol);
                      if (!res.success) alert(res.message);
                    }}
                    className="btn btn-primary d-flex align-items-center gap-2"
                  >
                    <i className="fa-solid fa-plus"></i>
                    <span>Add to Compare</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Chart & Profile Grid */}
        <div className="row g-4">
          <div className="col-lg-8">
            <div className="fg-card p-4 h-100">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">EOD Price History ({chartData.length} sessions)</h5>
                <div className="btn-group btn-group-sm">
                  {['3M', '6M', '1Y', '3Y'].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRange(r)}
                      className={`btn ${range === r ? 'btn-primary' : 'btn-outline-secondary'}`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              {chartData.length > 0 ? (
                <div style={{ width: '100%', height: '380px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                      <XAxis
                        dataKey="date"
                        stroke="#6c757d"
                        tick={{ fill: '#6c757d', fontSize: 12 }}
                        tickFormatter={(val) => val.slice(2, 7)}
                      />
                      <YAxis
                        domain={['auto', 'auto']}
                        stroke="#6c757d"
                        tick={{ fill: '#6c757d', fontSize: 12 }}
                        tickFormatter={(val) => formatCurrency(val, 'INR', 0)}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#e2e5e9',
                          color: '#212529',
                        }}
                        formatter={(value, name) => {
                          if (name === 'price') {
                            return [formatCurrency(value, 'INR'), 'EOD Close'];
                          }
                          return [value, name];
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="price"
                        stroke="#387ed1"
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 5, fill: '#387ed1' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div
                  className="d-flex align-items-center justify-content-center text-muted border rounded bg-light"
                  style={{ height: '380px' }}
                >
                  No historical data available for chart.
                </div>
              )}
            </div>
          </div>

          <div className="col-lg-4 d-flex flex-column gap-4">
            <div className="fg-card p-4">
              <h5 className="fw-bold mb-3">Company Profile</h5>
              <div className="d-flex justify-content-between py-2 border-bottom">
                <span className="text-muted">Region</span>
                <span className="fw-medium">{details.region || 'India'}</span>
              </div>
              <div className="d-flex justify-content-between py-2 border-bottom">
                <span className="text-muted">Currency</span>
                <span className="fw-medium">{details.currency || 'INR'}</span>
              </div>
              <div className="d-flex justify-content-between py-2 border-bottom">
                <span className="text-muted">Exchange</span>
                <span className="fw-medium">{details.exchange || 'NSE'}</span>
              </div>
              <div className="d-flex justify-content-between py-2 border-bottom">
                <span className="text-muted">Sector</span>
                <span className="fw-medium text-end">{details.sector || '--'}</span>
              </div>
              <div className="d-flex justify-content-between py-2">
                <span className="text-muted">Industry</span>
                <span className="fw-medium text-end">{details.industry || '--'}</span>
              </div>
            </div>

            {quote.volume && (
              <div className="fg-card p-4">
                <h5 className="fw-bold mb-3">Market Stats</h5>
                <div className="d-flex justify-content-between py-2 border-bottom">
                  <span className="text-muted">EOD Volume</span>
                  <span className="fw-medium">{quote.volume.toLocaleString('en-IN')}</span>
                </div>
                <div className="d-flex justify-content-between py-2">
                  <span className="text-muted">Data Source</span>
                  <span className="fw-medium">MySQL (NSE EOD)</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {tradeModal.isOpen && activePortfolio && (
        <TradeModal
          isOpen={tradeModal.isOpen}
          onClose={() => setTradeModal({ ...tradeModal, isOpen: false })}
          type={tradeModal.type}
          stock={tradeModal.stock}
          portfolioId={activePortfolio.id}
          availableCash={activePortfolio.cashBalance}
          ownedQuantity={tradeModal.ownedQuantity}
          onSuccess={async () => {
            const { getPortfolios } = await import('../services/portfolio');
            const ports = await getPortfolios();
            if (ports && ports.length > 0) setActivePortfolio(ports[0]);
          }}
        />
      )}
    </div>
  );
}
