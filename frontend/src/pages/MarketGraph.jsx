import React, { useEffect, useState, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import ForceGraph2D from 'react-force-graph-2d';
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
import { getMarketGraph, getShortestPath, getRollingMst } from '../services/marketGraph';
import { formatNumber } from '../utils/formatters';

const COLOR_PALETTE = [
  '#2563eb', '#16a34a', '#d97706', '#dc2626', '#7c3aed',
  '#0891b2', '#db2777', '#65a30d', '#ea580c', '#4f46e5',
  '#0d9488', '#b45309', '#be185d', '#4338ca', '#15803d',
];

export default function MarketGraph() {
  const [period, setPeriod] = useState('1Y');
  const [threshold, setThreshold] = useState(0.45);
  const [kClusters, setKClusters] = useState(6);
  const [colorBy, setColorBy] = useState('sector'); // 'sector' | 'girvan' | 'threshold' | 'singleLinkage'

  const [marketData, setMarketData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedNode, setSelectedNode] = useState(null);

  // Shortest Path (Dijkstra)
  const [fromSymbol, setFromSymbol] = useState('TCS');
  const [toSymbol, setToSymbol] = useState('HDFCBANK');
  const [pathResult, setPathResult] = useState(null);
  const [pathLoading, setPathLoading] = useState(false);

  // Rolling-window MST
  const [rollingData, setRollingData] = useState(null);
  const [rollingLoading, setRollingLoading] = useState(false);

  const graphContainerRef = useRef(null);
  const forceGraphRef = useRef(null);
  const [dims, setDims] = useState({ width: 700, height: 500 });

  useEffect(() => {
    const updateDims = () => {
      if (graphContainerRef.current) {
        setDims({
          width: graphContainerRef.current.offsetWidth,
          height: 520,
        });
      }
    };
    updateDims();
    window.addEventListener('resize', updateDims);
    return () => window.removeEventListener('resize', updateDims);
  }, []);

  const loadMarketGraph = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getMarketGraph(period, threshold, kClusters);
      setMarketData(data);
      setSelectedNode(null);
      setTimeout(() => {
        if (forceGraphRef.current) forceGraphRef.current.zoomToFit(450, 35);
      }, 150);
    } catch (err) {
      setError(err.message || 'Failed to load NIFTY 50 market graph');
    } finally {
      setLoading(false);
    }
  };

  const loadRolling = async () => {
    setRollingLoading(true);
    try {
      const data = await getRollingMst(60, 15);
      setRollingData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setRollingLoading(false);
    }
  };

  useEffect(() => {
    loadMarketGraph();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  useEffect(() => {
    loadRolling();
  }, []);

  const handleFindPath = async (e) => {
    e.preventDefault();
    if (!fromSymbol || !toSymbol) return;
    setPathLoading(true);
    try {
      const res = await getShortestPath(fromSymbol, toSymbol, period, 0.35);
      setPathResult(res);
    } catch (err) {
      alert(err.message);
    } finally {
      setPathLoading(false);
    }
  };

  const sectorColors = useMemo(() => {
    const map = {};
    (marketData?.sectors || []).forEach((s, idx) => {
      map[s] = COLOR_PALETTE[idx % COLOR_PALETTE.length];
    });
    return map;
  }, [marketData]);

  const highlightEdgeSet = useMemo(() => {
    const set = new Set();
    if (pathResult?.mstPathEdges) {
      pathResult.mstPathEdges.forEach((e) => {
        set.add(`${e.source}||${e.target}`);
        set.add(`${e.target}||${e.source}`);
      });
    }
    return set;
  }, [pathResult]);

  const getNodeColor = (node) => {
    if (selectedNode && node.id === selectedNode.id) return '#111827';
    if (colorBy === 'sector') return sectorColors[node.sector] || '#64748b';
    if (colorBy === 'girvan') return COLOR_PALETTE[(node.girvanNewmanCommunityId || 0) % COLOR_PALETTE.length];
    if (colorBy === 'threshold') return COLOR_PALETTE[(node.communityId || 0) % COLOR_PALETTE.length];
    return COLOR_PALETTE[(node.singleLinkageClusterId || 0) % COLOR_PALETTE.length];
  };

  const graphData = useMemo(() => {
    if (!marketData) return { nodes: [], links: [] };
    return {
      nodes: marketData.nodes.map((n) => ({ ...n, id: n.symbol })),
      links: marketData.mstEdges.map((e) => ({
        source: e.source,
        target: e.target,
        correlation: e.correlation,
        distance: e.distance,
      })),
    };
  }, [marketData]);

  const symbolOptions = useMemo(
    () => (marketData?.nodes || []).map((n) => n.symbol),
    [marketData]
  );

  const selectedNeighbors = useMemo(() => {
    if (!selectedNode || !marketData) return [];
    return marketData.mstEdges
      .filter((e) => e.source === selectedNode.id || e.target === selectedNode.id)
      .map((e) => ({
        peer: e.source === selectedNode.id ? e.target : e.source,
        correlation: e.correlation,
        distance: e.distance,
      }));
  }, [selectedNode, marketData]);

  return (
    <div className="min-vh-100 pb-5">
      <Navbar />

      <main className="container py-4">
        {/* Header & Controls */}
        <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3 mb-4">
          <div>
            <h2 className="fw-bold mb-1">NIFTY 50 Whole-Market Correlation Graph</h2>
            <p className="text-muted mb-0">
              Minimum Spanning Tree (Kruskal + Union-by-Rank), Brandes Centrality, Dijkstra Shortest
              Paths, Girvan-Newman &amp; 3-Year Rolling MSTs.
            </p>
          </div>

          <div className="fg-card p-3 d-flex flex-wrap align-items-end gap-3">
            <div>
              <label className="form-label small text-muted mb-1 d-block">Period</label>
              <div className="btn-group btn-group-sm">
                {['3M', '6M', '1Y', '3Y'].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriod(p)}
                    className={`btn ${period === p ? 'btn-primary' : 'btn-outline-secondary'}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ width: '110px' }}>
              <label className="form-label small text-muted mb-1">Threshold &rho;</label>
              <input
                type="number"
                step="0.05"
                min="0.1"
                max="0.9"
                value={threshold}
                onChange={(e) => setThreshold(parseFloat(e.target.value) || 0.45)}
                className="form-control form-control-sm"
              />
            </div>

            <div style={{ width: '90px' }}>
              <label className="form-label small text-muted mb-1">Clusters (k)</label>
              <input
                type="number"
                min="2"
                max="15"
                value={kClusters}
                onChange={(e) => setKClusters(parseInt(e.target.value, 10) || 6)}
                className="form-control form-control-sm"
              />
            </div>

            <button type="button" onClick={loadMarketGraph} disabled={loading} className="btn btn-primary btn-sm px-3">
              {loading ? 'Computing...' : 'Recompute'}
            </button>
          </div>
        </div>

        {error && (
          <div className="alert alert-danger mb-4">{error}</div>
        )}

        {loading && !marketData ? (
          <div className="fg-card p-5 text-center">
            <div className="spinner-border text-primary mb-3" role="status"></div>
            <p className="text-muted mb-0">Building 50-stock NIFTY 50 MST from MySQL EOD prices...</p>
          </div>
        ) : marketData && (
          <>
            {/* Summary Metrics */}
            <div className="row g-3 mb-4">
              <div className="col-sm-6 col-lg-3">
                <div className="fg-card p-3 h-100">
                  <div className="small text-muted">NIFTY 50 Universe</div>
                  <div className="fs-4 fw-bold">{marketData.stocksAnalyzed} Stocks / {marketData.mstEdges.length} MST Edges</div>
                  <div className="small text-muted">Latest EOD: {marketData.latestTradingDay}</div>
                </div>
              </div>
              <div className="col-sm-6 col-lg-3">
                <div className="fg-card p-3 h-100">
                  <div className="small text-muted">Mean Pairwise Corr / Tree Length</div>
                  <div className="fs-4 fw-bold">
                    {formatNumber(marketData.averageCorrelation)} / {formatNumber(marketData.totalMstDistance)}
                  </div>
                  <div className="small text-muted">Distance d = &radic;(2(1 &minus; &rho;))</div>
                </div>
              </div>
              <div className="col-sm-6 col-lg-3">
                <div className="fg-card p-3 h-100">
                  <div className="small text-muted">Sector Purity (GN vs Threshold)</div>
                  <div className="fs-4 fw-bold">
                    {(marketData.girvanNewmanSectorPurity * 100).toFixed(1)}%{' '}
                    <span className="fs-6 text-muted fw-normal">
                      vs {(marketData.thresholdSectorPurity * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="small text-muted">
                    Single-Linkage Cut: {(marketData.singleLinkageSectorPurity * 100).toFixed(1)}%
                  </div>
                </div>
              </div>
              <div className="col-sm-6 col-lg-3">
                <div className="fg-card p-3 h-100">
                  <div className="small text-muted">Top Market Hub (Brandes)</div>
                  <div className="fs-4 fw-bold text-primary-brand">
                    {marketData.topHubs?.[0]?.symbol || '--'}
                  </div>
                  <div className="small text-muted">
                    Betweenness {formatNumber(marketData.topHubs?.[0]?.betweennessCentrality)} (deg{' '}
                    {marketData.topHubs?.[0]?.degree})
                  </div>
                </div>
              </div>
            </div>

            {/* MST Graph + Inspector */}
            <div className="row g-4 mb-4">
              <div className="col-lg-8">
                <div className="fg-card p-4 h-100">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                    <div>
                      <h5 className="fw-bold mb-0">NIFTY 50 Minimum Spanning Tree</h5>
                      <div className="small text-muted">
                        Node size scales with Brandes Betweenness Centrality. Click any stock to inspect.
                      </div>
                    </div>
                    <div className="btn-group btn-group-sm">
                      {[
                        { id: 'sector', label: 'NSE Sector' },
                        { id: 'girvan', label: 'Girvan-Newman' },
                        { id: 'threshold', label: 'Threshold BFS' },
                        { id: 'singleLinkage', label: 'Single-Linkage Cut' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setColorBy(opt.id)}
                          className={`btn ${colorBy === opt.id ? 'btn-primary' : 'btn-outline-secondary'}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div ref={graphContainerRef} className="border rounded bg-light overflow-hidden" style={{ height: '520px' }}>
                    <ForceGraph2D
                      ref={forceGraphRef}
                      width={dims.width}
                      height={dims.height}
                      graphData={graphData}
                      linkColor={(link) => {
                        const key = `${link.source.id || link.source}||${link.target.id || link.target}`;
                        return highlightEdgeSet.has(key) ? '#dc2626' : 'rgba(100, 116, 139, 0.45)';
                      }}
                      linkWidth={(link) => {
                        const key = `${link.source.id || link.source}||${link.target.id || link.target}`;
                        return highlightEdgeSet.has(key) ? 3.5 : 1.5;
                      }}
                      linkLabel={(link) =>
                        `${link.source.id || link.source} — ${link.target.id || link.target}<br/>Corr: ${formatNumber(
                          link.correlation
                        )} | Dist: ${formatNumber(link.distance)}`
                      }
                      nodeCanvasObject={(node, ctx, globalScale) => {
                        const radius = 4.5 + (node.betweennessCentrality || 0) * 14;
                        ctx.beginPath();
                        ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI, false);
                        ctx.fillStyle = getNodeColor(node);
                        ctx.fill();
                        ctx.strokeStyle = '#ffffff';
                        ctx.lineWidth = 1.2 / globalScale;
                        ctx.stroke();

                        const fontSize = Math.max(8, 10 / globalScale);
                        ctx.font = `600 ${fontSize}px Sans-Serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'top';
                        ctx.fillStyle = '#0f172a';
                        ctx.fillText(node.id, node.x, node.y + radius + 1.5);
                      }}
                      onNodeClick={(node) => setSelectedNode(node)}
                      d3VelocityDecay={0.3}
                    />
                  </div>

                  {/* Sector Color Legend */}
                  {colorBy === 'sector' && (
                    <div className="d-flex flex-wrap gap-2 mt-3">
                      {marketData.sectors.map((sec) => (
                        <span key={sec} className="badge bg-light text-dark border d-inline-flex align-items-center gap-1">
                          <span
                            className="rounded-circle d-inline-block"
                            style={{ width: '9px', height: '9px', backgroundColor: sectorColors[sec] }}
                          ></span>
                          {sec}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Side: Inspector + Top Hubs */}
              <div className="col-lg-4 d-flex flex-column gap-4">
                <div className="fg-card p-4">
                  <h6 className="fw-bold mb-2">
                    {selectedNode ? (
                      <Link to={`/stocks/${selectedNode.id}`} className="text-decoration-none">
                        {selectedNode.id} — {selectedNode.companyName}
                      </Link>
                    ) : (
                      'Node Inspector'
                    )}
                  </h6>
                  {selectedNode ? (
                    <div className="small">
                      <div className="mb-2">
                        <span className="badge bg-primary-subtle text-primary-emphasis">{selectedNode.sector}</span>
                      </div>
                      <div className="d-flex justify-content-between py-1 border-bottom">
                        <span className="text-muted">MST Degree</span>
                        <span className="fw-semibold">{selectedNode.degree}</span>
                      </div>
                      <div className="d-flex justify-content-between py-1 border-bottom">
                        <span className="text-muted">Weighted Degree</span>
                        <span className="fw-semibold">{formatNumber(selectedNode.weightedDegree)}</span>
                      </div>
                      <div className="d-flex justify-content-between py-1 border-bottom mb-2">
                        <span className="text-muted">Brandes Betweenness</span>
                        <span className="fw-semibold">{formatNumber(selectedNode.betweennessCentrality)}</span>
                      </div>
                      <div className="text-muted mb-1">MST Neighbors:</div>
                      <div className="d-flex flex-wrap gap-1">
                        {selectedNeighbors.map((nb) => (
                          <span key={nb.peer} className="badge bg-light text-dark border">
                            {nb.peer} (&rho;={formatNumber(nb.correlation)})
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="small text-muted mb-0">
                      Click any stock node on the MST to inspect its NSE sector, Brandes centrality, and MST neighbors.
                    </p>
                  )}
                </div>

                <div className="fg-card p-4 flex-grow-1">
                  <h6 className="fw-bold mb-3">Top 10 Hub Stocks (Brandes Betweenness)</h6>
                  <div className="table-responsive">
                    <table className="table fg-table table-sm mb-0 small">
                      <thead>
                        <tr>
                          <th>Stock</th>
                          <th>Sector</th>
                          <th className="text-end">Deg</th>
                          <th className="text-end">Betw.</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(marketData.topHubs || []).map((h) => (
                          <tr key={h.symbol}>
                            <td className="fw-bold">
                              <Link to={`/stocks/${h.symbol}`} className="text-decoration-none text-dark">
                                {h.symbol}
                              </Link>
                            </td>
                            <td className="text-muted text-truncate" style={{ maxWidth: '120px' }}>
                              {h.sector}
                            </td>
                            <td className="text-end">{h.degree}</td>
                            <td className="text-end fw-semibold">{formatNumber(h.betweennessCentrality)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            {/* Dijkstra Shortest Path Explorer */}
            <div className="fg-card p-4 mb-4">
              <h5 className="fw-bold mb-1">Shortest Path Explorer (Dijkstra)</h5>
              <p className="small text-muted mb-3">
                Find how closely two NIFTY 50 stocks are linked through the correlation-distance network (d = &radic;(2(1 &minus; &rho;))).
              </p>

              <form onSubmit={handleFindPath} className="row g-2 align-items-end mb-3">
                <div className="col-sm-4">
                  <label className="form-label small text-muted mb-1">Source Stock</label>
                  <select
                    className="form-select form-select-sm"
                    value={fromSymbol}
                    onChange={(e) => setFromSymbol(e.target.value)}
                  >
                    {symbolOptions.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="col-sm-4">
                  <label className="form-label small text-muted mb-1">Target Stock</label>
                  <select
                    className="form-select form-select-sm"
                    value={toSymbol}
                    onChange={(e) => setToSymbol(e.target.value)}
                  >
                    {symbolOptions.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="col-sm-4">
                  <button type="submit" disabled={pathLoading} className="btn btn-primary btn-sm w-100">
                    {pathLoading ? 'Running Dijkstra...' : 'Find Shortest Path'}
                  </button>
                </div>
              </form>

              {pathResult && (
                <div className="bg-light border rounded p-3 small">
                  <div className="fw-semibold mb-2">{pathResult.summary}</div>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <div className="text-muted">MST Backbone Path (highlighted in red above):</div>
                      <div className="fw-bold">{pathResult.mstPath.join(' \u2192 ')}</div>
                      <div className="text-muted">Total MST Distance: {formatNumber(pathResult.mstPathDistance)}</div>
                    </div>
                    <div className="col-md-6">
                      <div className="text-muted">Filtered Correlation Network Path (&rho; &ge; 0.35):</div>
                      <div className="fw-bold">{pathResult.networkPath.join(' \u2192 ')}</div>
                      <div className="text-muted">
                        Network Distance: {formatNumber(pathResult.networkPathDistance)} &bull; Direct &rho;:{' '}
                        {formatNumber(pathResult.directCorrelation)}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Community Comparison: Threshold vs Girvan-Newman vs Single-Linkage */}
            <div className="fg-card p-4 mb-4">
              <h5 className="fw-bold mb-1">Community Detection Comparison vs NSE Sectors</h5>
              <p className="small text-muted mb-3">
                Threshold BFS (&rho; &ge; {marketData.correlationThreshold}) suffers from chaining into giant components; Girvan-Newman removes high-betweenness bridges to improve modularity (Q = {formatNumber(marketData.girvanNewmanModularity)} vs {formatNumber(marketData.thresholdModularity)}) and sector purity. Cutting the k&minus;1 = {marketData.kClusters - 1} heaviest MST edges matches single-linkage clustering.
              </p>

              <div className="row g-3">
                <div className="col-md-6">
                  <h6 className="fw-bold small text-uppercase text-muted">
                    Girvan-Newman Communities ({marketData.girvanNewmanCommunities.length})
                  </h6>
                  <div className="d-flex flex-column gap-2" style={{ maxHeight: '320px', overflowY: 'auto' }}>
                    {marketData.girvanNewmanCommunities.map((c) => (
                      <div key={c.communityId} className="border rounded p-2 small">
                        <div className="d-flex justify-content-between fw-bold">
                          <span>Cluster {c.communityId} ({c.stockCount} stocks)</span>
                          <span className="text-primary-brand">{c.dominantSector}</span>
                        </div>
                        <div className="text-muted">{c.stocks.join(' • ')}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="col-md-6">
                  <h6 className="fw-bold small text-uppercase text-muted">
                    Single-Linkage MST Cut ({marketData.singleLinkageClusters.length} clusters)
                  </h6>
                  <div className="d-flex flex-column gap-2" style={{ maxHeight: '320px', overflowY: 'auto' }}>
                    {marketData.singleLinkageClusters.map((c) => (
                      <div key={c.communityId} className="border rounded p-2 small">
                        <div className="d-flex justify-content-between fw-bold">
                          <span>Cluster {c.communityId} ({c.stockCount} stocks)</span>
                          <span className="text-primary-brand">{c.dominantSector}</span>
                        </div>
                        <div className="text-muted">{c.stocks.join(' • ')}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Rolling-Window MSTs (3-Year History) */}
            <div className="fg-card p-4 mb-4">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <div>
                  <h5 className="fw-bold mb-0">Rolling-Window MST Dynamics (3-Year Backfill)</h5>
                  <p className="small text-muted mb-0">
                    60-trading-day sliding windows (step 15 days). Market stress raises mean correlation and compresses total MST length.
                  </p>
                </div>
                {rollingData && (
                  <span className="badge bg-light text-dark border">
                    {rollingData.totalWindows} windows &bull; {rollingData.stocksIncluded} stocks
                  </span>
                )}
              </div>

              {rollingLoading ? (
                <div className="py-4 text-center text-muted">Computing rolling MST windows...</div>
              ) : rollingData?.points?.length > 0 ? (
                <div className="row g-4 mt-1">
                  <div className="col-lg-6">
                    <div className="small fw-semibold text-muted mb-2">Average Pairwise Correlation Over Time</div>
                    <div style={{ width: '100%', height: '240px' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={rollingData.points}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                          <XAxis dataKey="windowEnd" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(2, 7)} />
                          <YAxis domain={['auto', 'auto']} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Line type="monotone" dataKey="averageCorrelation" name="Avg Correlation" stroke="#2563eb" strokeWidth={2} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="col-lg-6">
                    <div className="small fw-semibold text-muted mb-2">Total MST Tree Length Over Time</div>
                    <div style={{ width: '100%', height: '240px' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={rollingData.points}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                          <XAxis dataKey="windowEnd" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(2, 7)} />
                          <YAxis domain={['auto', 'auto']} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Line type="monotone" dataKey="totalMstLength" name="Total MST Length" stroke="#16a34a" strokeWidth={2} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="small text-muted mb-0">Insufficient 3-year data for rolling windows.</p>
              )}
            </div>

            {/* Scope & Algorithm Complexity Summary */}
            <div className="fg-card p-4 bg-light">
              <h6 className="fw-bold mb-2">Algorithm Complexity &amp; Scope Notes</h6>
              <ul className="small text-muted mb-0 ps-3">
                <li><strong>Kruskal + Union-by-Rank DSU:</strong> O(E log E) on E = N(N&minus;1)/2 pairs; cutting k&minus;1 heaviest MST edges produces single-linkage clusters.</li>
                <li><strong>Brandes Betweenness on MST:</strong> O(V &middot; (V + E<sub>MST</sub>)) = O(V<sup>2</sup>) via BFS to identify inter-sector bridge hubs.</li>
                <li><strong>Dijkstra Shortest Path:</strong> O((V + E) log V) on correlation distance d = &radic;(2(1 &minus; &rho;)).</li>
                <li><strong>Girvan-Newman vs Threshold BFS:</strong> Iterative edge-betweenness removal O(K &middot; V &middot; E) prevents threshold chaining.</li>
                <li><strong>Scope:</strong> End-of-day NIFTY 50 prices in MySQL (INR only), simulated paper trading, educational project — not investment advice.</li>
              </ul>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
