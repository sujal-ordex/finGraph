import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { getPortfolios, createPortfolio, getTransactions } from '../services/portfolio';
import TradeModal from '../components/portfolio/TradeModal';
import { formatCurrency } from '../utils/formatters';

export default function Portfolio() {
  const [portfolios, setPortfolios] = useState(null);
  const [activePortfolio, setActivePortfolio] = useState(null);
  const [transactions, setTransactions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);
  const [newPortfolioName, setNewPortfolioName] = useState('');

  const [tradeModal, setTradeModal] = useState({
    isOpen: false,
    type: 'BUY',
    stock: null,
    ownedQuantity: 0,
  });

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const ports = await getPortfolios();
      setPortfolios(ports);
      if (ports && ports.length > 0) {
        setActivePortfolio(ports[0]);
        const trans = await getTransactions(ports[0].id);
        setTransactions(trans);
      }
    } catch (err) {
      setError(err.message || 'Failed to load portfolio data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreatePortfolio = async (e) => {
    e.preventDefault();
    if (!newPortfolioName.trim()) return;

    setCreating(true);
    try {
      await createPortfolio(newPortfolioName);
      await fetchData();
    } catch (err) {
      setError(err.message || 'Failed to create portfolio.');
    } finally {
      setCreating(false);
    }
  };

  const handleSellClick = (holding) => {
    setTradeModal({
      isOpen: true,
      type: 'SELL',
      stock: {
        symbol: holding.symbol,
        currentPrice: holding.currentPrice ?? holding.averageBuyPrice,
      },
      ownedQuantity: holding.quantity,
    });
  };

  const handleTradeSuccess = () => {
    fetchData();
  };

  if (loading && !portfolios) {
    return (
      <div className="min-vh-100 d-flex flex-column">
        <Navbar />
        <div className="flex-grow-1 d-flex flex-column align-items-center justify-content-center">
          <div className="spinner-border text-primary mb-3" role="status"></div>
          <p className="text-muted">Loading portfolio...</p>
        </div>
      </div>
    );
  }

  if (portfolios && portfolios.length === 0) {
    return (
      <div className="min-vh-100 pb-5">
        <Navbar />
        <main className="container py-5">
          <div className="row justify-content-center">
            <div className="col-md-7 col-lg-6">
              <div className="fg-card p-5 text-center">
                <div
                  className="bg-light border rounded-circle d-inline-flex align-items-center justify-content-center mb-4"
                  style={{ width: '64px', height: '64px' }}
                >
                  <i className="fa-solid fa-arrow-trend-up fs-3 text-primary-brand"></i>
                </div>
                <h3 className="fw-bold mb-3">Start Paper Trading</h3>
                <p className="text-muted mb-4">
                  Practice investing in NIFTY 50 equities with{' '}
                  <strong className="text-dark">₹1,00,000</strong> virtual cash at NSE EOD prices.
                </p>

                <form onSubmit={handleCreatePortfolio} className="text-start">
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Portfolio Name</label>
                    <input
                      type="text"
                      required
                      value={newPortfolioName}
                      onChange={(e) => setNewPortfolioName(e.target.value)}
                      placeholder="e.g. My NIFTY 50 Portfolio"
                      className="form-control"
                      disabled={creating}
                    />
                  </div>

                  <div className="bg-light border rounded p-3 mb-4">
                    <div className="small text-muted mb-1">Starting Virtual Capital</div>
                    <div className="fs-5 fw-bold">₹1,00,000</div>
                  </div>

                  {error && (
                    <div className="alert alert-danger py-2 small" role="alert">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={creating || !newPortfolioName.trim()}
                    className="btn btn-primary w-100 py-2 fw-semibold"
                  >
                    {creating ? 'Creating...' : 'Create Portfolio'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!activePortfolio) return null;

  const cashBalance = activePortfolio.cashBalance ?? 0;
  const totalValue = activePortfolio.totalValue ?? cashBalance;
  const unrealizedPnl = activePortfolio.unrealizedPnl ?? 0;
  const realizedPnl = activePortfolio.realizedPnl ?? 0;
  const totalPnl = activePortfolio.totalPnl ?? unrealizedPnl + realizedPnl;
  const initialCapital = activePortfolio.initialCapital ?? 100000;

  return (
    <div className="min-vh-100 pb-5">
      <Navbar />

      <main className="container py-4">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
          <div>
            <h2 className="fw-bold mb-1">{activePortfolio.name}</h2>
            <p className="text-muted small mb-0 d-flex align-items-center gap-2">
              <span
                className="d-inline-block rounded-circle bg-success"
                style={{ width: '8px', height: '8px' }}
              ></span>
              <span>Simulated EOD Paper Trading Account &bull; Initial Capital {formatCurrency(initialCapital)}</span>
            </p>
          </div>

          <div className="d-flex flex-wrap gap-2">
            <Link
              to={`/portfolio/${activePortfolio.id}/fingraph`}
              className="btn btn-outline-secondary d-flex align-items-center gap-2"
            >
              <i className="fa-solid fa-diagram-project"></i>
              <span>FinGraph</span>
            </Link>
            <Link
              to={`/portfolio/${activePortfolio.id}/risk`}
              className="btn btn-outline-secondary d-flex align-items-center gap-2"
            >
              <i className="fa-solid fa-shield-halved"></i>
              <span>Risk Analysis</span>
            </Link>
            <Link to="/explore" className="btn btn-primary d-flex align-items-center gap-2">
              <i className="fa-solid fa-plus"></i>
              <span>Explore Stocks</span>
            </Link>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="row g-3 mb-4">
          <div className="col-sm-6 col-lg-3">
            <div className="fg-card p-3 h-100">
              <div className="small text-muted fw-medium mb-1">Total Value (EOD Mark)</div>
              <div className="fs-4 fw-bold">{formatCurrency(totalValue)}</div>
              <div className="small text-muted mt-1">Cash + Holdings Market Value</div>
            </div>
          </div>
          <div className="col-sm-6 col-lg-3">
            <div className="fg-card p-3 h-100">
              <div className="small text-muted fw-medium mb-1">Available Cash</div>
              <div className="fs-4 fw-bold">{formatCurrency(cashBalance)}</div>
              <div className="small text-muted mt-1">
                Cost Basis Invested: {formatCurrency(activePortfolio.investedAmount)}
              </div>
            </div>
          </div>
          <div className="col-sm-6 col-lg-3">
            <div className="fg-card p-3 h-100">
              <div className="small text-muted fw-medium mb-1">Unrealised P&amp;L</div>
              <div className={`fs-4 fw-bold ${unrealizedPnl > 0 ? 'fg-gain' : unrealizedPnl < 0 ? 'fg-loss' : ''}`}>
                {unrealizedPnl > 0 ? '+' : ''}
                {formatCurrency(unrealizedPnl)}
              </div>
              <div className="small text-muted mt-1">
                Realised P&amp;L: {realizedPnl > 0 ? '+' : ''}
                {formatCurrency(realizedPnl)}
              </div>
            </div>
          </div>
          <div className="col-sm-6 col-lg-3">
            <div className="fg-card p-3 h-100">
              <div className="small text-muted fw-medium mb-1">Total P&amp;L</div>
              <div className={`fs-4 fw-bold ${totalPnl > 0 ? 'fg-gain' : totalPnl < 0 ? 'fg-loss' : ''}`}>
                {totalPnl > 0 ? '+' : ''}
                {formatCurrency(totalPnl)}
              </div>
              <div className="small text-muted mt-1">Unrealised + Realised</div>
            </div>
          </div>
        </div>

        {/* Holdings */}
        <section className="mb-4">
          <h5 className="fw-bold mb-3">Holdings</h5>
          {activePortfolio.holdings && activePortfolio.holdings.length > 0 ? (
            <div className="fg-card overflow-hidden">
              <div className="table-responsive">
                <table className="table fg-table mb-0">
                  <thead>
                    <tr>
                      <th>Stock</th>
                      <th className="text-end">Qty</th>
                      <th className="text-end">Avg Buy</th>
                      <th className="text-end">EOD Close</th>
                      <th className="text-end">Market Value</th>
                      <th className="text-end">Unrealised P&amp;L</th>
                      <th className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activePortfolio.holdings.map((holding) => {
                      const pnl = holding.unrealizedPnl ?? 0;
                      return (
                        <tr key={holding.symbol}>
                          <td>
                            <Link
                              to={`/stocks/${holding.symbol}`}
                              className="fw-bold text-decoration-none text-dark"
                            >
                              {holding.symbol}
                            </Link>
                            <div className="small text-muted text-truncate" style={{ maxWidth: '220px' }}>
                              {holding.name}
                              {holding.sector ? ` • ${holding.sector}` : ''}
                            </div>
                          </td>
                          <td className="text-end fw-medium">{holding.quantity}</td>
                          <td className="text-end">{formatCurrency(holding.averageBuyPrice)}</td>
                          <td className="text-end">{formatCurrency(holding.currentPrice)}</td>
                          <td className="text-end fw-medium">{formatCurrency(holding.marketValue)}</td>
                          <td
                            className={`text-end fw-semibold ${
                              pnl > 0 ? 'fg-gain' : pnl < 0 ? 'fg-loss' : 'text-muted'
                            }`}
                          >
                            {pnl > 0 ? '+' : ''}
                            {formatCurrency(pnl)}{' '}
                            <span className="small">
                              ({holding.unrealizedPnlPercent > 0 ? '+' : ''}
                              {Number(holding.unrealizedPnlPercent || 0).toFixed(2)}%)
                            </span>
                          </td>
                          <td className="text-end">
                            <button
                              type="button"
                              onClick={() => handleSellClick(holding)}
                              className="btn btn-outline-danger btn-sm px-3"
                            >
                              Sell
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="fg-card p-5 text-center">
              <p className="text-muted mb-2">No holdings yet.</p>
              <p className="small text-muted mb-3">
                Research a NIFTY 50 stock and execute your first EOD paper trade.
              </p>
              <Link to="/explore" className="btn btn-outline-primary btn-sm">
                Explore Stocks <i className="fa-solid fa-arrow-right ms-1"></i>
              </Link>
            </div>
          )}
        </section>

        {/* Transactions */}
        <section>
          <h5 className="fw-bold mb-3 d-flex align-items-center gap-2">
            <i className="fa-regular fa-clock text-muted"></i>
            <span>Recent Transactions</span>
          </h5>
          {transactions && transactions.length > 0 ? (
            <div className="fg-card overflow-hidden">
              <div className="table-responsive">
                <table className="table fg-table mb-0">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Stock</th>
                      <th className="text-end">Qty</th>
                      <th className="text-end">EOD Price</th>
                      <th className="text-end">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="small text-muted">
                          {new Date(tx.createdAt).toLocaleDateString()}{' '}
                          {new Date(tx.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              tx.type === 'BUY'
                                ? 'bg-success-subtle text-success'
                                : 'bg-danger-subtle text-danger'
                            }`}
                          >
                            {tx.type}
                          </span>
                        </td>
                        <td className="fw-bold">{tx.symbol}</td>
                        <td className="text-end">{tx.quantity}</td>
                        <td className="text-end text-muted">{formatCurrency(tx.price)}</td>
                        <td className="text-end fw-medium">{formatCurrency(tx.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="fg-card p-4 text-center text-muted">No transactions found.</div>
          )}
        </section>
      </main>

      <TradeModal
        isOpen={tradeModal.isOpen}
        onClose={() => setTradeModal({ ...tradeModal, isOpen: false })}
        type={tradeModal.type}
        stock={tradeModal.stock}
        portfolioId={activePortfolio.id}
        availableCash={activePortfolio.cashBalance}
        ownedQuantity={tradeModal.ownedQuantity}
        onSuccess={handleTradeSuccess}
      />
    </div>
  );
}
