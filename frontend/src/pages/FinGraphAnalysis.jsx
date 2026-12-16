import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { getFinGraphAnalysis, getPortfolio } from '../services/portfolio';
import ForceGraph2D from 'react-force-graph-2d';
import { formatNumber } from '../utils/formatters';

const PALETTE = [
  '#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed',
  '#0891b2', '#db2777', '#65a30d', '#ea580c', '#4f46e5',
];

export default function FinGraphAnalysis() {
  const { portfolioId } = useParams();
  const [portfolioData, setPortfolioData] = useState(null);
  const [finGraphData, setFinGraphData] = useState(null);
  const [period, setPeriod] = useState('1Y');
  const [correlationThreshold, setCorrelationThreshold] = useState(0.55);
  const [communityMode, setCommunityMode] = useState('threshold'); // 'threshold' | 'girvan'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCommunity, setSelectedCommunity] = useState(null);
  const [selectedStock, setSelectedStock] = useState(null);
  const [graphDimensions, setGraphDimensions] = useState({ width: 550, height: 400 });
  const graphContainerRef = useRef(null);
  const forceGraphRef = useRef();

  const periods = ['1M', '3M', '6M', '1Y'];

  useEffect(() => {
    const handleResize = () => {
      if (graphContainerRef.current) {
        setGraphDimensions({
          width: graphContainerRef.current.offsetWidth,
          height: graphContainerRef.current.offsetHeight || 400,
        });
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const fetchData = async (forceRefresh = false) => {
    if (!forceRefresh) setLoading(true);
    else setRefreshing(true);

    setError(null);
    try {
      if (!portfolioData) {
        const port = await getPortfolio(portfolioId);
        setPortfolioData(port);
      }
      const data = await getFinGraphAnalysis(portfolioId, period, correlationThreshold);
      setFinGraphData(data);
      setSelectedCommunity(null);
      setSelectedStock(null);

      setTimeout(() => {
        if (forceGraphRef.current) {
          forceGraphRef.current.zoomToFit(400, 30);
        }
      }, 120);
    } catch (err) {
      setError(err.message || 'Unable to load FinGraph analysis. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portfolioId, period]);

  const formatExposure = (val) => {
    if (val === undefined || val === null) return '--';
    return `${(val * 100).toFixed(0)}%`;
  };

  const activeCommunities =
    finGraphData && communityMode === 'girvan'
      ? finGraphData.girvanNewmanCommunities || []
      : finGraphData?.communities || [];

  const sectorColorMap = {};
  if (finGraphData?.nodeMetrics) {
    const uniqueSectors = [...new Set(finGraphData.nodeMetrics.map((m) => m.sector || 'Other'))].sort();
    uniqueSectors.forEach((sec, idx) => {
      sectorColorMap[sec] = PALETTE[idx % PALETTE.length];
    });
  }

  const getNodeColor = (node) => {
    if (selectedStock && node.id === selectedStock) return '#d97706';
    if (selectedCommunity) {
      const comm = activeCommunities.find((c) => c.communityId === selectedCommunity);
      if (comm && comm.stocks.includes(node.id)) return '#16a34a';
    }
    return sectorColorMap[node.sector || 'Other'] || '#387ed1';
  };

  const renderContent = () => {
    if (loading) {
      return (
        <div className="py-5 text-center">
          <div className="spinner-border text-primary mb-3" role="status"></div>
          <p className="text-muted">Running FinGraph network analysis...</p>
        </div>
      );
    }

    if (error) {
      return (
        <div className="fg-card p-5 text-center">
          <i className="fa-solid fa-circle-exclamation text-danger fs-1 mb-3"></i>
          <h5 className="fw-bold mb-2">Error</h5>
          <p className="text-muted mb-4">{error}</p>
          <button type="button" onClick={() => fetchData(true)} className="btn btn-primary">
            <i className="fa-solid fa-rotate-right me-2"></i>Retry
          </button>
        </div>
      );
    }

    if (finGraphData && finGraphData.stocksAnalyzed === 0) {
      return (
        <div className="fg-card p-5 text-center">
          <i className="fa-solid fa-shield-halved text-muted fs-1 mb-3"></i>
          <h5 className="fw-bold mb-2">Insufficient Historical Data</h5>
          <p className="text-muted mb-4">
            More historical price data is required to calculate reliable stock relationships.
          </p>
          <Link to="/portfolio" className="btn btn-primary">
            Back to Portfolio
          </Link>
        </div>
      );
    }

    if (!finGraphData) return null;

    const highestExposure =
      activeCommunities.length > 0
        ? Math.max(...activeCommunities.map((c) => c.portfolioExposure))
        : 0;

    const metricsBySymbol = {};
    (finGraphData.nodeMetrics || []).forEach((m) => {
      metricsBySymbol[m.symbol] = m;
    });

    const graphNodes = finGraphData.correlationMatrix.map((row) => {
      const m = metricsBySymbol[row.symbol] || {};
      return {
        id: row.symbol,
        sector: m.sector || 'Other',
        betweenness: m.betweennessCentrality || 0,
        degree: m.degree || 0,
      };
    });

    const graphLinks = finGraphData.mstEdges.map((edge) => ({
      source: edge.source,
      target: edge.target,
      correlation: edge.correlation,
      distance: edge.distance,
    }));

    const graphData = { nodes: graphNodes, links: graphLinks };

    return (
      <div>
        {/* Summary Cards */}
        <div className="row g-3 mb-4">
          <div className="col-sm-6 col-lg-3">
            <div className="fg-card p-3 h-100">
              <div className="small text-muted mb-1">Stocks Analyzed</div>
              <div className="fs-3 fw-bold">{finGraphData.stocksAnalyzed}</div>
              <div className="small text-muted">
                Avg Corr: {formatNumber(finGraphData.averageCorrelation)}
              </div>
            </div>
          </div>

          <div className="col-sm-6 col-lg-3">
            <div className="fg-card p-3 h-100">
              <div className="small text-muted mb-1">Communities ({communityMode === 'girvan' ? 'Girvan-Newman' : 'Threshold BFS'})</div>
              <div className="fs-3 fw-bold">{activeCommunities.length}</div>
              <div className="small text-muted">
                MST Total Length: {formatNumber(finGraphData.totalMstDistance)}
              </div>
            </div>
          </div>

          <div className="col-sm-6 col-lg-3">
            <div className="fg-card p-3 h-100">
              <div className="small text-muted mb-1">Hidden Cluster Concentration</div>
              <div
                className={`fs-4 fw-bold ${
                  finGraphData.hiddenConcentrationDetected ? 'fg-loss' : 'fg-gain'
                }`}
              >
                {finGraphData.hiddenConcentrationDetected ? 'DETECTED' : 'NONE'}
              </div>
              <div className="small text-muted">Multi-stock (&ge;2) correlated clusters</div>
            </div>
          </div>

          <div className="col-sm-6 col-lg-3">
            <div className="fg-card p-3 h-100">
              <div className="small text-muted mb-1">Highest Cluster Weight</div>
              <div className="fs-3 fw-bold">{formatExposure(highestExposure)}</div>
              <div className="small text-muted">
                Single-stock &ge;30%: {finGraphData.singleStockConcentrationDetected ? 'Yes' : 'No'}
              </div>
            </div>
          </div>
        </div>

        {/* Concentration Alerts */}
        {finGraphData.hiddenConcentrationDetected ? (
          <div className="alert alert-danger d-flex align-items-start gap-3 mb-4" role="alert">
            <i className="fa-solid fa-circle-exclamation fs-4 mt-1"></i>
            <div>
              <h6 className="fw-bold mb-1">Hidden correlation cluster concentration detected</h6>
              {finGraphData.communities
                .filter(
                  (c) =>
                    c.concentrationType === 'COMMUNITY' &&
                    (c.concentrationLevel === 'HIGH' || c.concentrationLevel === 'MEDIUM')
                )
                .map((c) => (
                  <p key={c.communityId} className="mb-1 small">
                    <strong>{formatExposure(c.portfolioExposure)}</strong> of your portfolio is
                    concentrated in correlated holdings{' '}
                    <strong>{(c.portfolioStocks || c.stocks).join(' • ')}</strong> (Community{' '}
                    {c.communityId}).
                  </p>
                ))}
            </div>
          </div>
        ) : finGraphData.singleStockConcentrationDetected ? (
          <div className="alert alert-warning d-flex align-items-start gap-3 mb-4" role="alert">
            <i className="fa-solid fa-triangle-exclamation fs-4 mt-1"></i>
            <div>
              <h6 className="fw-bold mb-1">Single-stock weight concentration (not a correlation cluster)</h6>
              <p className="mb-0 small">
                No multi-stock correlation community exceeds 30%, though an individual stock weight
                is 30% or above.
              </p>
            </div>
          </div>
        ) : (
          <div className="alert alert-success d-flex align-items-start gap-3 mb-4" role="alert">
            <i className="fa-solid fa-circle-check fs-4 mt-1"></i>
            <div>
              <h6 className="fw-bold mb-1">No hidden community concentration detected</h6>
              <p className="mb-0 small">
                Your portfolio holdings are diversified across correlation communities.
              </p>
            </div>
          </div>
        )}

        {/* Community Exposure & MST */}
        <div className="row g-4 mb-4">
          <div className="col-lg-6">
            <div className="fg-card p-4 h-100">
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0">Community Exposure</h5>
                <div className="btn-group btn-group-sm">
                  <button
                    type="button"
                    onClick={() => setCommunityMode('threshold')}
                    className={`btn ${communityMode === 'threshold' ? 'btn-primary' : 'btn-outline-secondary'}`}
                  >
                    Threshold BFS
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommunityMode('girvan')}
                    className={`btn ${communityMode === 'girvan' ? 'btn-primary' : 'btn-outline-secondary'}`}
                  >
                    Girvan-Newman
                  </button>
                </div>
              </div>

              <div className="d-flex flex-column gap-3">
                {activeCommunities.map((c) => (
                  <div
                    key={c.communityId}
                    onClick={() =>
                      setSelectedCommunity(
                        selectedCommunity === c.communityId ? null : c.communityId
                      )
                    }
                    className={`border rounded p-3 ${
                      selectedCommunity === c.communityId ? 'border-primary bg-light' : ''
                    }`}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="d-flex justify-content-between align-items-start mb-2">
                      <div>
                        <div className="fw-bold">
                          Community {c.communityId}{' '}
                          <span className="badge bg-light text-secondary border ms-1 fw-normal">
                            {c.concentrationType === 'SINGLE_STOCK' ? 'Single Stock' : 'Multi-Stock Cluster'}
                          </span>
                        </div>
                        <div className="small text-muted">{c.stocks.join(' • ')}</div>
                      </div>
                      <div className="text-end">
                        <div className="fw-bold">{formatExposure(c.portfolioExposure)}</div>
                        <span
                          className={`badge ${
                            c.concentrationLevel === 'HIGH'
                              ? 'bg-danger-subtle text-danger'
                              : c.concentrationLevel === 'MEDIUM'
                              ? 'bg-warning-subtle text-warning'
                              : 'bg-success-subtle text-success'
                          }`}
                        >
                          {c.concentrationLevel}
                        </span>
                      </div>
                    </div>

                    <div className="progress" style={{ height: '6px' }}>
                      <div
                        className={`progress-bar ${
                          c.concentrationLevel === 'HIGH'
                            ? 'bg-danger'
                            : c.concentrationLevel === 'MEDIUM'
                            ? 'bg-warning'
                            : 'bg-primary'
                        }`}
                        style={{ width: `${Math.min(c.portfolioExposure * 100, 100)}%` }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="col-lg-6">
            <div className="fg-card p-4 h-100 d-flex flex-column">
              <div className="mb-3">
                <h5 className="fw-bold mb-1">Portfolio Minimum Spanning Tree</h5>
                <p className="small text-muted mb-0">
                  Coloured by NSE sector. Click a node to inspect centrality &amp; correlations.
                </p>
              </div>

              <div
                ref={graphContainerRef}
                className="flex-grow-1 border rounded bg-light overflow-hidden position-relative"
                style={{ minHeight: '380px' }}
              >
                {graphDimensions.width > 0 && (
                  <ForceGraph2D
                    ref={forceGraphRef}
                    width={graphDimensions.width}
                    height={graphDimensions.height}
                    graphData={graphData}
                    nodeColor={getNodeColor}
                    nodeRelSize={6}
                    nodeCanvasObject={(node, ctx, globalScale) => {
                      const label = node.id;
                      const fontSize = Math.max(10, 12 / globalScale);
                      const radius = 6 + (node.betweenness || 0) * 6;
                      ctx.beginPath();
                      ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI, false);
                      ctx.fillStyle = getNodeColor(node);
                      ctx.fill();
                      ctx.strokeStyle = '#ffffff';
                      ctx.lineWidth = 1.5 / globalScale;
                      ctx.stroke();

                      ctx.font = `600 ${fontSize}px Sans-Serif`;
                      ctx.textAlign = 'center';
                      ctx.textBaseline = 'top';
                      ctx.fillStyle = '#1e293b';
                      ctx.fillText(label, node.x, node.y + radius + 2);
                    }}
                    linkColor={() => 'rgba(100, 116, 139, 0.55)'}
                    linkWidth={2}
                    linkLabel={(link) =>
                      `${link.source.id || link.source} — ${link.target.id || link.target}<br/>Corr: ${formatNumber(
                        link.correlation
                      )} | Dist: ${formatNumber(link.distance)}`
                    }
                    onNodeClick={(node) =>
                      setSelectedStock(selectedStock === node.id ? null : node.id)
                    }
                    d3VelocityDecay={0.3}
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Selected Stock Details */}
        {selectedStock && (
          <div className="fg-card p-4 mb-4 border-primary">
            <h6 className="fw-bold text-primary-brand mb-3">
              <i className="fa-solid fa-diagram-project me-2"></i>
              Stock Detail: {selectedStock}
            </h6>
            <div className="row g-3">
              <div className="col-md-4">
                <div className="small text-muted mb-1">Sector &amp; Centrality</div>
                <div className="fw-medium">
                  Sector: {metricsBySymbol[selectedStock]?.sector || '--'}
                </div>
                <div className="small text-muted">
                  Degree: {metricsBySymbol[selectedStock]?.degree ?? 0} &bull; Weighted:{' '}
                  {formatNumber(metricsBySymbol[selectedStock]?.weightedDegree)} &bull; Betweenness:{' '}
                  {formatNumber(metricsBySymbol[selectedStock]?.betweennessCentrality)}
                </div>
              </div>
              <div className="col-md-4">
                <div className="small text-muted mb-1">Community Memberships</div>
                {activeCommunities
                  .filter((c) => c.stocks.includes(selectedStock))
                  .map((c) => (
                    <div key={c.communityId} className="fw-medium">
                      Community {c.communityId} (Exposure: {formatExposure(c.portfolioExposure)})
                    </div>
                  ))}
              </div>
              <div className="col-md-4">
                <div className="small text-muted mb-1">Top Correlations</div>
                <div className="d-flex flex-wrap gap-2">
                  {finGraphData.correlationMatrix.find((r) => r.symbol === selectedStock)
                    ?.correlations &&
                    Object.entries(
                      finGraphData.correlationMatrix.find((r) => r.symbol === selectedStock)
                        .correlations
                    )
                      .filter(([sym, corr]) => sym !== selectedStock && corr !== null)
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 5)
                      .map(([sym, corr]) => (
                        <span key={sym} className="badge bg-light text-dark border px-2 py-1">
                          {sym}: {formatNumber(corr)}
                        </span>
                      ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Centrality Metrics Table */}
        {finGraphData.nodeMetrics && finGraphData.nodeMetrics.length > 0 && (
          <div className="fg-card p-4 mb-4">
            <h5 className="fw-bold mb-3">MST Centrality Metrics (Hub Detection)</h5>
            <div className="table-responsive">
              <table className="table fg-table mb-0 small">
                <thead>
                  <tr>
                    <th>Symbol</th>
                    <th>NSE Sector</th>
                    <th className="text-end">MST Degree</th>
                    <th className="text-end">Weighted Degree</th>
                    <th className="text-end">Brandes Betweenness</th>
                  </tr>
                </thead>
                <tbody>
                  {[...finGraphData.nodeMetrics]
                    .sort((a, b) => b.betweennessCentrality - a.betweennessCentrality)
                    .map((m) => (
                      <tr key={m.symbol}>
                        <td className="fw-bold">{m.symbol}</td>
                        <td className="text-muted">{m.sector || '--'}</td>
                        <td className="text-end">{m.degree}</td>
                        <td className="text-end">{formatNumber(m.weightedDegree)}</td>
                        <td className="text-end fw-semibold">{formatNumber(m.betweennessCentrality)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Correlation Matrix */}
        <div className="fg-card p-4">
          <h5 className="fw-bold mb-3">Stock Correlation Matrix</h5>
          <div className="table-responsive">
            <table className="table table-bordered text-center align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th className="fg-sticky-col"></th>
                  {finGraphData.correlationMatrix.map((row) => (
                    <th key={row.symbol} style={{ minWidth: '80px' }}>
                      {row.symbol}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {finGraphData.correlationMatrix.map((row) => (
                  <tr key={row.symbol}>
                    <td className="fw-bold text-start fg-sticky-col bg-light">{row.symbol}</td>
                    {finGraphData.correlationMatrix.map((colRow) => {
                      const val = row.correlations[colRow.symbol];
                      let bgColor = 'transparent';
                      let textClass = '';

                      if (val !== undefined && val !== null) {
                        if (row.symbol !== colRow.symbol) {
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
                      }

                      return (
                        <td
                          key={`${row.symbol}-${colRow.symbol}`}
                          className={textClass}
                          style={{ backgroundColor: bgColor }}
                        >
                          {val !== undefined && val !== null ? val.toFixed(2) : '--'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-vh-100 pb-5">
      <Navbar />

      <main className="container py-4">
        <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-4">
          <div>
            <Link to="/portfolio" className="text-decoration-none text-muted small d-inline-block mb-1">
              <i className="fa-solid fa-arrow-left me-1"></i> Back to Portfolio
            </Link>
            <h2 className="fw-bold mb-1">Portfolio FinGraph Analysis</h2>
            <p className="text-muted mb-0">
              MST backbone, centrality hubs, and community concentration analysis.
              {portfolioData && (
                <span className="ms-2 text-primary-brand fw-medium">({portfolioData.name})</span>
              )}
            </p>
          </div>

          <div className="fg-card p-3 d-flex flex-wrap align-items-end gap-3">
            <div>
              <label className="form-label small text-muted mb-1 d-block">Period</label>
              <div className="btn-group" role="group">
                {periods.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriod(p)}
                    className={`btn btn-sm ${period === p ? 'btn-primary' : 'btn-outline-secondary'}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ width: '140px' }}>
              <label className="form-label small text-muted mb-1">Threshold (&rho;)</label>
              <input
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={correlationThreshold}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  if (!Number.isNaN(val)) setCorrelationThreshold(val);
                }}
                onBlur={() => fetchData(true)}
                className="form-control form-control-sm"
              />
            </div>

            <button
              type="button"
              onClick={() => fetchData(true)}
              disabled={loading || refreshing}
              className="btn btn-primary btn-sm px-3"
            >
              {refreshing ? 'Refreshing...' : 'Run Analysis'}
            </button>
          </div>
        </div>

        {renderContent()}
      </main>
    </div>
  );
}
