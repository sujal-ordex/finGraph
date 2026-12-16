import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { getRiskAnalysis, getPortfolio } from '../services/portfolio';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  Legend,
} from 'recharts';
import { formatPercent, formatNumber } from '../utils/formatters';

const COLORS = ['#387ed1', '#16a34a', '#d97706', '#dc3545', '#0891b2', '#4f46e5', '#db2777', '#65a30d'];

export default function RiskAnalysis() {
  const { portfolioId } = useParams();
  const [portfolioData, setPortfolioData] = useState(null);
  const [riskData, setRiskData] = useState(null);
  const [period, setPeriod] = useState('1Y');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const periods = ['1M', '3M', '6M', '1Y'];

  const fetchRiskData = async (forceRefresh = false) => {
    if (!forceRefresh) setLoading(true);
    else setRefreshing(true);

    setError(null);
    try {
      if (!portfolioData) {
        const port = await getPortfolio(portfolioId);
        setPortfolioData(port);
      }
      const data = await getRiskAnalysis(portfolioId, period);
      setRiskData(data);
    } catch (err) {
      setError(err.message || 'Unable to load risk analysis. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchRiskData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portfolioId, period]);

  const handlePeriodChange = (p) => {
    if (p !== period) setPeriod(p);
  };

  const renderContent = () => {
    if (loading) {
      return (
        <div className="py-5 text-center">
          <div className="spinner-border text-primary mb-3" role="status"></div>
          <p className="text-muted">Analyzing portfolio risk...</p>
        </div>
      );
    }

    if (error) {
      return (
        <div className="fg-card p-5 text-center">
          <i className="fa-solid fa-circle-exclamation text-danger fs-1 mb-3"></i>
          <h5 className="fw-bold mb-2">Error</h5>
          <p className="text-muted mb-4">{error}</p>
          <button
            type="button"
            onClick={() => fetchRiskData(true)}
            className="btn btn-primary"
          >
            <i className="fa-solid fa-rotate-right me-2"></i>Retry
          </button>
        </div>
      );
    }

    if (riskData && !riskData.hasHoldings) {
      return (
        <div className="fg-card p-5 text-center">
          <i className="fa-solid fa-shield-halved text-muted fs-1 mb-3"></i>
          <h5 className="fw-bold mb-2">No Holdings to Analyze</h5>
          <p className="text-muted mb-4">
            Your portfolio does not have any current holdings. Add some stocks to view risk analysis.
          </p>
          <Link to="/portfolio" className="btn btn-primary">
            Back to Portfolio
          </Link>
        </div>
      );
    }

    if (!riskData) return null;

    const chartData = riskData.holdings
      ? riskData.holdings.map((h) => ({
          name: h.symbol,
          value: h.allocation,
        }))
      : [];

    const sortedHoldings = riskData.holdings
      ? [...riskData.holdings].sort((a, b) => b.allocation - a.allocation)
      : [];

    return (
      <div>
        {/* Summary Cards */}
        <div className="row g-3 mb-4">
          <div className="col-sm-6 col-lg-3">
            <div className="fg-card p-3 h-100">
              <div className="small text-muted mb-1">
                <i className="fa-solid fa-arrow-trend-up me-1"></i> Portfolio Return
              </div>
              <div className={`fs-3 fw-bold ${riskData.portfolioReturn >= 0 ? 'fg-gain' : 'fg-loss'}`}>
                {formatPercent(riskData.portfolioReturn)}
              </div>
              <div className="small text-muted mt-2">
                Period return ({period}). Annualized: {formatPercent(riskData.annualizedReturn)}
              </div>
            </div>
          </div>

          <div className="col-sm-6 col-lg-3">
            <div className="fg-card p-3 h-100">
              <div className="small text-muted mb-1">
                <i className="fa-solid fa-wave-square me-1"></i> Volatility
              </div>
              <div className="fs-3 fw-bold">{formatNumber(riskData.portfolioVolatility)}%</div>
              <div className="small text-muted mt-2">
                Historical variability of portfolio returns (annualized)
              </div>
            </div>
          </div>

          <div className="col-sm-6 col-lg-3">
            <div className="fg-card p-3 h-100">
              <div className="small text-muted mb-1">
                <i className="fa-solid fa-chart-bar me-1"></i> Max Drawdown
              </div>
              <div className="fs-3 fw-bold fg-loss">{formatPercent(riskData.maximumDrawdown)}</div>
              <div className="small text-muted mt-2">
                Largest historical decline from a previous peak
              </div>
            </div>
          </div>

          <div className="col-sm-6 col-lg-3">
            <div className="fg-card p-3 h-100">
              <div className="small text-muted mb-1">
                <i className="fa-solid fa-shield-halved me-1"></i> Sharpe Ratio
              </div>
              <div
                className={`fs-3 fw-bold ${
                  riskData.sharpeRatio >= 1
                    ? 'fg-gain'
                    : riskData.sharpeRatio > 0
                    ? 'text-warning'
                    : 'fg-loss'
                }`}
              >
                {formatNumber(riskData.sharpeRatio)}
              </div>
              <div className="small text-muted mt-2">
                (Annualized Return &minus; 6.5% T-bill) / Annualized Vol
              </div>
            </div>
          </div>
        </div>

        {/* Allocation & Holding Risk */}
        <div className="row g-4 mb-4">
          <div className="col-lg-6">
            <div className="fg-card p-4 h-100">
              <h5 className="fw-bold mb-3">Portfolio Allocation</h5>
              <div style={{ width: '100%', height: '270px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(value) => [`${value.toFixed(2)}%`, 'Allocation']}
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#e2e5e9',
                        color: '#212529',
                      }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="fg-card p-4 h-100">
              <h5 className="fw-bold mb-3">Holding Risk</h5>
              <div className="table-responsive">
                <table className="table fg-table mb-0">
                  <thead>
                    <tr>
                      <th>Stock</th>
                      <th className="text-end">Allocation</th>
                      <th className="text-end">Volatility</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedHoldings.map((h, i) => (
                      <tr key={h.symbol}>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <span
                              className="d-inline-block rounded-circle"
                              style={{
                                width: '10px',
                                height: '10px',
                                backgroundColor: COLORS[i % COLORS.length],
                              }}
                            ></span>
                            <span className="fw-bold">{h.symbol}</span>
                          </div>
                        </td>
                        <td className="text-end fw-medium">{h.allocation.toFixed(2)}%</td>
                        <td className="text-end text-muted">{h.volatility?.toFixed(2)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Correlation Matrix */}
        {riskData.correlationMatrix && Object.keys(riskData.correlationMatrix).length > 0 && (
          <div className="fg-card p-4 mb-4">
            <h5 className="fw-bold mb-3">Stock Correlation Matrix</h5>
            <div className="table-responsive">
              <table className="table table-bordered text-center align-middle mb-0 small">
                <thead className="table-light">
                  <tr>
                    <th></th>
                    {Object.keys(riskData.correlationMatrix).map((sym) => (
                      <th key={sym}>{sym}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Object.keys(riskData.correlationMatrix).map((rowSym) => (
                    <tr key={rowSym}>
                      <td className="fw-bold text-start bg-light">{rowSym}</td>
                      {Object.keys(riskData.correlationMatrix[rowSym]).map((colSym) => {
                        const val = riskData.correlationMatrix[rowSym][colSym];
                        let bgColor = 'transparent';
                        let textClass = '';

                        if (rowSym !== colSym) {
                          if (val > 0.7) {
                            bgColor = 'rgba(22, 163, 74, 0.16)';
                            textClass = 'fg-gain fw-semibold';
                          } else if (val > 0.3) {
                            bgColor = 'rgba(22, 163, 74, 0.08)';
                            textClass = 'fg-gain';
                          } else if (val < -0.7) {
                            bgColor = 'rgba(220, 53, 69, 0.16)';
                            textClass = 'fg-loss fw-semibold';
                          } else if (val < -0.3) {
                            bgColor = 'rgba(220, 53, 69, 0.08)';
                            textClass = 'fg-loss';
                          }
                        } else {
                          textClass = 'text-muted';
                        }

                        return (
                          <td
                            key={`${rowSym}-${colSym}`}
                            className={textClass}
                            style={{ backgroundColor: bgColor }}
                          >
                            {val.toFixed(2)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Risk Exposure Insight */}
        {riskData.holdings && riskData.holdings.length > 1 && (
          <div className="alert alert-info border mb-0">
            <h6 className="fw-bold mb-2">
              <i className="fa-solid fa-circle-info me-2"></i>Risk Exposure Insight
            </h6>
            <p className="small mb-0">
              This analysis highlights the interaction between your current holdings over the
              selected period. Stocks with high positive correlation (values closer to 1.00) tend
              to move in the same direction, which can increase overall portfolio volatility.
              Conversely, stocks with low or negative correlation can provide diversification
              benefits by offsetting risk.
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-vh-100 pb-5">
      <Navbar />

      <main className="container py-4">
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
          <div>
            <Link to="/portfolio" className="text-decoration-none text-muted small d-inline-block mb-1">
              <i className="fa-solid fa-arrow-left me-1"></i> Back to Portfolio
            </Link>
            <h2 className="fw-bold mb-1">Portfolio Risk Analysis</h2>
            <p className="text-muted mb-0">
              Understand your portfolio performance, risk exposure, and stock relationships.
              {portfolioData && <span className="ms-2 text-primary-brand fw-medium">({portfolioData.name})</span>}
            </p>
          </div>

          <div className="d-flex align-items-center gap-2">
            <div className="btn-group" role="group" aria-label="Analysis period">
              {periods.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => handlePeriodChange(p)}
                  className={`btn btn-sm ${period === p ? 'btn-primary' : 'btn-outline-secondary'}`}
                >
                  {p}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => fetchRiskData(true)}
              disabled={loading || refreshing}
              className="btn btn-outline-secondary btn-sm"
              title="Refresh Data"
            >
              <i className={`fa-solid fa-rotate-right ${refreshing ? 'fa-spin' : ''}`}></i>
            </button>
          </div>
        </div>

        {renderContent()}
      </main>
    </div>
  );
}
