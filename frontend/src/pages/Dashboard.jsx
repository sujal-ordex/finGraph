import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getDashboardData } from '../services/dashboard';
import Navbar from '../components/Navbar';
import { formatCurrency } from '../utils/formatters';

const StatCard = ({ title, subtitle, value, iconClass, valueClass = '' }) => (
  <div className="col-sm-6 col-lg-3">
    <div className="fg-card p-3 h-100">
      <div className="d-flex align-items-center gap-3">
        <div className="bg-light border rounded p-3 text-primary-brand">
          <i className={`${iconClass} fs-5`}></i>
        </div>
        <div className="min-w-0">
          <div className="small text-muted text-truncate">{title}</div>
          <div className={`fs-4 fw-bold ${valueClass}`}>{value}</div>
          {subtitle && <div className="small text-muted text-truncate">{subtitle}</div>}
        </div>
      </div>
    </div>
  </div>
);

export default function Dashboard() {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const data = await getDashboardData();
        setDashboardData(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  const formatAlloc = (value) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'percent',
      maximumFractionDigits: 2,
    }).format((value || 0) / 100);
  };

  if (loading) {
    return (
      <div className="min-vh-100 d-flex flex-column">
        <Navbar />
        <div className="flex-grow-1 d-flex flex-column align-items-center justify-content-center">
          <div className="spinner-border text-primary mb-3" role="status"></div>
          <p className="text-muted fw-medium">Loading Dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-vh-100 d-flex flex-column">
        <Navbar />
        <div className="flex-grow-1 d-flex flex-column align-items-center justify-content-center p-4 text-center">
          <i className="fa-solid fa-triangle-exclamation text-danger fs-1 mb-3"></i>
          <h4 className="fw-bold mb-2">Error Loading Dashboard</h4>
          <p className="text-muted mb-4">{error}</p>
          <button type="button" onClick={() => window.location.reload()} className="btn btn-primary">
            Retry
          </button>
        </div>
      </div>
    );
  }

  const {
    portfolioId,
    initialCapital,
    portfolioValue,
    cashBalance,
    holdingsMarketValue,
    unrealizedPnl,
    realizedPnl,
    profitLoss,
    currentHoldings,
    recentTransactions,
    riskHighlights,
    finGraphHighlights,
  } = dashboardData || {};

  const hasHoldings = currentHoldings && currentHoldings.length > 0;
  const hasTransactions = recentTransactions && recentTransactions.length > 0;
  const pnlClass = profitLoss > 0 ? 'fg-gain' : profitLoss < 0 ? 'fg-loss' : '';

  return (
    <div className="min-vh-100 pb-5">
      <Navbar />

      <main className="container py-4">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 mb-4">
          <div>
            <h2 className="fw-bold mb-1">Financial Dashboard</h2>
            <p className="text-muted mb-0">
              End-of-day NIFTY 50 paper-trading overview, P&amp;L, and graph risk insights.
            </p>
          </div>
          <Link to="/market-graph" className="btn btn-outline-primary btn-sm">
            <i className="fa-solid fa-circle-nodes me-1"></i> Whole-Market NIFTY 50 Graph
          </Link>
        </div>

        {/* Summary Cards */}
        <div className="row g-3 mb-4">
          <StatCard
            title="Portfolio Value"
            subtitle={`Initial Capital: ${formatCurrency(initialCapital)}`}
            value={formatCurrency(portfolioValue)}
            iconClass="fa-solid fa-briefcase"
          />
          <StatCard
            title="Cash Balance"
            subtitle="Available INR"
            value={formatCurrency(cashBalance)}
            iconClass="fa-solid fa-wallet"
          />
          <StatCard
            title="Holdings Market Value"
            subtitle="Marked at latest EOD close"
            value={formatCurrency(holdingsMarketValue)}
            iconClass="fa-solid fa-arrow-trend-up"
          />
          <StatCard
            title="Total P&L"
            subtitle={`Unrealised ${formatCurrency(unrealizedPnl)} • Realised ${formatCurrency(realizedPnl)}`}
            value={`${profitLoss > 0 ? '+' : ''}${formatCurrency(profitLoss)}`}
            iconClass="fa-solid fa-chart-line"
            valueClass={pnlClass}
          />
        </div>

        <div className="row g-4">
          {/* Left Highlights Column */}
          <div className="col-lg-4 d-flex flex-column gap-3">
            {/* Risk Highlights */}
            <div className="fg-card p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h6 className="fw-bold mb-0 d-flex align-items-center gap-2">
                  <i className="fa-solid fa-shield-halved text-primary-brand"></i>
                  <span>Risk Highlights</span>
                </h6>
                {portfolioId && (
                  <Link
                    to={`/portfolio/${portfolioId}/risk`}
                    className="small text-decoration-none text-primary-brand"
                  >
                    View Details
                  </Link>
                )}
              </div>
              {riskHighlights ? (
                <div>
                  <span className="badge bg-light text-dark border mb-2">
                    Risk Level: {riskHighlights.riskLevel}
                  </span>
                  <p className="small text-muted mb-0">{riskHighlights.summary}</p>
                </div>
              ) : (
                <p className="small text-muted fst-italic mb-0">
                  No risk analysis available yet.
                </p>
              )}
            </div>

            {/* FinGraph Highlights */}
            <div className="fg-card p-4">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h6 className="fw-bold mb-0 d-flex align-items-center gap-2">
                  <i className="fa-solid fa-diagram-project text-primary-brand"></i>
                  <span>FinGraph Concentration</span>
                </h6>
                {portfolioId && (
                  <Link
                    to={`/portfolio/${portfolioId}/fingraph`}
                    className="small text-decoration-none text-primary-brand"
                  >
                    View Graph
                  </Link>
                )}
              </div>
              {finGraphHighlights ? (
                <div>
                  <span className="badge bg-light text-dark border mb-2">
                    {finGraphHighlights.concentrationScore}
                  </span>
                  <p className="small text-muted mb-0">{finGraphHighlights.summary}</p>
                </div>
              ) : (
                <p className="small text-muted fst-italic mb-0">
                  No concentration analysis available yet.
                </p>
              )}
            </div>

            {/* Scope Note */}
            <div className="fg-card p-4 bg-light">
              <h6 className="fw-bold mb-2">
                <i className="fa-solid fa-circle-info text-primary-brand me-2"></i>Scope &amp; Disclaimer
              </h6>
              <p className="small text-muted mb-0">
                Simulated paper-trading &amp; graph risk analytics on NSE NIFTY 50 end-of-day
                data (INR). Educational project — not investment advice.
              </p>
            </div>
          </div>

          {/* Right Holdings & Transactions Column */}
          <div className="col-lg-8 d-flex flex-column gap-4">
            {/* Current Holdings */}
            <div className="fg-card overflow-hidden">
              <div className="px-4 py-3 border-bottom bg-white">
                <h6 className="fw-bold mb-0 d-flex align-items-center gap-2">
                  <i className="fa-solid fa-chart-bar text-primary-brand"></i>
                  <span>Current Holdings</span>
                </h6>
              </div>
              {hasHoldings ? (
                <div className="table-responsive">
                  <table className="table fg-table mb-0">
                    <thead>
                      <tr>
                        <th>Symbol</th>
                        <th className="text-end">Qty</th>
                        <th className="text-end">EOD Price</th>
                        <th className="text-end">Market Value</th>
                        <th className="text-end">Unrealised P&amp;L</th>
                        <th className="text-end">Alloc</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentHoldings.map((holding, idx) => (
                        <tr key={idx}>
                          <td className="fw-semibold">
                            <Link to={`/stocks/${holding.symbol}`} className="text-decoration-none text-dark">
                              {holding.symbol}
                            </Link>
                          </td>
                          <td className="text-end text-muted">{holding.quantity}</td>
                          <td className="text-end text-muted">{formatCurrency(holding.currentPrice)}</td>
                          <td className="text-end fw-medium">{formatCurrency(holding.value)}</td>
                          <td
                            className={`text-end fw-medium ${
                              holding.profitLoss > 0
                                ? 'fg-gain'
                                : holding.profitLoss < 0
                                ? 'fg-loss'
                                : 'text-muted'
                            }`}
                          >
                            {holding.profitLoss > 0 ? '+' : ''}
                            {formatCurrency(holding.profitLoss)}
                          </td>
                          <td className="text-end text-muted">{formatAlloc(holding.allocation)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-5 text-center">
                  <i className="fa-solid fa-chart-pie fs-1 text-muted mb-3"></i>
                  <h6 className="fw-semibold">No Holdings</h6>
                  <p className="small text-muted mb-0">
                    You don't have any stocks in your portfolio yet.
                  </p>
                </div>
              )}
            </div>

            {/* Recent Transactions */}
            <div className="fg-card overflow-hidden">
              <div className="px-4 py-3 border-bottom bg-white">
                <h6 className="fw-bold mb-0 d-flex align-items-center gap-2">
                  <i className="fa-solid fa-list text-primary-brand"></i>
                  <span>Recent Transactions</span>
                </h6>
              </div>
              {hasTransactions ? (
                <div className="table-responsive">
                  <table className="table fg-table mb-0">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Symbol</th>
                        <th className="text-end">Quantity</th>
                        <th className="text-end">EOD Price</th>
                        <th className="text-end">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentTransactions.map((tx, idx) => (
                        <tr key={idx}>
                          <td className="text-muted small">
                            {new Date(tx.transactionDate).toLocaleDateString()}
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                tx.type === 'BUY'
                                  ? 'bg-success-subtle text-success'
                                  : tx.type === 'SELL'
                                  ? 'bg-danger-subtle text-danger'
                                  : 'bg-secondary-subtle text-secondary'
                              }`}
                            >
                              {tx.type}
                            </span>
                          </td>
                          <td className="fw-semibold">{tx.symbol}</td>
                          <td className="text-end text-muted">{tx.quantity}</td>
                          <td className="text-end text-muted">{formatCurrency(tx.price)}</td>
                          <td className="text-end fw-medium">{formatCurrency(tx.totalAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-5 text-center">
                  <i className="fa-solid fa-list fs-1 text-muted mb-3"></i>
                  <h6 className="fw-semibold">No Transactions</h6>
                  <p className="small text-muted mb-0">
                    You haven't made any transactions recently.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
